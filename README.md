# Predator Ubuntu Sense

Unofficial Linux control center for Acer Predator laptops.

This project is **not affiliated with Acer**. It targets Linux users who need a native alternative to parts of PredatorSense. Use it at your own risk, especially for hardware-control features.

## Current status

The project is in active early development and is currently centered on the Acer Predator PHN16-73 running Ubuntu Linux.

The following environment comes from historical development notes. Hardware compatibility, privilege enforcement and the Debian package remain unverified for this correction build. Version `0.1.0` remains under review.

```text
Model: Acer Predator PHN16-73
OS: Ubuntu 24.04
Kernel: 6.14.x
Secure Boot: disabled
RGB controller: ENEK5130 / 0CF2:5130
```

Backend features include

- Rust workspace with shared core logic, CLI, and privileged helper.
- `predatorctl` commands for diagnostics, driver runtime status, profiles, RGB, battery limiter, and device settings.
- Tauri + React desktop app under `apps/desktop`.
- A read-only `predatorctl snapshot` JSON response with independent telemetry, driver checks and capability reasons.
- Typed Tauri commands for snapshots, explicit actions, per-user presets and preferences.
- Fan RPM monitoring where available.
- Controlled privileged operations are kept outside the React frontend.
- Candidate fan auto, maximum and bounded manual control, keyboard zones and effects, and extra driver settings. All are disabled in normal builds until physical validation. None is certified on hardware.
- Fan curve configuration and a gated single-sample preview. Live fan control by curve remains blocked.
- Gated, explicit calibration, lighting probes, cover static color and mode-key observation. The internal panel GPU and recovery plan are read-only.
- Optional login launch and review reminders in validation builds. Events never authenticate or change hardware.

Hardware support is model-specific. Candidate features remain disabled until supervised hardware validation.

## Architecture overview

This is a modular monorepo with Rust crates for system integration and a Tauri desktop app for the GUI.

```text
crates/
├── predator-core       # Shared domain and Linux integration logic
├── predatorctl         # User-facing CLI
└── predator-helper     # Privileged helper for controlled protected writes

apps/
└── desktop             # Tauri + React desktop application
```

System requests follow this path.

```text
React UI -> Tauri commands -> predatorctl -> predator-core -> Linux interfaces
                                      |
                                      └-> predator-helper for privileged writes
```

The frontend must remain unprivileged. It should never read sysfs directly, call `pkexec`, or execute privileged commands itself.

## Main modules

### `crates/predator-core`

Shared Rust library with domain types, adapters, and hardware-facing integration logic.

Responsibilities include reading supported Linux interfaces, validating values, and exposing reusable capability-oriented APIs.

### `crates/predatorctl`

CLI entry point for normal user interaction and for the desktop app integration layer.

Examples:

```bash
predatorctl snapshot
predatorctl status
predatorctl drivers status
predatorctl profile get
predatorctl rgb get
```

### `crates/predator-helper`

Privileged helper used for controlled writes to protected system paths. The GUI should not run as root; write operations must remain centralized behind this helper path.

### `apps/desktop`

Tauri + React application. Tauri dispatches hardware actions through fixed CLI arguments and stores presets and preferences in the user’s application data directory.

## Local setup

Use Rust 1.89 or later for file locking, Node, pnpm and the Tauri Linux build dependencies. Install desktop dependencies from the repository root.

```bash
cd apps/desktop
pnpm install
```

For hardware-backed functionality, the target machine must also have the expected Linux interfaces and runtime dependencies configured for the target model.

## Main commands

Validate the Rust workspace from the repository root.

```bash
cargo fmt
cargo check --locked
```

Read system information from source.

```bash
cargo run -p predatorctl -- snapshot
cargo run -p predatorctl -- status
cargo run -p predatorctl -- drivers status
cargo run -p predatorctl -- profile get
```

Build the desktop frontend from the repository root.

```bash
cd apps/desktop
pnpm build
```

Run the desktop app in development mode from the repository root. Desktop hardware queries require an installed, matching CLI.

```bash
cd apps/desktop
pnpm tauri dev
```

## Ubuntu packaging

Run `./scripts/build-deb.sh` from the repository root to build the companion binaries and Tauri Debian package together. The build uses the workspace lockfile and checks the resulting archive. The package carries a separate administrator-authenticated Polkit policy. It leaves driver installation and service management to the administrator.

The package and its companion binaries must come from the same verified build and use matching feature gates. Do not mix a legacy installation with the new package. Review legacy permissions, protected runtime state and outstanding operations before installation or migration.

## Safety note

If a command reports `MUTATION_UNCERTAIN:` or an unknown hold status, stop all hardware requests and do not retry. Preserve the error, time and requested operation, and request administrator review. Refreshing, restarting the app or rebooting cannot establish that an outstanding operation has finished.

An administrator must verify protected state, pending operations, locks, authentication and outstanding processes, then independently establish the actual hardware state. Keep the hold if the result or quiescence is uncertain. There is no application reset command; any recovery must preserve evidence and follow a documented administrative reconciliation. Never replay a preset automatically.

Hardware-control behavior depends on model-specific Linux interfaces. Do not assume compatibility with other Acer Predator or Nitro models without validating the available sysfs paths, kernel support, and external driver/runtime dependencies.
