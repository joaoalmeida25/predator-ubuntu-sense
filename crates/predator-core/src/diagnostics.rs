//! Local validation events. No credentials, remote transport or hardware I/O.
//! The journal supplies timestamps, sender UID/PID and bounded retention.
use serde_json::{json, Value};
use std::os::unix::net::UnixDatagram;

fn message(component: &str, action: &str, phase: &str, detail: Value) -> String {
    let detail = if detail.to_string().len() > 4096 {
        json!({"truncated": true})
    } else {
        detail
    };
    json!({
        "component": component, "action": action, "phase": phase,
        "pid": std::process::id(), "detail": detail
    })
    .to_string()
}

/// Best-effort nonblocking journal delivery. Never change an action result.
pub fn event(component: &str, action: &str, phase: &str, detail: Value) {
    let line = message(component, action, phase, detail);
    let data = format!("SYSLOG_IDENTIFIER=predator-sense\nPRIORITY=6\nMESSAGE={line}\n");
    if let Ok(socket) = UnixDatagram::unbound() {
        let _ = socket.set_nonblocking(true);
        let _ = socket.send_to(data.as_bytes(), "/run/systemd/journal/socket");
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn journal_message_is_single_line_and_bounded() {
        let line = message("desktop", "test", "error", json!({"message":"a\nb"}));
        assert!(!line.contains('\n'));
        let parsed: Value = serde_json::from_str(&line).unwrap();
        assert_eq!(parsed["detail"]["message"], "a\nb");
        let oversized: Value = serde_json::from_str(&message(
            "desktop",
            "test",
            "error",
            json!("x".repeat(5000)),
        ))
        .unwrap();
        assert_eq!(oversized["detail"]["truncated"], true);
    }
}
