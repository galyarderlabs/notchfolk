# Notchfolk desktop modules

[Notchfolk Dock](dock/) is based on [GlideDock v3](https://github.com/bquangthien25-hub/GlideDock) at commit `609ef45`, with the local symmetric backdrop patch. See the [Dock license](dock/LICENSE).

[Notchfolk Control Center](control-center/) is based on [macOS Control Center v10](https://github.com/keyunge/macos-cc), with the local dock glass, panel clock and transfer-file fixes. The [package license](control-center/LICENSE) and [Liquid Glass MIT license](control-center/lg/LICENSE) cover the bundled source and renderer. Source files retain their SPDX identifiers.

The original extension UUIDs identify sources for settings import. The existing schema IDs, settings paths and theme selectors preserve compatibility with installed profiles.

Fresh installations use the bundled `appearance/` directory: MacTahoe GTK and Shell themes, icon and cursor themes, Inter, and JetBrains Mono, with license notices and checksums. `apply.sh` links the assets for user installs; system packages install non-locking dconf defaults and use `notchfolk-appearance.desktop` only to enable Notchfolk for each user. Settings → Control Center → Appearance changes or disables each choice. SF Pro, SF Mono, and SF Symbols are not bundled; original third-party image files remain only in local imports. Local profiles also retain the user's themes, wallpaper settings and icon choices. The bundled schemas use the reference dock dimensions, glass values and panel clock format.
