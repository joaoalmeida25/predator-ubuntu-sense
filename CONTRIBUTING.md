# Contributing

[Home](README.md) · [Security](SECURITY.md)

Contributions to Linux hardware compatibility, accessible UI, localization, tests and documentation are welcome. Keep changes small, testable and focused. Discuss changes to privilege boundaries or hardware writes before implementing them.

## Project structure

```text
apps/desktop/             React + TypeScript UI
apps/desktop/src-tauri/   Native Tauri commands and session integration
crates/predator-core/     Domain rules, Linux adapters, guarded lifecycle and broker
crates/predatorctl/       CLI and authenticated helper launcher
crates/predator-helper/   Restricted privileged operations
packaging/                Policy and desktop/session integration assets
scripts/                  Packaging, configuration and verification tools
```

```mermaid
flowchart LR
    UI[React UI] --> T[Tauri commands]
    T --> C[predatorctl]
    C --> R[Linux read interfaces]
    C --> P[Polkit authentication]
    P --> H[Privileged helper]
    H --> W[Validated hardware interfaces]
    T -->|Routine session broker| H
```

The diagram is conceptual: the CLI launches the authenticated broker helper, then the desktop uses the bound channel for supported routine requests. The frontend never opens raw hardware paths or executes privileged commands itself.

## Development prerequisites

Use a Linux development system with Rust, Node.js, pnpm, Python 3, and the [Tauri v2 Linux prerequisites](https://v2.tauri.app/start/prerequisites/). Build and QA on the reference machine used Rust 1.97.1, Node 22.23.1 and pnpm 9.12.2. These are tested versions, not a claim of minimum supported versions. Keep the workspace and frontend lockfiles intact.

Install frontend dependencies from `apps/desktop`:

```bash
cd apps/desktop
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

From the repository root, run Rust and packaging checks:

```bash
cargo check --locked --workspace
cargo test --locked --workspace -- --test-threads=1
python3 -B -m unittest discover -s scripts -p 'test_*.py'
git diff --check
```

The reviewed release-candidate configuration must additionally pass the same suites with its exact feature gates and the ENE compile-time interlock. Test execution is synthetic; passing tests do not prove physical hardware compatibility. Default builds intentionally keep candidate hardware controls off. Do not enable them indiscriminately, install mismatched companions, or run the development GUI as root.

`pnpm tauri dev` can be used from `apps/desktop` for UI development. Live hardware reads depend on trusted, matching installed companions; privileged paths may reject development executables. Do not weaken those checks to make development easier.

## Pull requests

- Explain the problem, supported hardware assumptions, changed behavior and tests.
- Preserve capability checks, validation, explicit user intent, safe limits, session revocation and mutation hold behavior. Do not introduce automatic hardware writes, replay, passwordless policies or arbitrary privileged execution.
- Update all three translation dictionaries when adding UI text. Add focused regression tests for pure logic, parsing, authorization, error paths and state transitions.
- For hardware-specific fixes, distinguish synthetic tests from actual supervised hardware observations. Provide sanitized compatibility details; do not assume identical interfaces on other models.
- Never include credentials, private engineering records, local caches, compiled binaries or sensitive diagnostics in commits.

See the [desktop guide](apps/desktop/README.md) for UI-specific invariants. Packaging changes require matching builds, archive verification and a separate installation/recovery review. Report security issues privately using [SECURITY.md](SECURITY.md).
