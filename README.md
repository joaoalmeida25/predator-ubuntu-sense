<div align="center">
  <img src="apps/desktop/src-tauri/icons/256x256.png" width="96" alt="Predator Ubuntu Sense project mark">

  <h1>Predator Ubuntu Sense</h1>
  <p><strong>Your Predator. Your Linux desktop.</strong></p>
  <p>An unofficial desktop control center for supported Acer Predator laptops on Ubuntu.</p>
  <p>Ubuntu · Rust · Tauri 2 · React · MIT</p>
  <p>English | <a href="README.pt-BR.md">Português (Brasil)</a></p>
</div>

---

**Version 1.0.0:** the Debian package has passed isolated installation tests and manual acceptance on the reference machine. See [GitHub Releases](https://github.com/joaoalmeida25/predator-ubuntu-sense/releases) for available published artifacts.

[Features](#features) · [Compatibility](#compatibility) · [Installation](#installation) · [First use](#first-use) · [Safety](#safety) · [Development](#development)

## Why Predator Ubuntu Sense?

Manage the supported hardware controls of your Predator laptop from a single native desktop application, without running the whole graphical interface as root. See live hardware information, adjust supported settings, and save configurations for later use.

Predator Ubuntu Sense is a **control center, not a replacement kernel driver**. It uses Linux interfaces and a compatible external driver, including [Linuwu Sense](https://github.com/0x7375646F/Linuwu-Sense), where required.

## Features

| Page | What you can do in the reviewed hardware-enabled build |
| --- | --- |
| **Overview** | See CPU, GPU, temperatures, RAM, storage, battery, fan RPM and runtime status. CPU package power is available through an authorized session when supported. |
| **Performance** | Choose from the available firmware profiles and use Auto, Max or bounded manual CPU/GPU fan control (50–100%). |
| **Lighting** | Adjust keyboard static color, four zones, supported effects, HSV/HEX and brightness. Cover-logo control depends on target verification. |
| **Power** | Monitor battery and AC status, manage supported battery limits and device settings. Calibration is a supervised, high-impact operation. |
| **Presets** | Create, edit, delete and explicitly apply reviewed presets with per-step results. |
| **Settings** | Change language and refresh interval, authorize controls, inspect capabilities, and access diagnostics and recovery guidance. |

The interface supports English, Brazilian Portuguese and Spanish. Capabilities are detected at runtime, constrained by the build's feature gates. Unsupported or unknown values remain unavailable; no simulated measurement is presented as real hardware data.

## Compatibility

| Reference environment | Locally tested configuration |
| --- | --- |
| Laptop | Acer Predator Helios Neo 16 AI — PHN16-73 (PHN16-73-76TF) |
| OS | Ubuntu 26.04.1 LTS, GNOME Wayland |
| Kernel | 7.0.0-48-generic |
| BIOS | V1.26 |
| CPU / GPU | Intel Core Ultra 7 255HX / NVIDIA GeForce RTX 5070 |
| External driver | Linuwu Sense, revision `4483b6c38b9bb963ac9ada9ca476578e0c63cc08` |
| RGB controller | ENEK5130 / 0CF2:5130 |

Secure Boot was disabled on the reference machine; that is an observation, not a recommendation to disable it. A compatible signed module or administrator-approved module configuration is required where applicable.

This is a **single-machine reference**, not a compatibility promise for other Predator or Nitro models, kernels, distributions or desktop sessions. Some controls remain conditional even on the reference model.

**Not included as supported functionality:** live automatic fan curves, GPU MUX switching, lighting-button writes, background login/resume reapplication. The optional PredatorSense physical-key shortcut requires a verified GNOME Wayland mapping. See [installation and compatibility details](INSTALL.md).

## Installation

The distribution format is a Debian package containing the desktop, matching CLI and privileged helper, and the administrator-authenticated Polkit policy. It does **not** install or replace Linuwu Sense.

Download the approved amd64 Debian package and its SHA-256 checksum from [GitHub Releases](https://github.com/joaoalmeida25/predator-ubuntu-sense/releases) when available. Follow [INSTALL.md](INSTALL.md) for prerequisites, checksum verification, installation and offline maintenance. Do not mix a local installation with the Debian package. The external driver must already be compatible and installed.

## First use

1. Open **Predator Ubuntu Sense** from the application menu.
2. On an eligible foreground launch, Ubuntu requests administrator authentication once. Authorize only when you intend to use the supported controls.
3. If you cancel, the dashboard remains readable. Use **Authorize controls** in the notice or Settings when you are ready.
4. Change only the settings supported by your machine. Read all warnings and confirmations, especially for profile changes, fans and battery calibration.
5. The session expires after at most 15 minutes and is designed to end when the desktop closes, the session is locked or lost, or the system suspends. Reauthorization is explicit; background polling never prompts.

Sensitive operations may require separate authorization. Authorization alone does not apply a preset or change hardware.

## Safety

> [!IMPORTANT]
> Never run the graphical application as root, use passwordless privilege rules, or bypass an unavailable capability. If a write result is uncertain or hardware controls are held, stop and follow the recovery guidance. Do not retry, replay a preset, delete protected state, or assume restarting resolves the operation.

The desktop remains unprivileged. Hardware writes are routed through validated Rust commands and an administrator-authenticated helper. The broker uses a short-lived session, explicit operation types and guarded dispatch. See [SECURITY.md](SECURITY.md) for the security boundary, limitations and reporting procedure.

## Development

The monorepo contains a Tauri + React + TypeScript desktop and a Rust workspace. Normal source builds disable candidate hardware-write gates by default.

```bash
git clone https://github.com/joaoalmeida25/predator-ubuntu-sense.git
cd predator-ubuntu-sense
cd apps/desktop
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

Use the build prerequisites and additional checks in [CONTRIBUTING.md](CONTRIBUTING.md). The [desktop development guide](apps/desktop/README.md) explains polling, authorization and preset behavior. See [CHANGELOG.md](CHANGELOG.md) for the v1.0.0 changes.

## License and acknowledgements

The project source declares the [MIT license](LICENSE). Visual assets were created with AI during project development, according to the author. Third-party components retain their respective licenses. Linuwu Sense is maintained separately under its own GPL-3.0 license; this repository does not distribute its kernel module. Acer and Predator are trademarks of their respective owners.

This is an independent community project, **not affiliated with or endorsed by Acer**. Hardware control is model-specific and is used at your own risk.
