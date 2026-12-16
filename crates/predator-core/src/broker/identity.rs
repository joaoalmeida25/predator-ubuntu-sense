//! Pin each task before reading procfs. Comparing the live executable inode
//! also invalidates in-place installation replacement. PID reuse fails closed.
use super::{
    install::{installation, policy_matches},
    transport::Peer,
};
use crate::process::installed;
use anyhow::{ensure, Context, Result};
use std::{
    fs, io,
    os::{
        fd::{AsRawFd, FromRawFd, OwnedFd},
        unix::fs::MetadataExt,
    },
    path::PathBuf,
};

pub fn protect_process() -> Result<()> {
    ensure!(
        unsafe { libc::prctl(libc::PR_SET_DUMPABLE, 0, 0, 0, 0) } == 0,
        "Cannot protect session client"
    );
    Ok(())
}

pub struct Task {
    pub peer: Peer,
    fd: OwnedFd,
}

impl Task {
    pub fn pin(peer: Peer) -> Result<Self> {
        ensure!(peer.pid > 1 && peer.uid != 0, "Invalid session peer");
        let fd = unsafe { libc::syscall(libc::SYS_pidfd_open, peer.pid, 0) };
        if fd < 0 {
            return Err(io::Error::last_os_error().into());
        }
        Ok(Self {
            peer,
            fd: unsafe { OwnedFd::from_raw_fd(fd as i32) },
        })
    }

    pub fn alive(&self) -> Result<()> {
        let mut p = libc::pollfd {
            fd: self.fd.as_raw_fd(),
            events: libc::POLLIN,
            revents: 0,
        };
        ensure!(
            unsafe { libc::poll(&mut p, 1, 0) } == 0,
            "Session client exited"
        );
        Ok(())
    }

    fn verify(&self, expected: &str) -> Result<i32> {
        self.alive()?;
        let base = PathBuf::from(format!("/proc/{}", self.peer.pid));
        let exe = base.join("exe");
        ensure!(
            installed(expected) && fs::read_link(&exe)? == PathBuf::from(expected),
            "Untrusted session executable"
        );
        let open = fs::metadata(exe)?;
        let named = fs::metadata(expected)?;
        ensure!(
            (open.dev(), open.ino()) == (named.dev(), named.ino()),
            "Session installation changed"
        );
        let status = fs::read_to_string(base.join("status"))?;
        let field = |key: &str| {
            status
                .lines()
                .find_map(|l| l.strip_prefix(key))
                .map(str::trim)
        };
        let uids: Vec<u32> = field("Uid:")
            .context("Missing peer UIDs")?
            .split_whitespace()
            .map(str::parse)
            .collect::<Result<_, _>>()?;
        ensure!(
            uids == [self.peer.uid; 4] && field("TracerPid:") == Some("0"),
            "Session peer credentials changed"
        );
        for ns in ["mnt", "user", "pid"] {
            ensure!(
                fs::read_link(base.join("ns").join(ns))?
                    == fs::read_link(format!("/proc/1/ns/{ns}"))?,
                "Untrusted peer namespace"
            );
        }
        self.alive()?;
        Ok(field("PPid:").context("Missing peer parent")?.parse()?)
    }
}

pub struct Clients {
    pub desktop: Task,
    pub cli: Task,
    cli_path: &'static str,
    helper_path: &'static str,
    desktop_path: &'static str,
}

impl Clients {
    pub fn authenticate(desktop: Peer) -> Result<Self> {
        let uid = std::env::var("PKEXEC_UID")?.parse::<u32>()?;
        ensure!(
            unsafe { libc::getuid() } == 0 && uid == desktop.uid && uid != 0,
            "Session authorization identity mismatch"
        );
        let parent = unsafe { libc::getppid() };
        let cli = Task::pin(Peer { pid: parent, uid })?;
        let exe = fs::read_link(format!("/proc/{parent}/exe"))?;
        let (cli_path, helper) = installation(Some(&exe))?;
        let desktop_path = if cli_path == "/usr/bin/predatorctl" {
            "/usr/bin/predator-ubuntu-sense-desktop"
        } else {
            "/usr/local/bin/predator-ubuntu-sense-desktop"
        };
        let this = Self {
            desktop: Task::pin(desktop)?,
            cli,
            cli_path,
            helper_path: helper,
            desktop_path,
        };
        this.check()?;
        Ok(this)
    }
    pub fn check(&self) -> Result<()> {
        let helper = fs::metadata(self.helper_path)?;
        let running = fs::metadata("/proc/self/exe")?;
        ensure!(
            installed(self.helper_path)
                && std::env::current_exe()? == PathBuf::from(self.helper_path)
                && (helper.dev(), helper.ino()) == (running.dev(), running.ino())
                && policy_matches(self.cli_path),
            "Session helper installation or policy changed"
        );
        ensure!(
            self.cli.verify(self.cli_path)? == self.desktop.peer.pid
                && unsafe { libc::getppid() } == self.cli.peer.pid,
            "Session lineage changed"
        );
        self.desktop.verify(self.desktop_path)?;
        Ok(())
    }
}
