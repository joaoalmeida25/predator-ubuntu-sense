# Predator Ubuntu Sense

[Português (Brasil)](README.pt-BR.md)

I built this to control my Predator laptop from a normal Ubuntu desktop app, without running the whole GUI as root. It shows live hardware information, lets you change the supported settings, and saves presets.

It is a **control center that integrates with [Linuwu Sense](https://github.com/0x7375646F/Linuwu-Sense), not a kernel driver**. It reads Linux interfaces and relies on a compatible external driver that you install separately.

![Overview page of Predator Ubuntu Sense (Portuguese UI)](docs/screenshots/overview.webp)

*Overview page on the reference machine, with the interface set to Brazilian Portuguese.*

## Features

| Page | What it does (in v1.0.0) |
| --- | --- |
| **Overview** | CPU, GPU, temperatures, RAM, storage, battery, fan RPM and runtime status. CPU package power appears in an authorized session when supported. |
| **Performance** | Available firmware profiles; Auto, Max or bounded manual CPU/GPU fan control (50–100%). |
| **Lighting** | Keyboard static color, four zones, supported effects, HSV/HEX and brightness. Cover-logo control depends on target verification. |
| **Power** | Battery and AC status, supported battery limits and device settings. Calibration is supervised and high-impact. |
| **Presets** | Create, edit, delete and explicitly apply presets, with per-step results. |
| **Settings** | Language, refresh interval, authorization, capabilities, diagnostics and recovery guidance. |

The UI is available in English, Brazilian Portuguese and Spanish. Capabilities are detected at runtime and limited by the build's compile-time feature gates. Unsupported or unknown values stay unavailable; nothing simulated is shown as a hardware measurement.

## Compatibility

The reference machine used for physical validation:

| | Reference machine |
| --- | --- |
| Laptop | Acer Predator Helios Neo 16 AI — PHN16-73 (PHN16-73-76TF) |
| OS | Ubuntu 26.04.1 LTS, GNOME Wayland |
| Kernel | 7.0.0-48-generic |
| BIOS | V1.26 |
| CPU / GPU | Intel Core Ultra 7 255HX / NVIDIA GeForce RTX 5070 |
| External driver | Linuwu Sense, revision `4483b6c38b9bb963ac9ada9ca476578e0c63cc08` |
| RGB controller | ENEK5130 / 0CF2:5130 |

Secure Boot was disabled on that machine. That is an observation, not a recommendation. Where applicable you need a compatible signed module or an administrator-approved module setup.

I make no compatibility claim for other Predator or Nitro models, kernels, distributions or sessions. Some controls stay conditional even on the reference model.

**Not supported:** live automatic fan curves, GPU MUX switching, lighting-button writes, and reapplying settings in the background at login or resume. The optional PredatorSense key shortcut needs a verified GNOME Wayland mapping (see [INSTALL.md](INSTALL.md)).

**Known limitation:** stopping a battery calibration after the authorized session has expired has not been validated on real hardware yet. Synthetic tests do not establish hardware compatibility.

## Installation

Distribution is a Debian package with the desktop app, matching CLI and privileged helper, and an administrator-authenticated Polkit policy. It does **not** install or replace Linuwu Sense, which must already be installed and compatible.

Download the amd64 `.deb` and `SHA256SUMS` from the [v1.0.0 release](https://github.com/joaoalmeida25/predator-ubuntu-sense/releases/tag/v1.0.0), then follow [INSTALL.md](INSTALL.md): prerequisites, checksum verification, offline maintenance and rollback. Don't mix a local `/usr/local` installation with the package.

## First use

1. Open **Predator Ubuntu Sense** from the application menu.
2. On an eligible foreground launch, Ubuntu asks for administrator authentication once. Authorize only if you want to use the controls.
3. If you cancel, the dashboard stays readable. Use **Authorize controls** in the notice or in Settings later.
4. Change only what your machine supports and read the confirmations, especially for profiles, fans and battery calibration.
5. A session lasts at most 15 minutes and is meant to end when the app closes, the session locks or is lost, or the system suspends. Reauthorization is always explicit; background polling never prompts.

Authorizing alone never applies a preset or changes hardware.

## Safety

> [!IMPORTANT]
> Never run the graphical app as root, add passwordless privilege rules, or work around an unavailable capability. If a write result is uncertain or hardware controls are held, stop and follow the recovery guidance in [SECURITY.md](SECURITY.md). Don't retry, replay a preset, delete protected state, or assume a restart fixes it.

The GUI stays unprivileged. Hardware writes go through validated Rust commands and an administrator-authenticated helper, using a short-lived session with typed operations. [SECURITY.md](SECURITY.md) has the security boundary, limits and how to report a vulnerability.

## Development

Tauri + React + TypeScript desktop plus a Rust workspace. Default source builds keep the candidate hardware-write gates off.

```bash
git clone https://github.com/joaoalmeida25/predator-ubuntu-sense.git
cd predator-ubuntu-sense/apps/desktop
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for prerequisites, Rust checks and pull request rules, the [desktop guide](apps/desktop/README.md) for runtime behavior, and [CHANGELOG.md](CHANGELOG.md) for what's in v1.0.0.

## AI assistance

I used AI coding agents throughout development, including implementation, testing, review and documentation. I'm responsible for the architecture, validation and releases.

## License and acknowledgements

Source code is under the [MIT license](LICENSE). This project is independent of Linuwu Sense, which is maintained separately under GPL-3.0; this repository does not distribute its kernel module. I also used AI to create the visual assets, including the app icon. No official Acer or Predator artwork is included. Third-party components keep their own licenses. Acer and Predator are trademarks of their owners.

This is a community project, **not affiliated with or endorsed by Acer**. Hardware control is model-specific; use it at your own risk.
