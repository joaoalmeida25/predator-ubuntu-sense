# Changelog

## 1.0.0

First public release.

- Desktop control center with live hardware monitoring, supported performance profiles, automatic/max/manual fan modes, RGB lighting and battery settings.
- Presets with explicit application and per-step results, recovery diagnostics and optional PredatorSense key integration.
- Native Polkit authentication, short-lived sessions for routine controls, and separate confirmation and authorization for sensitive operations.
- English, Brazilian Portuguese and Spanish interface; original application icon in nine Linux resolutions.
- Verified amd64 Debian package with offline maintenance checks and preserved protected state on removal.

### Compatibility and validation

- Reference machine: Acer Predator Helios Neo 16 AI (PHN16-73), Ubuntu 26.04.1 LTS with GNOME Wayland. See [compatibility](README.md#compatibility).
- Normal source builds keep candidate hardware-write gates disabled. All installed companions must match the chosen gates.
- No live automatic fan curves, GPU MUX switching, lighting-button writes or automatic login/resume reapplication. Calibration stop after session expiry still needs dedicated physical validation.
- Debian installation, update, removal and rollback were tested in isolated Ubuntu 26.04; the package was manually accepted on the reference machine. Different-version update and downgrade used synthetic version metadata. The icon-package update and rollback used actual archives. See [release validation](CONTRIBUTING.md#maintainer-release-validation).
