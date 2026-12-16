# Security policy

[Home](README.md) · [Installation](INSTALL.md)

## Supported release status

Version 1.0.0 has undergone independent focal security reviews, isolated Debian lifecycle validation and manual acceptance on the reference machine. There is no published support window or security-maintenance SLA. These checks are not a certification of other hardware.

## Security model

- The graphical application runs as an ordinary user. Rust/Tauri routes supported operations to trusted CLI and helper paths. The frontend is not a security boundary.
- Polkit requires administrator authentication in an active local session. Both the routine-session and separate privileged-command policies deny inactive/other sessions; no retained passwordless grant is required.
- Routine controls use a typed broker session bound to the originating desktop and local graphical session, with a lifetime of at most 15 minutes. Peer credentials, matching compiled gates and process/session identity are checked. Closing, locking, suspension and lost identity are designed to revoke the session. Reads do not reconnect it.
- The startup flow can attempt authorization once on an eligible foreground launch. Cancellation and expiry do not trigger automatic retries. Explicit reauthorization is available; critical operations retain their separate confirmations and authorization requirements.
- Calibration stop is an explicit guarded exception that may obtain an authorized session before dispatch if needed. It cannot replay a dispatched or uncertain write. Do not start a calibration simply to exercise this path.
- Hardware commands validate capabilities and inputs, and protected writes use lifecycle markers and acknowledgements. An unresolved or unknown state fails closed. Presets do not retry or replay automatically.

These are design constraints and reviewed code paths, not a guarantee that all security or hardware risks are eliminated. The physical calibration-stop-after-expiry scenario still needs dedicated validation.

## If an operation is uncertain

If `MUTATION_UNCERTAIN:`, a hardware hold, or unknown hold status appears:

1. Stop all hardware requests. Do not resend the operation or replay a preset.
2. Preserve the message, timestamp, requested operation, app version and relevant diagnostics.
3. Have an administrator assess the protected state, pending operations, locks, processes, authentication and actual hardware state independently.
4. Keep the hold if the result or quiescence cannot be established.

There is no application reset command. Restarting the app, rebooting, refreshing the snapshot or deleting a marker is not proof that a previous write finished. Recovery must preserve evidence and must never bypass safety checks. For thermal, electrical or battery concerns, prioritize the manufacturer's safe recovery procedures.

## Report a vulnerability

Use the repository's [Security page](https://github.com/joaoalmeida25/predator-ubuntu-sense/security) and private vulnerability reporting if enabled. Otherwise request a private contact channel from the maintainer before sharing sensitive details. Do not post exploit instructions, credentials, private diagnostics or unresolved privileged-operation details in a public issue.

Include the affected commit/version, laptop model, OS/kernel, prerequisites, expected and actual behavior, and a minimal safe reproduction using synthetic inputs when possible. Redact usernames, paths, device identifiers, serial numbers, tokens and unrelated logs. Do not trigger dangerous hardware operations to demonstrate a vulnerability.

For ordinary compatibility or UI issues, use [GitHub Issues](https://github.com/joaoalmeida25/predator-ubuntu-sense/issues) with a sanitized report.
