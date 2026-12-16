use super::{Frame, VERSION};
use anyhow::{ensure, Context, Result};
use std::{
    io,
    mem::{size_of, zeroed},
    os::fd::{AsFd, AsRawFd, FromRawFd, OwnedFd},
    time::Duration,
};

const MAX: usize = 2048;
pub struct Channel(OwnedFd);

fn checked(value: i32) -> io::Result<i32> {
    if value < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(value)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Peer {
    pub pid: i32,
    pub uid: u32,
}

impl Channel {
    pub fn pair() -> Result<(Self, OwnedFd)> {
        let mut fds = [-1; 2];
        unsafe {
            checked(libc::socketpair(
                libc::AF_UNIX,
                libc::SOCK_SEQPACKET | libc::SOCK_CLOEXEC,
                0,
                fds.as_mut_ptr(),
            ))?;
        }
        // socketpair returned two new, distinct owned descriptors.
        let [a, b] = fds.map(|fd| Self(unsafe { OwnedFd::from_raw_fd(fd) }));
        for ch in [&a, &b] {
            ch.passcred()?;
        }
        Ok((a, b.0))
    }

    pub fn inherited() -> Result<Self> {
        Self::from_inherited(io::stdin().as_fd())
    }

    pub fn from_inherited(fd: std::os::fd::BorrowedFd<'_>) -> Result<Self> {
        let ch = Self(fd.try_clone_to_owned()?);
        // Drop even the original standard descriptor on subsequent exec. The
        // launcher explicitly maps a private duplicate to the pkexec child's stdin.
        unsafe {
            checked(libc::fcntl(fd.as_raw_fd(), libc::F_SETFD, libc::FD_CLOEXEC))?;
        }
        ensure!(
            ch.option::<i32>(libc::SO_DOMAIN)? == libc::AF_UNIX
                && ch.option::<i32>(libc::SO_TYPE)? == libc::SOCK_SEQPACKET,
            "Invalid session transport"
        );
        // An unnamed peer and local address exclude named/abstract listeners.
        for peer in [false, true] {
            let mut addr: libc::sockaddr_un = unsafe { zeroed() };
            let mut len = size_of::<libc::sockaddr_un>() as libc::socklen_t;
            let ptr = (&mut addr as *mut libc::sockaddr_un).cast();
            unsafe {
                checked(if peer {
                    libc::getpeername(ch.0.as_raw_fd(), ptr, &mut len)
                } else {
                    libc::getsockname(ch.0.as_raw_fd(), ptr, &mut len)
                })?;
            }
            ensure!(
                len as usize == size_of::<libc::sa_family_t>(),
                "Named session channel"
            );
        }
        ch.passcred()?;
        Ok(ch)
    }

    // Only called with integer options or SO_PEERCRED/ucred.
    fn option<T: Copy>(&self, key: i32) -> Result<T> {
        let mut out: T = unsafe { zeroed() };
        let mut len = size_of::<T>() as libc::socklen_t;
        unsafe {
            checked(libc::getsockopt(
                self.0.as_raw_fd(),
                libc::SOL_SOCKET,
                key,
                (&mut out as *mut T).cast(),
                &mut len,
            ))?;
        }
        ensure!(len as usize == size_of::<T>(), "Invalid socket option size");
        Ok(out)
    }

    fn passcred(&self) -> Result<()> {
        let one: i32 = 1;
        unsafe {
            checked(libc::setsockopt(
                self.0.as_raw_fd(),
                libc::SOL_SOCKET,
                libc::SO_PASSCRED,
                (&one as *const i32).cast(),
                size_of::<i32>() as _,
            ))?;
        }
        Ok(())
    }

    pub fn creator(&self) -> Result<Peer> {
        let c: libc::ucred = self.option(libc::SO_PEERCRED)?;
        Ok(Peer {
            pid: c.pid,
            uid: c.uid,
        })
    }

    pub fn wait_for_close(&self, timeout: Duration) {
        let mut p = libc::pollfd {
            fd: self.0.as_raw_fd(),
            events: libc::POLLRDHUP,
            revents: 0,
        };
        // Any poll failure (including interruption) revokes this session.
        unsafe {
            libc::poll(&mut p, 1, timeout.as_millis().min(i32::MAX as u128) as i32);
        }
    }

    pub fn closed(&self) -> bool {
        let mut p = libc::pollfd {
            fd: self.0.as_raw_fd(),
            events: libc::POLLRDHUP,
            revents: 0,
        };
        unsafe { libc::poll(&mut p, 1, 0) < 0 || p.revents != 0 }
    }
    pub fn shutdown(&self) {
        unsafe {
            libc::shutdown(self.0.as_raw_fd(), libc::SHUT_RDWR);
        }
    }
    pub fn child_input(&self) -> io::Result<std::process::Stdio> {
        self.0.try_clone().map(std::process::Stdio::from)
    }
    pub fn duplicate(&self) -> io::Result<Self> {
        self.0.try_clone().map(Self)
    }

    pub fn readable(&self, timeout: Duration) -> Result<bool> {
        let events = libc::POLLIN;
        let mut p = libc::pollfd {
            fd: self.0.as_raw_fd(),
            events,
            revents: 0,
        };
        let ms = i32::try_from(timeout.as_millis())?;
        let n = unsafe { checked(libc::poll(&mut p, 1, ms))? };
        ensure!(n == 0 || p.revents & events != 0, "Session channel closed");
        Ok(n != 0)
    }

    pub fn send(&self, frame: &Frame) -> Result<()> {
        let bytes = serde_json::to_vec(frame)?;
        ensure!(bytes.len() <= MAX, "Session frame too large");
        let n = unsafe {
            libc::send(
                self.0.as_raw_fd(),
                bytes.as_ptr().cast(),
                bytes.len(),
                libc::MSG_NOSIGNAL | libc::MSG_DONTWAIT,
            )
        };
        ensure!(n == bytes.len() as isize, "Session send failed");
        Ok(())
    }

    pub fn receive(&self, timeout: Duration) -> Result<(Peer, Frame)> {
        ensure!(self.readable(timeout)?, "Session frame timed out");
        let mut buf = [0u8; MAX];
        let mut iov = libc::iovec {
            iov_base: buf.as_mut_ptr().cast(),
            iov_len: MAX,
        };
        // cmsghdr requires native word alignment. Refuse unexpected ancillary
        // data and release every installed SCM_RIGHTS fd, even on truncation.
        let mut ancillary = [0usize; 16];
        let mut msg: libc::msghdr = unsafe { zeroed() };
        msg.msg_iov = &mut iov;
        msg.msg_iovlen = 1;
        msg.msg_control = ancillary.as_mut_ptr().cast();
        msg.msg_controllen = std::mem::size_of_val(&ancillary);
        let mut peer = None;
        let mut valid = true;
        let n = unsafe {
            let n = libc::recvmsg(
                self.0.as_raw_fd(),
                &mut msg,
                libc::MSG_CMSG_CLOEXEC | libc::MSG_DONTWAIT,
            );
            ensure!(n >= 0, "Session receive failed");
            let mut header = libc::CMSG_FIRSTHDR(&msg);
            while !header.is_null() {
                let h = &*header;
                let data = libc::CMSG_DATA(header);
                if h.cmsg_level == libc::SOL_SOCKET
                    && h.cmsg_type == libc::SCM_CREDENTIALS
                    && h.cmsg_len == libc::CMSG_LEN(size_of::<libc::ucred>() as _) as usize
                    && peer.is_none()
                {
                    let c = data.cast::<libc::ucred>().read_unaligned();
                    peer = Some(Peer {
                        pid: c.pid,
                        uid: c.uid,
                    });
                } else {
                    valid = false;
                    if h.cmsg_level == libc::SOL_SOCKET && h.cmsg_type == libc::SCM_RIGHTS {
                        let count = (h.cmsg_len - libc::CMSG_LEN(0) as usize) / size_of::<i32>();
                        for i in 0..count {
                            libc::close(data.cast::<i32>().add(i).read_unaligned());
                        }
                    }
                }
                header = libc::CMSG_NXTHDR(&msg, header);
            }
            n as usize
        };
        ensure!(
            n > 0 && valid && msg.msg_flags & (libc::MSG_TRUNC | libc::MSG_CTRUNC) == 0,
            "Malformed session packet"
        );
        decode(&buf[..n], peer)
    }

    pub fn expect(&self, peer: Peer, id: u64, timeout: Duration) -> Result<super::Body> {
        expected(self.receive(timeout)?, peer, id)
    }
}

fn decode(bytes: &[u8], peer: Option<Peer>) -> Result<(Peer, Frame)> {
    ensure!(
        !bytes.is_empty() && bytes.len() <= MAX,
        "Invalid session frame length"
    );
    let frame: Frame = serde_json::from_slice(bytes).context("Invalid session frame")?;
    ensure!(frame.version == VERSION, "Incompatible session protocol");
    Ok((peer.context("Missing kernel credentials")?, frame))
}

fn expected((sender, frame): (Peer, Frame), peer: Peer, id: u64) -> Result<super::Body> {
    ensure!(
        sender == peer && frame.id == id,
        "Session identity or sequence changed"
    );
    Ok(frame.body)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::broker::Body;
    const SHORT: Duration = Duration::from_millis(25);

    #[test]
    fn private_packets_bind_credentials_sequence_deadline_and_close() {
        let (a, b) = Channel::pair().unwrap();
        let b = Channel::from_inherited(b.as_fd()).unwrap();
        let peer = Peer {
            uid: unsafe { libc::getuid() },
            pid: std::process::id() as i32,
        };
        assert_eq!(b.creator().unwrap(), peer);
        for (id, expected, sender, ok) in [
            (1, 1, peer, true),
            (2, 3, peer, false),
            (
                3,
                3,
                Peer {
                    uid: peer.uid ^ 1,
                    ..peer
                },
                false,
            ),
            (
                4,
                4,
                Peer {
                    pid: peer.pid + 1,
                    ..peer
                },
                false,
            ),
        ] {
            a.send(&Frame::new(id, Body::ReadPower {})).unwrap();
            assert_eq!(b.expect(sender, expected, SHORT).is_ok(), ok);
        }
        assert!(b.receive(SHORT).is_err());
        assert!(a
            .send(&Frame::new(
                9,
                Body::Refused {
                    reason: "x".repeat(MAX)
                }
            ))
            .is_err());
        for raw in [
            vec![b'x'; MAX + 1],
            br#"{"version":8,"id":1,"body":{"kind":"ReadPower"}}"#.to_vec(),
        ] {
            assert_eq!(
                unsafe { libc::send(a.0.as_raw_fd(), raw.as_ptr().cast(), raw.len(), 0) },
                raw.len() as isize
            );
            assert!(b.receive(SHORT).is_err());
        }
        drop(a);
        assert!(b.closed());
        assert!(b.receive(SHORT).is_err());
    }

    #[test]
    fn fake_transport_rejects_mismatched_kernel_metadata_and_sequences() {
        let peer = Peer { pid: 71, uid: 101 };
        let bytes = serde_json::to_vec(&Frame::new(14, Body::ReadPower {})).unwrap();
        let recv = || decode(&bytes, Some(peer)).unwrap();
        assert!(expected(recv(), peer, 14).is_ok());
        assert!(expected(recv(), peer, 15).is_err());
        for other in [Peer { pid: 70, ..peer }, Peer { uid: 102, ..peer }] {
            assert!(expected(recv(), other, 14).is_err());
        }
        assert!(decode(&bytes, None).is_err());
        assert!(decode(&vec![0; MAX + 1], Some(peer)).is_err());
        assert!(decode(
            br#"{"version":2,"id":1,"body":{"kind":"ReadPower"}}"#,
            Some(peer)
        )
        .is_err());
    }

    #[test]
    fn protocol_rejects_unknown_fields_and_critical_commands() {
        for body in [
            r#"{"kind":"ReadPower","path":"/tmp/other"}"#,
            r#"{"kind":"ReadPower","interval":0}"#,
            r#"{"kind":"Write","operation":{"control":"FanAuto","args":[]}}"#,
            r#"{"kind":"Write","operation":{"control":"FanManual","cpu":256,"gpu":40}}"#,
            r#"{"kind":"Write","operation":{"control":"Probe","target":"lid"}}"#,
            r#"{"kind":"Write","operation":{"control":"CalibrationStart"}}"#,
            r#"{"kind":"Write","operation":{"control":"DriverInit"}}"#,
            r#"{"kind":"Write","operation":{"control":"Shell"}}"#,
            r#"{"kind":"ReadPower","kind":"Write"}"#,
        ] {
            let text = format!(r#"{{"version":1,"id":1,"body":{body}}}"#);
            assert!(serde_json::from_str::<Frame>(&text).is_err(), "{body}");
        }
    }
}
