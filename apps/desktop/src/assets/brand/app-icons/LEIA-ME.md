# Application icons

Three original AI-generated design concepts are retained as PNG source assets. The selected application icon is controle-performance. Other variants are alternatives and are not bundled.

The Linux directory contains nine sizes (16 through 1024 px). The Tauri directory contains convenience exports. The canonical build icons are in apps/desktop/src-tauri/icons/; bundle.icon in tauri.conf.json defines which ones ship. The first PNG is the embedded default window icon (256 px).

To update the artwork, regenerate the canonical sizes from the selected master, review the Tauri configuration, rebuild the Debian package and verify the hicolor icon files and desktop launcher. Preserve the matching companion build and reviewed installer checks.

SHA256SUMS covers the assets and this guide. The artwork is original to the project and is not presented as an official Acer or Canonical identity.
