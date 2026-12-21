# AGENTS.md

Notes for coding assistants working in this repository. User-facing docs are in `README.md`, `INSTALL.md`, `CONTRIBUTING.md` and `SECURITY.md`; this file only covers what you need to change code safely.

## What this is

Unofficial Linux control center for a specific Acer Predator laptop (reference: PHN16-73 on Ubuntu 26.04). It integrates with the external Linuwu Sense driver; it is not a driver. Rust workspace plus a Tauri 2 + React + TypeScript desktop app. License: MIT.

```text
React UI -> Tauri commands -> predatorctl -> predator-core -> Linux interfaces
                                   └-> predator-helper (privileged writes)
```

```text
crates/predator-core     domain rules, Linux adapters, guarded lifecycle, broker
crates/predatorctl       CLI and authenticated helper launcher
crates/predator-helper   restricted privileged operations
apps/desktop             React UI (src/) and Tauri host (src-tauri/)
packaging/, scripts/     Polkit policy, Debian lifecycle, build and verification tools
```

## Invariants

- The frontend is not a security or hardware boundary. React never touches sysfs, `pkexec`, `sudo`, shell commands or raw device paths; services only call Tauri `invoke`.
- Privileged operations stay centralized in `predator-helper`. Tauri routes reads through `predatorctl`; the CLI launches the authenticated broker and the desktop uses the bound channel for routine requests.
- The GUI never runs as root. No passwordless Polkit rules, no automatic hardware writes, no replay or retry of uncertain writes, no application "reset" of a mutation hold.
- Unknown or unsupported values show as unavailable. Do not invent telemetry or show simulated data as real.
- Hardware features are compile-time gated by the `candidate-*` features in `crates/predator-core/Cargo.toml` (ENE lighting also needs `PREDATOR_ENE_RGB_VALIDATION=1` at compile time). Defaults are off. Do not enable them in default builds, CI or tests. Desktop, `predatorctl` and helper must be built with matching gates.
- Do not change hardware/runtime logic, Tauri command names, install scripts or packaging unless the task asks for it.
- Do not commit official Acer/Predator artwork or logos.
- Never put credentials, local caches, compiled binaries or diagnostics in commits.

## What not to run

Unless the task explicitly says so, do not:

- start `pnpm tauri dev` or any GUI,
- use `sudo`/`pkexec`, install packages, or run `scripts/install-local.sh`,
- load/unload drivers, touch `/var/lib/predator-ubuntu-sense`, or probe hardware,
- run `scripts/build-deb.sh` or any dpkg lifecycle outside a disposable VM.

Tests are synthetic and unprivileged. A passing test is not evidence that hardware works.

## Frontend layout

Source is in `apps/desktop/src`: `app/` (shell), `features/<name>/`, `shared/` (components, services, styles, types, utils), `assets/` (global assets: `brand/`, `device/`, `icons/`).

The app has six active pages (overview, performance, lighting, power, presets, settings). Navigation is local shell state in `app.component.tsx`; there is no router, and none should be added without a request. There are no disabled or "Soon" entries; do not add dead header or sidebar buttons.

Responsibility split:

- **Component** (`*.component.tsx`): orchestrates, calls hooks, passes typed props to the view. No direct `invoke`.
- **View** (`*-view.component.tsx`, `*-view.types.ts`): render-only; no hooks, services or Tauri.
- **Hook** (`use-*.hook.ts`): state, async transitions, loading/error handling.
- **Service** (`*.service.ts`): the `invoke` boundary only; no React, explicit return type.
- **Context**: provider wiring only.

Style:

- Folder-per-component/hook/service, kebab-case names, suffixes as above plus `*.type(s).ts`, `*.mock.ts`, `*.module.css`.
- Named exports only, arrow functions, `import type` for types, explicit prop and return types, no `any` (use `unknown` and narrow). Use the shared `AsyncState<TData>` for async UI state.
- CSS Modules consuming the tokens in `shared/styles/global.css`; keep global CSS to reset, tokens and base selectors. No `styled-components`.
- Add UI text to all three dictionaries (English, Brazilian Portuguese, Spanish). Do not show words like "mock" or "placeholder" in normal UI.
- Window: default 1560x840, minimum 1280x760 (`tauri.conf.json`). Desktop-first; no mobile layout. Avoid main-window scroll at the default size.
- Global assets live under `src/assets` (SVG for marks and icons, WebP for heavy renders), not under `shared/`. No new dependencies without a concrete need.

## Commands

From the repository root:

```bash
cargo check --locked --workspace
cargo test --locked --workspace -- --test-threads=1
python3 -B -m unittest discover -s scripts -p 'test_*.py'
git diff --check
```

From `apps/desktop`:

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

Tested toolchain: Rust 1.97.1, Node 22.23.1, pnpm 9.12.2. Tauri needs `apps/desktop/dist` (from `pnpm build`) before it compiles in tests. Report exactly which of these you ran and which you skipped.
