# Installation and compatibility

[Home](README.md) · [Português](README.pt-BR.md) · [Security](SECURITY.md)

> [!IMPORTANT]
> Use only a verified package published in GitHub Releases. The v1.0.0 Debian package was validated on the reference machine and in isolated Ubuntu 26.04 environments; compatibility with other hardware is not guaranteed. Do not treat development builds as public releases.

## Before installation

- Use a supported Linux machine. The reference configuration is listed in [the compatibility table](README.md#compatibility). GNOME Wayland and a local, active, unlocked logind session are required for the reviewed desktop authorization path.
- Have an administrator-supported, compatible Linux driver already installed. Consult [Linuwu Sense upstream](https://github.com/0x7375646F/Linuwu-Sense) for its own installation requirements, kernel compatibility and licensing. This application does not install the driver. Do not disable Secure Boot or unload a working driver just to try the application.
- Resolve competing hardware-control applications and driver services with your administrator first. Do not operate two utilities that change the same controls.
- Use matching desktop, CLI and helper binaries from the same build. Feature gates are compile-time, not a user preference.
- Keep a verified backup and a way to recover fan control independently. Close the app and finish or safely reconcile outstanding operations before changing installations.
- For a local installation, the administrator must verify and provision protected application state under `/var/lib/predator-ubuntu-sense`. Preserve that directory and any pending evidence during maintenance.

## Debian distribution

The Debian package contains:

| Path | Purpose |
| --- | --- |
| `/usr/bin/predator-ubuntu-sense-desktop` | Unprivileged graphical application |
| `/usr/bin/predatorctl` | CLI |
| `/usr/lib/predator-ubuntu-sense/predator-helper` | Privileged helper |
| `/usr/share/polkit-1/actions/com.predatorubuntu.sense.packaged.policy` | Administrator-authenticated policy |
| `/usr/share/applications/` and `/usr/share/icons/hicolor/` | Application launcher and nine icon sizes |

Dependencies include `pkexec`, `polkitd`, `libdbus-1-3`, `libwebkit2gtk-4.1-0`, the appropriate GTK 3 package and `util-linux` for `flock`. The supported base system must already provide `flock`, coreutils and findutils before unpacking.

### Verified-package workflow

The reviewed Debian package targets amd64. Download the package and `SHA256SUMS` from the [v1.0.0 release](https://github.com/joaoalmeida25/predator-ubuntu-sense/releases/tag/v1.0.0) into the same directory. From that directory:

~~~bash
sha256sum -c SHA256SUMS
dpkg-deb --info predator-ubuntu-sense_1.0.0_amd64.deb
dpkg-deb --contents predator-ubuntu-sense_1.0.0_amd64.deb
~~~

Only proceed if the checksum matches, the architecture is appropriate, the prerequisites above are satisfied, and offline maintenance conditions below are met. For a clean installation or a compatible packaged update, use:

~~~bash
sudo apt install ./predator-ubuntu-sense_1.0.0_amd64.deb
~~~

Verify the package status and installed file checksums:

~~~bash
dpkg-query -W predator-ubuntu-sense
dpkg -V predator-ubuntu-sense
~~~

If verification fails, stop and investigate rather than repeating installation. The package does not migrate a local installation automatically.

For removal, close the application and satisfy the same offline maintenance requirements. Remove the optional user shortcut first if configured.

~~~bash
sudo apt remove predator-ubuntu-sense
~~~

For rollback, keep the previous verified Debian archive and its checksum. After reconciling hardware state, reinstall that exact archive under the same offline conditions. Do not force an installation or bypass package-maintainer checks. Removal and purge intentionally retain protected state.

See [maintainer release validation](#maintainer-release-validation) for the package verification and release-test scope.

Do not use `scripts/install-local.sh` as a complete desktop installer: it builds and installs the CLI/helper pair only. Local policy installation and migration have separate checks. The `/usr/local/bin` development installation and the packaged `/usr/bin` installation must not coexist. Never activate the legacy passwordless-rule path.

### Offline package maintenance

Before installing, upgrading, reinstalling, removing, purging or reverting a package version, close the desktop app and finish or safely reconcile every CLI and helper operation. Prevent new launches and other changes to the installation or protected state until dpkg finishes. Run maintenance with a complete view of the machine's processes and on a local filesystem that supports directory locks and atomic rename.

Before the first unpack, the installer can create a missing `/var/lib/predator-ubuntu-sense` as root:root mode 0755 with a root:root mode 0700 `private` subdirectory. An existing installation requires valid state. Local binaries, the local policy and the legacy rule block installation, including dangling links. Moving from a local installation requires administrator-led offline maintenance. Consult the release instructions before handling existing files.

The scripts check process activity and briefly probe the helper lock at individual stages. These checks leave gaps between stages and cannot prevent launches during dpkg. Abort handlers leave state alone. Removal and purge preserve the directory, its inode, its contents and any evidence. If state is missing unexpectedly, inaccessible, held or busy, stop and have an administrator investigate. Reverting the package version is a separate offline operation with preserved, reconciled state. An uncertain hardware operation requires reconciliation before a package revert.

Maintainers: run lifecycle QA only as described in [maintainer release validation](#maintainer-release-validation), not on an installed machine.

### First launch

Start the app from the application menu as your normal user. See [First use](README.md#first-use).

## Optional PredatorSense key

The project includes a GNOME Wayland shortcut installer for the exact PHN16-73 model and an unambiguous `XF86Presentation` mapping. It refuses conflicting custom shortcuts and competing key-detection services. It does not install a daemon or access raw input devices.

Once the corresponding trusted package is installed and the mapping is verified, the source checkout's matching script can be used **as the logged-in user, not with sudo**:

```bash
python3 scripts/sense_shortcut.py status
python3 scripts/sense_shortcut.py install
python3 scripts/sense_shortcut.py remove
```

These are separate actions: use `install` only to opt in and `remove` only to opt out. The reviewed local installation uses `--local` consistently for all three actions. A configured shortcut is not proof of physical key delivery.

## Read-only diagnostics

With the matching CLI installed, these commands inspect the environment without changing hardware:

```bash
predatorctl status
predatorctl drivers status
predatorctl snapshot
predatorctl profile list
predatorctl fan get
predatorctl display status
predatorctl hotkey status
predatorctl recovery plan
```

The Settings page also provides capability reasons and diagnostics. Use the exact installed build, not an old executable from another installation. Do not run an initialization, probe, fan, lighting or calibration write just to diagnose an unavailable feature.

## Troubleshooting

| Symptom | Safe next step |
| --- | --- |
| Driver or control unavailable | Check model, kernel, loaded driver and capability reason. A missing capability must not be bypassed. |
| Authorization cancelled or ended | Use the explicit authorization action in a local active unlocked graphical session. Do not configure a passwordless rule. |
| CPU power unavailable | Authorize the desktop session and allow valid samples to arrive. Not every system exposes readable RAPL data. |
| Uncertain mutation or unknown hold | Stop all hardware requests; preserve diagnostics and ask an administrator to reconcile protected state and actual hardware state. |
| Missing or mismatched companion | Do not combine binaries from separate builds or paths; use the verified complete release. |

If removal or migration reports unknown files, active operations or protected state, stop. Never recursively delete protected directories or remove an unfamiliar policy. Use the verified package and preserve the state and backup; do not bypass a failed maintenance check.

## Maintainer release validation

- Default `scripts/build-deb.sh` leaves candidate hardware gates off. `scripts/build-deb.sh --release-candidate` selects the exact reviewed gates for all three companions and verifies their archive bytes. Packaging changes require matching builds, archive verification and a separate installation/recovery review.
- Run `python3 scripts/test_deb_lifecycle.py` as an unprivileged user. For actual dpkg QA use a disposable amd64 Ubuntu VM with independent filesystems and process namespace, no host mounts or hardware passthrough, and a snapshot. Verify fresh install, retry, reinstall, upgrade, downgrade, remove and purge; check state owners, modes, inodes and fixture contents at each step. Exercise local-install conflicts, pending evidence, held directory locks, an inert matching process and controlled dpkg failures including abort and failed upgrade. Keep the reference machine outside this environment.
- v1.0.0 passed archive/protected-state checks, 13 isolated lifecycle scenarios and three icon-package update/rollback scenarios, plus manual acceptance on the reference machine. Different-version update and downgrade used synthetic version metadata; icon update used actual packages. Calibration stop after session expiry still awaits physical validation. The v1.0.0 tag remains historical.
