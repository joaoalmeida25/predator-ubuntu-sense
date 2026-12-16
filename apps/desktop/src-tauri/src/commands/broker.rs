//! Only explicit user actions call connect. The snapshot reader never waits on
//! the authorization mutex and never starts or reconnects a child.
use super::command_runner::{blocking, cli, writer};
use predator_core::{
    broker::{
        identity::protect_process,
        transport::{Channel, Peer},
        Body, Frame, Routine,
    },
    domain::gate::Gates,
    process::{self, HOLD, MARKER, UNCERTAIN},
};
use serde::Serialize;
use std::{
    cell::Cell,
    process::{Child, Command, Stdio},
    sync::Mutex,
    time::{Duration, Instant},
};

struct Client {
    child: Option<Child>,
    socket: Channel,
    helper: Option<Peer>,
    next: u64,
    generation: u64,
}
static APP: std::sync::OnceLock<tauri::AppHandle> = std::sync::OnceLock::new();

pub(crate) fn setup(app: tauri::AppHandle) {
    let _ = APP.set(app);
}

struct Lifetime {
    closing: bool,
    channel: Option<Channel>,
}
static LIFETIME: Mutex<Lifetime> = Mutex::new(Lifetime {
    closing: false,
    channel: None,
});
static GENERATION: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);
static CLIENT: Mutex<Option<Client>> = Mutex::new(None);
const ENDED: &str = "SESSION_CLOSED: Desktop authorization ended.";
#[derive(Clone, Copy)]
enum Intent {
    Explicit,
    FirstStep,
    Reuse(u64),
    Attempted,
}
thread_local! { static INTENT: Cell<Intent> = const { Cell::new(Intent::Explicit) }; }

pub(super) fn preset<T>(run: impl FnOnce() -> T) -> T {
    struct Reset;
    impl Drop for Reset {
        fn drop(&mut self) {
            INTENT.set(Intent::Explicit);
        }
    }
    let _reset = Reset;
    INTENT.set(Intent::FirstStep);
    run()
}

impl Drop for Client {
    fn drop(&mut self) {
        self.socket.shutdown();
        LIFETIME
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .channel
            .take();
        let Some(mut child) = self.child.take() else {
            return;
        };
        // Allow the launcher to reap its direct helper on EOF.
        let until = Instant::now() + Duration::from_millis(300);
        while Instant::now() < until {
            if matches!(child.try_wait(), Ok(Some(_))) {
                return;
            }
            std::thread::sleep(Duration::from_millis(10));
        }
        process::retire(child);
    }
}

