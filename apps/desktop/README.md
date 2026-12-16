# Predator Ubuntu Sense desktop

[Project home](../../README.md) · [Contributing](../../CONTRIBUTING.md) · [Security](../../SECURITY.md)

Tauri + React + TypeScript control center. The frontend calls typed Tauri commands; hardware rules and privileged writes live in the Rust layers.

## Pages

| Page | Contents |
| --- | --- |
| Overview | Device information, CPU/GPU metrics, memory, storage, battery, fans and integration status |
| Performance | Firmware profiles, temperatures, utilization and supported fan controls |
| Lighting | Supported keyboard colors, zones, effects, brightness and verified cover-logo control |
| Power | Battery, AC, supported limits, device settings and guarded calibration |
| Presets | Create, edit, delete and explicitly apply, with per-step results |
| Settings | Language, refresh interval, authorization, runtime capabilities and diagnostics |

## Polling and control flow

- Control snapshots are polled at 3–60-second intervals (default 5 seconds). Reads are coalesced; a read superseded by a write is discarded. Unknown or stale data cannot authorize a hardware change.
- A separate broker power read samples the authorized desktop session approximately every second. Invalid or stale samples are cleared; no read requests authorization.
- The startup authorization attempt is one-shot for an eligible foreground launch with a healthy snapshot and clear hold. The native latch also prevents duplicate prompts. Cancelling, revoking or expiring a session does not prompt automatically again.
- Routine hardware mutations require an active authorized session. Explicit calibration stop retains its protected authorization route before dispatch; local preference and preset maintenance do not require a hardware session. Critical operations retain their own safeguards.
- A single action runs at a time. Refresh and independent readback follow applicable actions. The frontend is not the security boundary; native validation and the privileged helper enforce it.
- No hardware changes occur merely because a session was authorized. Missing capabilities remain unavailable.

## Presets and recovery

Names use 1–80 printable characters (Unicode code points after trimming). Apply sends the listed record as `expectedPreset`; stale or unsupported selections cannot be silently replayed. Following `PRESET_STALE:`, the user must review and confirm the reloaded preset before applying again.

The last apply report stays available across pages until dismissed. `STORAGE_UNCERTAIN:` triggers a fresh read of stored data; uncertain creation must not create a duplicate, and further storage writes remain blocked until reconciliation.

`MUTATION_UNCERTAIN:` or an unresolved/unknown hardware hold blocks hardware requests. A successful refresh does not clear a hold. Protected state is checked before dispatch and surfaced by snapshots; no automatic retry or application reset is allowed. Read-only diagnostics and eligible local actions remain available. Follow [SECURITY.md](../../SECURITY.md).

## Development

From this directory, with the [project prerequisites](../../CONTRIBUTING.md#development-prerequisites) installed:

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

`pnpm tauri dev` starts the development UI. Hardware queries require trusted matching installed companions. Do not run the development UI as root or circumvent native security checks.

Frontend tests use `node:test` with synthetic fixtures and TypeScript type stripping. They cover framework-free modules, not end-to-end graphical or physical hardware behavior. Keep English, Portuguese and Spanish dictionaries aligned.
