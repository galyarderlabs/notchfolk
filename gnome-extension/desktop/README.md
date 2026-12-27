# Notchfolk desktop modules

[Notchfolk Dock](dock/) is based on [GlideDock v3](https://github.com/bquangthien25-hub/GlideDock) at commit `609ef45`, with the local symmetric backdrop patch. See the [Dock license](dock/LICENSE).

[Notchfolk Control Center](control-center/) is based on [macOS Control Center v10](https://github.com/keyunge/macos-cc), with the local dock glass, panel clock and transfer-file fixes. The [package license](control-center/LICENSE) and [Liquid Glass MIT license](control-center/lg/LICENSE) cover the bundled source and renderer. Source files retain their SPDX identifiers.

The original extension UUIDs identify sources for settings import. The existing schema IDs, settings paths and theme selectors preserve compatibility with installed profiles.

Fresh installations use GNOME theme icons for Control Center. The original SF Symbols and other third-party image files are kept with local imports. Local profiles also retain the user's themes, wallpaper settings and icon choices. The bundled schemas use the reference dock dimensions, glass values and panel clock format.
