# Experimental MacTahoe GDM overlay (GNOME Shell 51)

**Draft / VM validation only.** This is separate from the user-session
lock-screen extension. No installer, package manifest, authentication code,
PAM configuration, dconf, or automatic GDM restart is changed.

The upstream MacTahoe GDM installer uses its older full Shell resource.
GNOME 51 changed the authentication prompt layout, including the input well
and submit/spinner button well. Replacing the full resource can discard
those native styles. This experiment appends only an opt-in visual overlay
to an existing stock GNOME 51-compatible resource and preserves every
original resource entry, including the high-contrast theme.

## Build without privileges

Requirements: Python 3, `gresource`, `glib-compile-resources`.
Use the **clean stock resource actually selected by GDM** on the test
distribution. Fedora 45 uses the following path; verify distro alternatives
before building elsewhere.

```sh
cd experiments/mactahoe-gdm
python3 build.py --source /usr/share/gnome-shell/gnome-shell-theme.gresource \
    --output ./mactahoe-gdm.gresource
```

Optional: append `--wallpaper /path/to/your-image.png` (PNG or JPEG).
Without an image the main-monitor greeter uses a dark blue gradient.
No Apple wallpaper or proprietary font is included. The builder rejects an
already-patched source, a pre-existing output, and resources missing the
native GNOME 51 authentication selectors. It validates all rebuilt resource
entries byte-for-byte and does not install anything.

## Required Codex VM QA before marking ready

- [ ] Start a disposable, snapshot-capable GNOME 51.2 VM with a **real GDM
  greeter** (not just a nested Shell / lock screen). Verify the active
  theme resource and record its SHA-256. Have console/TTY recovery.
- [ ] Build from that resource, record the output hash, compare resource
  contents, and load all CSS variants with `St.Theme.load_stylesheet()`.
- [ ] With a VM-only backup and rollback plan, apply the generated resource
  to the active GDM theme; boot the greeter. Capture real stock and patched
  screenshots, including the password prompt and wallpaper.
- [ ] Verify user selection, tab/keyboard input, correct and incorrect
  password, submit/spinner, cancel, alternate supported auth methods,
  accessibility/high contrast, small screens and scaling.
- [ ] Verify login and logout, the existing user-session NotchFolk/WACK
  lock screen, and then restore the stock resource and verify login again.
- [ ] Record failures, screenshot paths, Shell/GDM versions and logs in this
  PR. Do not integrate into installer/package or ship until runtime QA passes.

Build + CSS parser checks against the Fedora 45 GNOME Shell 51.2 resource
already passed (see VERIFICATION.txt). Real greeter rendering/login/rollback
remain untested because the Dot environment denies AF_UNIX sockets.

## Attribution

Visual reference: [MacTahoe GTK theme](https://github.com/vinceliuice/MacTahoe-gtk-theme),
MIT (UPSTREAM-LICENSE.txt). Base styles/assets remain the distro's native
[GNOME Shell 51.2 theme](https://github.com/GNOME/gnome-shell/tree/51.2/data/theme);
no compiled resource is committed. The overlay/builder are new
experimental files for NotchFolk, not an official upstream MacTahoe patch.