impl Client {
    fn open(program: &str) -> Result<Self, String> {
        protect_process().map_err(|e| e.to_string())?;
        process::prepare_spawn().map_err(|e| e.to_string())?;
        let gates = Gates::compiled().signature();
        let (socket, input) = Channel::pair().map_err(|e| e.to_string())?;
        let mut life = LIFETIME.lock().map_err(|_| ENDED)?;
        if life.closing {
            return Err(ENDED.into());
        }
        let generation = GENERATION
            .fetch_update(
                std::sync::atomic::Ordering::SeqCst,
                std::sync::atomic::Ordering::SeqCst,
                |v| v.checked_add(1),
            )
            .map_err(|_| ENDED)?;
        let shutdown = socket.duplicate().map_err(|e| e.to_string())?;
        let child = Command::new(program)
            .args([
                MARKER,
                "--peer-r7",
                "--build-gates",
                &gates,
                "--require-hold-status",
                "desktop-session",
            ])
            .env_clear()
            .env("LC_ALL", "C")
            .stdin(input)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|e| e.to_string())?;
        life.channel = Some(shutdown);
        drop(life);
        let child_pid = child.id();
        let mut client = Self {
            child: Some(child),
            socket,
            helper: None,
            next: 1,
            generation,
        };
        let (peer, frame) = client
            .socket
            .receive(Duration::from_secs(48))
            .map_err(|e| format!("{ENDED} {e}"))?;
        if frame.id != 0 {
            return Err(ENDED.into());
        }
        match frame.body {
            Body::Ready { gates: other } if peer.uid == 0 && peer.pid > 1 && other == gates => {
                client.helper = Some(peer)
            }
            Body::Refused { reason }
                if peer.pid == child_pid as i32 && peer.uid == unsafe { libc::getuid() } =>
            {
                return Err(reason)
            }
            _ => return Err(ENDED.into()),
        }
        let watch = client.socket.duplicate().map_err(|e| e.to_string())?;
        std::thread::Builder::new()
            .name("desktop-session-close".into())
            .spawn(move || {
                watch.wait_for_close(predator_core::broker::TTL);
                watch.shutdown();
                if let Some(app) = APP.get() {
                    use tauri::Emitter;
                    let _ = app.emit("desktop-session-closed", ());
                }
            })
            .map_err(|e| e.to_string())?;
        Ok(client)
    }

    fn id(&mut self) -> Result<u64, String> {
        let id = self.next;
        self.next = id.checked_add(1).ok_or(ENDED)?;
        Ok(id)
    }

    fn write(&mut self, operation: Routine) -> Result<String, String> {
        let id = self.id()?;
        let peer = self.helper.ok_or(ENDED)?;
        self.socket
            .send(&Frame::new(id, Body::Write { operation }))
            .map_err(|_| ENDED.to_owned())?;
        let deadline = Instant::now() + Duration::from_secs(45);
        completion(
            deadline,
            |time| {
                self.socket
                    .expect(peer, id, time)
                    .map_err(|_| HOLD.to_owned())
            },
            |body| {
                self.socket
                    .send(&Frame::new(id, body))
                    .map_err(|_| HOLD.to_owned())
            },
        )
    }

    fn reading(&mut self) -> Result<Option<f64>, String> {
        let id = self.id()?;
        self.socket
            .send(&Frame::new(id, Body::ReadPower {}))
            .map_err(|_| ENDED)?;
        match self
            .socket
            .expect(self.helper.ok_or(ENDED)?, id, Duration::from_secs(2))
            .map_err(|_| ENDED)?
        {
            Body::Power { watts }
                if watts.is_none_or(|w| w.is_finite() && (0.0..=500.0).contains(&w)) =>
            {
                Ok(watts)
            }
            _ => Err(ENDED.into()),
        }
    }
}

fn completion(
    deadline: Instant,
    mut receive: impl FnMut(Duration) -> Result<Body, String>,
    mut send: impl FnMut(Body) -> Result<(), String>,
) -> Result<String, String> {
    let mut begun = false;
    let mut verified = false;
    loop {
        let time = deadline
            .checked_duration_since(Instant::now())
            .ok_or(HOLD)?;
        let body = receive(time)?;
        if Instant::now() >= deadline {
            return Err(HOLD.into());
        }
        let ack = match body {
            Body::Begin {} if !begun => {
                begun = true;
                Body::BeginAck {}
            }
            Body::Verified {} if begun && !verified => {
                verified = true;
                Body::VerifiedAck {}
            }
            Body::Complete { message } if verified && !message.is_empty() => return Ok(message),
            Body::Refused { reason } if !begun || reason.starts_with(UNCERTAIN) => {
                return Err(reason)
            }
            _ => return Err(HOLD.into()),
        };
        send(ack)?;
    }
}

fn select<T>(
    slot: &mut Option<T>,
    live: impl FnOnce(&mut T) -> Option<u64>,
    open: impl FnOnce() -> Result<(T, u64), String>,
) -> Result<&mut T, String> {
    let current = slot.as_mut().and_then(live);
    if current.is_none() {
        *slot = None;
    }
    match INTENT.get() {
        Intent::Attempted => return Err(ENDED.into()),
        Intent::Reuse(previous) if current != Some(previous) => return Err(ENDED.into()),
        _ => (),
    }
    let generation = if let Some(generation) = current {
        generation
    } else {
        if matches!(INTENT.get(), Intent::FirstStep) {
            INTENT.set(Intent::Attempted);
        }
        let (client, generation) = open()?;
        *slot = Some(client);
        generation
    };
    if !matches!(INTENT.get(), Intent::Explicit) {
        INTENT.set(Intent::Reuse(generation));
    }
    slot.as_mut().ok_or(ENDED.into())
}

fn active<'a>(slot: &'a mut Option<Client>, program: &str) -> Result<&'a mut Client, String> {
    select(
        slot,
        |c| {
            let live = matches!(c.child.as_mut()?.try_wait(), Ok(None)) && !c.socket.closed();
            live.then_some(c.generation)
        },
        || {
            let c = Client::open(program)?;
            let generation = c.generation;
            Ok((c, generation))
        },
    )
}

