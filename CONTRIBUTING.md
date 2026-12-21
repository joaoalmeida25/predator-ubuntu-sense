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

## Feature gates

Candidate hardware access is controlled by Cargo features in `crates/predator-core/Cargo.toml`, all off by default: `candidate-fan`, `candidate-fan-manual`, `candidate-fan-curve` (shadow evaluation only; the curve write path stays blocked), `candidate-lighting`, `candidate-lighting-targets`, `candidate-settings`, `candidate-battery-calibration`, `candidate-hotkeys`, `candidate-session` and `candidate-reapply`. ENE lighting additionally needs `PREDATOR_ENE_RGB_VALIDATION=1` at compile time (`build.rs`). Gates are compile-time, so the desktop, `predatorctl` and the helper must be built with the same set.

## Continuous integration

`.github/workflows/ci.yml` runs on pushes to `main` and on pull requests, on a GitHub-hosted Ubuntu runner with read-only permissions. It installs Tauri's build dependencies on the disposable runner, then runs the frozen frontend install, `pnpm test`, `pnpm build`, `cargo check --locked --workspace`, `cargo test --locked --workspace -- --test-threads=1` and the Python script tests. It builds with default features only, uses synthetic tests, does not install the application or driver, and does not publish anything. The workflow has not yet been validated on GitHub.

## Pull requests

- Explain the problem, supported hardware assumptions, changed behavior and tests.
- If an AI tool did meaningful work on the change (code, tests or docs), say so in the PR description. You must understand, review and test what you submit, whoever or whatever wrote it.
- By contributing you agree your work is licensed under the project's [MIT license](LICENSE). Don't submit code you can't license that way, or copied from GPL projects such as Linuwu Sense.
- Preserve capability checks, validation, explicit user intent, safe limits, session revocation and mutation hold behavior. Do not introduce automatic hardware writes, replay, passwordless policies or arbitrary privileged execution.
- Update all three translation dictionaries when adding UI text. Add focused regression tests for pure logic, parsing, authorization, error paths and state transitions.
- For hardware-specific fixes, distinguish synthetic tests from actual supervised hardware observations. Provide sanitized compatibility details; do not assume identical interfaces on other models.
- Never include credentials, private engineering records, local caches, compiled binaries or sensitive diagnostics in commits.

See the [desktop guide](apps/desktop/README.md) for UI-specific invariants. Packaging changes require matching builds, archive verification and a separate installation/recovery review. Report security issues privately using [SECURITY.md](SECURITY.md).

## Application icon

The selected source is `apps/desktop/src/assets/brand/app-icons/originais/controle-performance.png`; its exports have a `SHA256SUMS` in the app-icons directory. The nine bundled PNGs in `apps/desktop/src-tauri/icons/` are specified by `bundle.icon` in `tauri.conf.json`. To update the icon, regenerate the canonical sizes, check dimensions and transparency, update checksums and verify the launcher and package. Do not substitute official Acer or Predator artwork.

## Maintainer release validation

Not needed for ordinary contributions.

- **Default package build:** `scripts/build-deb.sh` keeps candidate hardware gates disabled. `scripts/build-deb.sh --release-candidate` selects the exact reviewed gates for all three companions and verifies their archive bytes. Use it only for release validation. Installed companions must match the chosen gates.
- **Fixture suite:** run `python3 scripts/test_deb_lifecycle.py` as an unprivileged user.
- **Real dpkg QA:** use a disposable amd64 Ubuntu VM with its own filesystems and process namespace, no host mounts or hardware passthrough, and a snapshot. Build and verify the candidate, then check fresh install, retry, reinstall, upgrade, downgrade, remove and purge. After each operation check state owners, modes, inodes and fixture contents. Exercise local-install conflicts, pending evidence, a held directory lock and an inert process with a matching executable name, and use controlled dpkg fault cases to confirm abort and failed-upgrade behavior. Keep the reference machine outside this environment.
- **v1.0.0 scope:** archive and protected-state checks, 13 isolated lifecycle scenarios and three icon-package update/rollback scenarios. Different-version update and downgrade used synthetic version metadata; the icon update used real packages. Manual acceptance was done on the reference machine. Calibration stop after session expiry is still pending physical validation. The `v1.0.0` tag is historical; don't move it.
