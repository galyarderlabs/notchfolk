# MacTahoe GDM port for GNOME Shell 51

This is a **GDM greeter theme** experiment, separate from the NotchFolk/WACK
user-session lockscreen. The first revision only changed radii and a gradient;
it did not reproduce MacTahoe's theme. This revision ports the relevant
MacTahoe GDM colors, 25em prompt, 128px avatar, translucent pill controls,
compact identity/header and transparent panel to the native 51 actor tree.

Reference: [upstream GDM preview](https://github.com/vinceliuice/MacTahoe-gtk-theme/blob/main/gdm-theme.png).
The reference shows the **password prompt after selecting an account**; an
unselected account picker is not the same screen. We keep native account
selection, username, back, submit/spinner, authentication alternatives,
accessibility, messages and power controls. We do not hide or replace authentication.

## Build on the VM (no root)

Requirements: Python 3, `gresource`, `glib-compile-resources`. ImageMagick
(`magick` or `convert`) is additionally required for darker/blur modes.

Use a local checkout of the upstream theme for its actual wallpaper (no
wallpaper is redistributed by this PR). The upstream revision inspected was
`1e45e19f510edb8cde18fa84d6cd5319f60b086b`.

```sh
git clone https://github.com/vinceliuice/MacTahoe-gtk-theme.git /tmp/MacTahoe-gtk-theme
git -C /tmp/MacTahoe-gtk-theme checkout 1e45e19f510edb8cde18fa84d6cd5319f60b086b
python3 build.py \
  --source /usr/share/gnome-shell/gnome-shell-theme.gresource \
  --mactahoe-source /tmp/MacTahoe-gtk-theme \
  --variant dark --background-mode normal \
  --output ./mactahoe-gdm.gresource
```

Use the clean resource actually loaded by the target GDM distro. Restore the
stock resource from the previous experiment before building. Never use an
already patched resource or distribute a binary built for another distro.
The builder requires a wallpaper instead of silently substituting a gradient.

Reference variants: `--variant dark|light` selects MacTahoe night/day and
corresponding translucent controls; `--background-mode normal|darker|blur`
selects the three treatments shown in the reference. Darker and blur use the
upstream installer's 45% darkening and 1280px/50-radius blur recipe. Or supply
your own PNG/JPEG with `--wallpaper /path/to/image.jpg` instead of the checkout.
The wallpaper is embedded at build time and all original resource entries
are retained. High-contrast CSS remains byte-identical to stock.

## Visual/runtime QA is mandatory

**Do not merge or install on a real machine until visually verified.**
Run on a disposable snapshot-capable GNOME 51.2 VM with a real GDM session.

1. Capture a stock resource hash, backup the original, and ensure TTY access.
   Save screenshots of stock picker and password prompt.
2. Install only the output resource in the VM; restart GDM from a separate
   TTY after saving your session. Select the test account to actually reach
   the password prompt. Capture screenshots of both states, including a real
   account avatar and password dots. Compare the second state to the matching
   MacTahoe reference variant, not the user picker to the password reference.
3. Check wallpaper fills the primary monitor, 128px centered round avatar,
   the compact translucent password pill and back button, transparent panel,
   no excessive spacing, no clipped input/submit/spinner. Check both variants
   and at least one background treatment with unblurred detail. Keep username,
   power, accessibility and alternative authentication controls usable.
4. Branding note: GNOME 51 loads the distro logo as a texture from the
   `org.gnome.login-screen logo` setting, not a CSS icon. This experiment does
   not change that setting. For a MacTahoe-style logo-free screenshot on the
   disposable VM only, set `logo=''` in the GDM-specific dconf database
   (e.g. a new separate file in `/etc/dconf/db/gdm.d/`, under
   `[org/gnome/login-screen]`, if that database is used by the distro's GDM
   profile), run `dconf update`, and restart the greeter. Record the existing
   configuration first and remove only the experimental override at rollback.
   Do not remove a managed/administrator branding configuration.
5. Test correct/wrong password, keyboard tab/enter/escape, cancel, manual
   username ("Not listed?"), multiple users, alternative authentication,
   accessibility/high contrast, small display and scale. Login, logout and
   login again. Check the existing NotchFolk/WACK lockscreen independently.
6. Restore the original resource and any experimental branding override;
   verify stock SHA256 and successful login after rollback.

No system writes, auth JS/PAM changes, installer or automatic GDM restart.
A parser pass does not prove visual fidelity or successful login.

## Credits
MacTahoe GTK/GDM theme: vinceliuice and WhiteSur Developers (MIT, see
UPSTREAM-LICENSE.txt). Relevant source:
`other/gdm/gnome-shell-sass/widgets/_login-lock.scss`,
`other/gdm/theme/gnome-shell-dark.css`,
`src/sass/gnome-shell/common/_login-dialog.scss`, and
`libs/lib-install.sh` (wallpaper transforms).
GNOME 51.2 native stylesheet and GDM actor tree are retained as the base.
