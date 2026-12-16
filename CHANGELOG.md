# Changelog

All notable changes intended for the first public release are documented here.

## 1.0.0

First release version, with Debian lifecycle validation and manual acceptance on the reference machine.

### Added

- Modular Rust CLI, privileged helper and Tauri/React desktop control center.
- Six control pages with device telemetry, runtime capability reasons, presets and preferences.
- Administrator-authenticated desktop session with guarded routine operations, CPU package power readings and separate authorization for sensitive operations.
- One-time eligible foreground startup authorization, explicit reauthorization, cancellation/read-only behavior and session lifecycle protections.
- Supported firmware performance profiles, fan modes and bounded manual fan pair controls.
- Model-gated ENE keyboard color, zones, effects, target verification and HSV/HEX editing with separate brightness.
- Battery and device settings, guarded calibration actions, optional PredatorSense key integration and recovery diagnostics.
- English, Brazilian Portuguese and Spanish interface translations.
- Verified amd64 Debian distribution with protected-state provisioning, maintenance checks, and preserved recovery evidence on removal.
- Original AI-generated application icon in nine Linux resolutions, integrated into Tauri builds.

### Changed

- Refined the desktop visual design, typography, responsive layout, navigation and SVG percentage gauges.
- Improved storage aggregation, partial/unknown telemetry display and verified-model CPU/GPU fan labels.
- Improved preset feedback, control availability and diagnostics for authorization and hardware holds.
- Consolidated source documentation with English and Brazilian Portuguese entry points.

### Safety and limitations

- Normal source builds keep candidate hardware-write gates disabled. All installed companion binaries must match the chosen gates.
- No live automatic fan-curve control, GPU MUX switching, lighting-button writes, or automatic login/resume hardware reapplication is supported in the reviewed configuration.
- Hardware compatibility is model-specific. Dedicated physical validation of calibration stop after session expiry is still pending.
- Debian installation, update, removal and rollback were tested in isolated Ubuntu 26.04; the packaged application was manually accepted on the reference machine. Different-version update and downgrade used synthetic version metadata. The icon-package update and rollback used actual archives.
