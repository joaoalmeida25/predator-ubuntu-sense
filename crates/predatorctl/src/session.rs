use anyhow::{ensure, Result};
use predator_core::{
    broker::{
        identity::{protect_process, Task},
        monitor::Monitor,
        transport::Channel,
        Body, Frame, ENTRY, TTL,
    },
    process::AUTH_DENIED,
};
use std::{
    process::{Command, Stdio},
    time::{Duration, Instant},
};

pub fn launch(gates: &str) -> Result<()> {
    let socket = Channel::inherited()?;
    let result = launch_on(&socket, gates);
    if let Err(e) = &result {
        let _ = socket.send(&Frame::new(
            0,
            Body::Refused {
                reason: e.to_string(),
            },
        ));
    }
    result
}

fn launch_on(socket: &Channel, gates: &str) -> Result<()> {
    protect_process()?;
    let desktop = socket.creator()?;
    ensure!(
        desktop.pid == unsafe { libc::getppid() } && desktop.uid == unsafe { libc::getuid() },
        "Missing originating desktop"
    );
    let task = Task::pin(desktop)?;
    let helper = super::helper::available()?;
    let mut monitor = Monitor::subscribe(desktop, std::process::id() as i32)?;
    let (handoff, output) = Channel::pair()?;
    let mut child = Command::new("/usr/bin/pkexec")
        .args([
            "--disable-internal-agent",
            helper,
            ENTRY,
            "--build-gates",
            gates,
        ])
        .stdin(socket.child_input()?)
        .stdout(output)
        .stderr(Stdio::null())
        .spawn()?;
    let start = Instant::now();
    let mut authorized = false;
    let result = (|| -> Result<()> {
        loop {
            if let Some(status) = child.try_wait()? {
                if !authorized && matches!(status.code(), Some(126 | 127)) {
                    anyhow::bail!(AUTH_DENIED);
                }
                ensure!(status.success(), "Session helper exited");
                return Ok(());
            }
            ensure!(!socket.closed(), "Desktop channel closed");
            task.alive()?;
            monitor.poll()?;
            ensure!(
                start.elapsed()
                    < if authorized {
                        TTL
                    } else {
                        Duration::from_secs(45)
                    },
                "Session timed out"
            );
            if authorized {
                std::thread::sleep(Duration::from_millis(100));
            } else if handoff.readable(Duration::from_millis(100))? {
                if handoff.closed() {
                    // EOF can precede waitpid becoming readable by a scheduling
                    // quantum. Preserve pkexec's cancellation/denial status.
                    let until = Instant::now() + Duration::from_millis(200);
                    loop {
                        if let Some(status) = child.try_wait()? {
                            if matches!(status.code(), Some(126 | 127)) {
                                anyhow::bail!(AUTH_DENIED);
                            }
                            anyhow::bail!("Session authentication or binding failed");
                        }
                        ensure!(Instant::now() < until, "Session handoff closed");
                        std::thread::sleep(Duration::from_millis(5));
                    }
                }
                let (peer, frame) = handoff.receive(Duration::ZERO)?;
                ensure!(
                    peer.uid == 0
                        && peer.pid == child.id() as i32
                        && frame.id == 0
                        && matches!(frame.body, Body::MonitorReady {}),
                    "Invalid monitor handoff"
                );
                monitor.check()?;
                handoff.send(&Frame::new(0, Body::MonitorAck {}))?;
                authorized = true;
            }
        }
    })();
    if authorized {
        socket.shutdown();
    }
    // Before handoff, dropping the private launcher endpoint prevents a late
    // root helper from completing authorization even if pkexec outlives us.
    drop(handoff);
    if child.try_wait()?.is_none() {
        predator_core::process::retire(child);
    }
    result
}
