# Predator Ubuntu Sense desktop

Tauri + React control center. The frontend only calls Tauri commands; hardware
rules and privileged writes live in the Rust layers.

## Pages

| Page        | Contents                                                        |
| ----------- | --------------------------------------------------------------- |
| Overview    | System information, telemetry, fans and runtime state           |
| Performance | Reported profiles, load, temperatures, fan mode when supported  |
| Lighting    | Static color and brightness for each reported device            |
| Power       | Battery, AC, battery limiter, boot sound, backlight timeout     |
| Presets     | Create, edit, delete and apply, with per-step results           |
| Settings    | Refresh interval, capabilities, runtime and diagnostics report  |

## Behavior

- `get_control_snapshot` is polled every 3 to 60 seconds (default 5). Reads never
  overlap, and a read that started before a write is discarded.
- Nothing is written without an explicit user action.
- Only one action runs at a time. The snapshot is read again afterwards.
- Controls are disabled when a capability is unavailable or the last read
  failed. Unknown values are shown as "Not available".

### Presets

- Names are 1 to 80 printable characters (Unicode code points, after trimming).
- Apply sends the listed record as `expectedPreset`. It is disabled while the
  list is loading or failed to load, and when none of the preset's settings are
  supported.
- After `PRESET_STALE:` the list is reloaded, and the preset has to be reviewed
  and confirmed before it can be applied again.
- The last apply report stays available across pages until dismissed.

### Unknown outcomes

- `MUTATION_UNCERTAIN:` locks every hardware control and shows a banner on all
  pages. Refreshing, dismissing messages or changing pages does not release it,
  and nothing is retried. Reads, diagnostics, presets and preferences keep
  working.
- The lock is held in memory. The backend owns any hold that outlives the app,
  so after a restart the UI learns of it from the first rejected write.
- `STORAGE_UNCERTAIN:` makes the UI read the stored data again. Saving and
  deleting presets stay blocked until that read succeeds, and a creation found
  in the list is not created a second time.

## Development

```bash
pnpm install
pnpm test
pnpm build
pnpm tauri dev
```

`pnpm test` uses `node:test` with synthetic fixtures (Node 22.6 or newer). It
covers the framework-free modules, not React hooks or views.
