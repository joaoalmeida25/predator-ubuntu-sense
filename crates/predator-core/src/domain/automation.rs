//! Opt-in session automation decisions.
//!
//! Reapply denotes an eligible configuration. The desktop has no unattended
//! authorization route and downgrades this decision to a review prompt.
//! An event never authenticates, writes or retries.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Trigger {
    Login,
    Resume,
    PowerSourceChange,
    Hotkey,
}

impl Trigger {
    pub fn parse(value: &str) -> Result<Self, String> {
        match value {
            "login" => Ok(Self::Login),
            "resume" => Ok(Self::Resume),
            _ => Err("Reapply trigger must be login or resume.".into()),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Context {
    /// The user enabled this trigger.
    pub opted_in: bool,
    /// The build includes the reapply gate.
    pub gate: bool,
    /// A lifecycle hold or an in-memory uncertainty latch exists.
    pub hold: bool,
    /// A reviewed configuration is stored and contains only eligible steps.
    pub configuration: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Decision {
    Ignore,
    /// Tell the user and wait for an explicit action in the application.
    Notify(&'static str),
    /// Eligible for review. The caller must never initiate authentication.
    Reapply,
}

pub fn decide(trigger: Trigger, ctx: Context) -> Decision {
    if !ctx.opted_in {
        return Decision::Ignore;
    }
    match trigger {
        Trigger::PowerSourceChange | Trigger::Hotkey => {
            Decision::Notify("Settings were not changed. Open the application to review them.")
        }
        Trigger::Login | Trigger::Resume => {
            if !ctx.gate {
                Decision::Notify("Automatic reapply is disabled in this build.")
            } else if ctx.hold {
                Decision::Notify(
                    "Session review skipped. Cannot confirm that hardware writes are clear of a hold.",
                )
            } else if !ctx.configuration {
                Decision::Notify(
                    "Session review skipped. The approved preset is missing, changed or unavailable.",
                )
            } else {
                Decision::Reapply
            }
        }
    }
}

/// Parses one `gdbus monitor` line for logind `PrepareForSleep`. Returns
/// `Some(true)` before sleep and `Some(false)` after resume. Every other line,
/// including truncated or decorated ones, is ignored.
pub fn parse_prepare_for_sleep(line: &str) -> Option<bool> {
    let args = line
        .strip_suffix('\n')
        .unwrap_or(line)
        .strip_prefix("/org/freedesktop/login1: org.freedesktop.login1.Manager.PrepareForSleep ")?;
    match args {
        "(true,)" => Some(true),
        "(false,)" => Some(false),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const READY: Context = Context {
        opted_in: true,
        gate: true,
        hold: false,
        configuration: true,
    };

    #[test]
    fn nothing_happens_without_opt_in() {
        for trigger in [
            Trigger::Login,
            Trigger::Resume,
            Trigger::PowerSourceChange,
            Trigger::Hotkey,
        ] {
            let ctx = Context {
                opted_in: false,
                ..READY
            };
            assert_eq!(decide(trigger, ctx), Decision::Ignore);
        }
    }

    #[test]
    fn reapply_needs_gate_no_hold_and_a_reviewed_configuration() {
        for trigger in [Trigger::Login, Trigger::Resume] {
            assert_eq!(decide(trigger, READY), Decision::Reapply);
            for ctx in [
                Context {
                    gate: false,
                    ..READY
                },
                Context {
                    hold: true,
                    ..READY
                },
                Context {
                    configuration: false,
                    ..READY
                },
            ] {
                assert!(matches!(decide(trigger, ctx), Decision::Notify(_)));
            }
        }
        for trigger in [Trigger::PowerSourceChange, Trigger::Hotkey] {
            assert!(matches!(decide(trigger, READY), Decision::Notify(_)));
        }
    }

    #[test]
    fn only_exact_logind_lines() {
        let prefix = "/org/freedesktop/login1: org.freedesktop.login1.Manager.PrepareForSleep";
        assert_eq!(
            parse_prepare_for_sleep(&format!("{prefix} (true,)")),
            Some(true)
        );
        assert_eq!(
            parse_prepare_for_sleep(&format!("{prefix} (false,)\n")),
            Some(false)
        );
        for line in [
            String::new(),
            format!("{prefix} (true)"),
            format!("{prefix} (false,) "),
            format!(" {prefix} (false,)"),
            format!("{prefix}X (false,)"),
            "/org/freedesktop/login1: org.freedesktop.login1.Manager.PrepareForShutdown (true,)"
                .into(),
            "/other: org.freedesktop.login1.Manager.PrepareForSleep (false,)".into(),
        ] {
            assert_eq!(parse_prepare_for_sleep(&line), None, "{line:?}");
        }
        assert_eq!(Trigger::parse("resume"), Ok(Trigger::Resume));
        assert!(Trigger::parse("hotkey").is_err());
    }
}