pub(super) fn mutate(program: &str, operation: Routine) -> Result<String, String> {
    let mut slot = CLIENT.lock().map_err(|_| HOLD.to_string())?;
    let result = active(&mut slot, program)?.write(operation);
    if result
        .as_ref()
        .is_err_and(|e| e.starts_with("SESSION_CLOSED:") || e.starts_with(UNCERTAIN))
    {
        *slot = None;
    }
    result
}

#[derive(Serialize, Default)]
pub struct Reading {
    active: bool,
    busy: bool,
    watts: Option<f64>,
}

#[tauri::command]
pub async fn read_desktop_power() -> Result<Reading, String> {
    blocking(|| {
        let Ok(mut slot) = CLIENT.try_lock() else {
            return Ok(Reading {
                busy: true,
                ..Default::default()
            });
        };
        let Some(client) = slot.as_mut() else {
            return Ok(Reading::default());
        };
        match client.reading() {
            Ok(watts) => Ok(Reading {
                active: true,
                busy: false,
                watts,
            }),
            Err(_) => {
                *slot = None;
                Ok(Reading::default())
            }
        }
    })
    .await
}

#[tauri::command]
pub async fn authorize_desktop_controls() -> Result<(), String> {
    blocking(|| {
        let _writer = writer()?;
        let mut slot = CLIENT
            .lock()
            .map_err(|_| "Desktop controls are busy.".to_owned())?;
        active(&mut slot, cli()?)?;
        Ok(())
    })
    .await
}

pub(crate) fn close() {
    {
        let mut life = LIFETIME.lock().unwrap_or_else(|e| e.into_inner());
        life.closing = true;
        if let Some(socket) = life.channel.take() {
            socket.shutdown();
        }
    }
    if let Ok(mut slot) = CLIENT.try_lock() {
        *slot = None;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn one_prompt_per_intent_and_no_preset_replay_after_revocation() {
        let mut slot = None;
        let mut calls = 0;
        let mut select_session = |slot: &mut Option<bool>, cancel| {
            select(
                slot,
                |live| live.then_some(7),
                || {
                    calls += 1;
                    if cancel {
                        Err(process::AUTH_DENIED.into())
                    } else {
                        Ok((true, 7))
                    }
                },
            )
            .map(|_| ())
        };
        preset(|| {
            assert_eq!(
                select_session(&mut slot, true).unwrap_err(),
                process::AUTH_DENIED
            );
            assert_eq!(select_session(&mut slot, false).unwrap_err(), ENDED);
        });
        assert!(slot.is_none());
        preset(|| {
            select_session(&mut slot, false).unwrap();
            select_session(&mut slot, false).unwrap();
            slot = Some(false);
            assert_eq!(select_session(&mut slot, false).unwrap_err(), ENDED);
        });
        select_session(&mut slot, false).unwrap();
        assert_eq!(calls, 3);
    }

    #[test]
    fn desktop_acknowledges_both_phases_and_latches_transport_loss() {
        let finished = || Body::Complete {
            message: "verified".into(),
        };
        let refused = || Body::Refused {
            reason: "preflight".into(),
        };
        for (frames, expected, acks) in [
            (vec![refused()], Err("preflight"), 0),
            (
                vec![Body::Begin {}, Body::Verified {}, finished()],
                Ok("verified"),
                2,
            ),
            (vec![], Err(HOLD), 0),
            (vec![Body::Begin {}], Err(HOLD), 1),
            (vec![Body::Begin {}, Body::Verified {}], Err(HOLD), 2),
            (vec![Body::Begin {}, refused()], Err(HOLD), 1),
            (vec![Body::Begin {}, finished()], Err(HOLD), 1),
            (vec![Body::Verified {}], Err(HOLD), 0),
        ] {
            let mut frames = frames.into_iter();
            let mut count = 0;
            let result = completion(
                Instant::now() + Duration::from_secs(1),
                |_| frames.next().ok_or(HOLD.into()),
                |ack| {
                    assert!(matches!(
                        (count, ack),
                        (0, Body::BeginAck {}) | (1, Body::VerifiedAck {})
                    ));
                    count += 1;
                    Ok(())
                },
            );
            assert_eq!(result.as_deref().map_err(String::as_str), expected);
            assert_eq!(count, acks);
        }
    }
}
