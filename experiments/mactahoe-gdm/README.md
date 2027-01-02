# MacTahoe GDM port for GNOME Shell 51

This is a **GDM greeter theme** experiment, separate from the NotchFolk/WACK
user-session lockscreen. The first revision only changed radii and a gradient;
it did not reproduce MacTahoe's theme. This revision ports the relevant
MacTahoe GDM colors, 25em prompt, 128px avatar, translucent pill controls,
compact identity/header and transparent panel to the native 51 actor tree.
The greeter hides the clock, power indicator and accessibility button at rest.
Hover or keyboard focus reveals each native control.

Reference: [upstream GDM preview](https://github.com/vinceliuice/MacTahoe-gtk-theme/blob/main/gdm-theme.png).
The reference shows the **password prompt after selecting an account**; an
unselected account picker is not the same screen. We keep native account
selection, username, back, submit/spinner, authentication alternatives,
accessibility, messages and power controls. We do not hide or replace authentication.

## Build on the VM (no root)

Requirements: Python 3, `gresource`, `glib-compile-resources`. ImageMagick
(`magick` or `convert`) is additionally required for darker/blur modes.

Run from a NotchFolk checkout. With no appearance options, the builder uses
Dark / Normal and the bundled Misty Coast wallpaper, which is also the
fresh-install NotchFolk desktop wallpaper.

```sh
python3 build.py \
  --source /usr/share/gnome-shell/gnome-shell-theme.gresource \
  --output ./mactahoe-gdm.gresource
```

Use the clean resource actually loaded by the target GDM distro. Restore the
stock resource from the previous experiment before building. Never use an
already patched resource or distribute a binary built for another distro.
Use `--variant dark|light` to change the translucent controls and
`--background-mode normal|darker|blur` to change the wallpaper treatment.
Darker uses the upstream installer's 45% darkening. Blur also scales to 1280px
wide and applies a 50-radius blur. Use `--wallpaper /path/to/image.jpg` for a
custom PNG/JPEG, or `--mactahoe-source /path/to/MacTahoe-gtk-theme` for the
upstream day/night wallpaper that matches the selected variant. The upstream
reference was checked at `1e45e19f510edb8cde18fa84d6cd5319f60b086b`.
The wallpaper is embedded at build time. All original resource entries are
retained, and high-contrast CSS remains byte-identical to stock.

## Opt in on GNOME Shell 51

In a disposable Fedora-style GNOME 51 VM with a systemd-managed GDM greeter,
run `./install.sh --with-gdm` from the checkout or release archive. After
Notchfolk is installed, the GDM step uses sudo to add the overlay. To install
only the GDM component from an existing checkout:

```sh
sudo python3 -B experiments/mactahoe-gdm/install.py install
```

The greeter applies the overlay on its next start. It adds a large date and
clock and moves the account picker and PIN/password form lower on the screen.
Small screens, login banners, and web login use the native layout. High
contrast uses the native layout and stylesheet. Authentication remains with
GNOME. The optional installation leaves the package's files intact and uses
an instance-specific systemd drop-in. If the stock theme, Shell library, or
Shell unit changes after a package update, the greeter uses its stock resources.
Remove and reinstall the overlay to build against an updated supported release.

For rollback, run from a TTY such as Ctrl+Alt+F3:

```sh
sudo rm -f /etc/systemd/user/org.gnome.Shell@gdm.service.d/50-notchfolk.conf
sudo reboot
```

After rollback, you can also run
`sudo python3 -B experiments/mactahoe-gdm/install.py remove` from the checkout
to clear the stored overlay. The same command removes the drop-in during a
normal uninstall of the GDM option.

The layout is exercised in a headless GNOME 51 greeter. Full GDM login and
recovery still need testing on a VM with an actual seat. On that VM, test
password login, cancel and account switching, enrolled fingerprint login,
keyboard navigation, high contrast, and login again after rollback.

## Credits
MacTahoe GTK/GDM theme: vinceliuice and WhiteSur Developers (MIT, see
UPSTREAM-LICENSE.txt). Relevant source:
`other/gdm/gnome-shell-sass/widgets/_login-lock.scss`,
`other/gdm/theme/gnome-shell-dark.css`,
`src/sass/gnome-shell/common/_login-dialog.scss`, and
`libs/lib-install.sh` (wallpaper transforms).
GNOME 51.2 native stylesheet and GDM actor tree are retained as the base.
