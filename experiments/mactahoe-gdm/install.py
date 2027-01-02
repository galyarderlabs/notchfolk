#!/usr/bin/env python3
"""Opt in to the Notchfolk overlay for the systemd GNOME Shell greeter."""
import argparse
import fcntl
import hashlib
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

import build

STATE = Path("/etc/notchfolk-gdm")
DROP_IN = Path("/etc/systemd/user/org.gnome.Shell@gdm.service.d/50-notchfolk.conf")
THEME = Path("/usr/share/gnome-shell/gnome-shell-theme.gresource")
UNIT = Path("/usr/lib/systemd/user/org.gnome.Shell@.service")
DROPDATA = """[Service]
RuntimeDirectory=notchfolk-gdm
ExecStartPre=-/etc/notchfolk-gdm/prepare
Environment=G_RESOURCE_OVERLAYS=/org/gnome/shell=%t/notchfolk-gdm/overlay
"""
PREPARE = """#!/bin/sh
set -eu
runtime=${XDG_RUNTIME_DIR:?}/notchfolk-gdm
rm -f "$runtime/overlay"
if sha256sum --check --status /etc/notchfolk-gdm/stock.sha256; then
    ln -s /etc/notchfolk-gdm/overlay "$runtime/overlay"
fi
"""


def add_layout(original):
    method = "    vfunc_allocate(dialogBox) {"
    allocation = "        // Finally hand out the allocations\n"
    for anchor in (method, allocation):
        if original.count(anchor) != 1:
            raise ValueError("Unsupported GNOME 51 login dialog layout")
    layout = Path(__file__).with_name("layout.js.inc").read_text()
    original = original.replace(method, layout + "\n" + method)
    return original.replace(allocation, """        try {
            this._layoutNotchfolk(dialogBox, userSelectionAllocation, authPromptAllocation,
                bannerAllocation, logoHeight);
        } catch (error) {
            this._notchfolkClock?.hide();
            logError(error, 'Notchfolk greeter layout');
        }

""" + allocation)


def prepare_bundle(directory, theme, shell, wallpaper):
    stock = {path: hashlib.sha256(path.read_bytes()).hexdigest() for path in (theme, shell, UNIT)}
    with tempfile.TemporaryDirectory() as temp:
        resource = Path(temp) / "theme.gresource"
        build.build(theme, resource, wallpaper)
        for entry in build.paths(resource):
            if not entry.startswith(build.PREFIX):
                continue
            data = build.extract(resource, entry)
            if build.MARKER not in data and not entry.startswith(build.PREFIX + "mactahoe-gdm-wallpaper."):
                continue
            dest = directory / "overlay/theme" / Path(entry).name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)

    entry = "/org/gnome/shell/gdm/loginDialog.js"
    dest = directory / "overlay/gdm/loginDialog.js"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(add_layout(build.extract(shell, entry).decode()))
    if any(hashlib.sha256(path.read_bytes()).hexdigest() != digest for path, digest in stock.items()):
        raise ValueError("GNOME files changed during the build; run the installer again")
    (directory / "stock.sha256").write_text("".join(
        f"{digest}  {path}\n" for path, digest in stock.items()
    ))
    launcher = directory / "prepare"
    launcher.write_text(PREPARE)
    launcher.chmod(0o755)


def install():
    version = build.run("gnome-shell", "--version").decode()
    if not re.fullmatch(r"GNOME Shell 51(?:\.\d+)*\s*", version):
        raise ValueError("This installer supports GNOME Shell 51 only")
    target = UNIT.parent / "gnome-session@gnome-login.target.d"
    if not any("Requires=org.gnome.Shell@gdm.service" in path.read_text()
               for path in target.glob("*.conf")):
        raise ValueError("The distro must use the org.gnome.Shell@gdm systemd greeter")
    if "ExecStart=/usr/bin/gnome-shell --mode=%i" not in UNIT.read_text().splitlines():
        raise ValueError("The installed GDM Shell unit uses an unsupported launcher")
    shells = list(Path("/usr/lib").glob("*/gnome-shell/libshell-51.so"))
    shells += list(Path("/usr/lib64/gnome-shell").glob("libshell-51.so"))
    shells += list(Path("/usr/lib/gnome-shell").glob("libshell-51.so"))
    if len(set(path.resolve() for path in shells)) != 1:
        raise ValueError("Could not identify the installed GNOME 51 Shell library")
    deploy(THEME, shells[0].resolve(), build.DEFAULT_WALLPAPER)


def deploy(theme, shell, wallpaper):
    if STATE.exists() or STATE.is_symlink() or DROP_IN.exists() or DROP_IN.is_symlink():
        raise ValueError("Remove the existing Notchfolk GDM overlay before installing")

    DROP_IN.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".notchfolk-gdm-", dir=STATE.parent) as temp:
        stage = Path(temp) / "bundle"
        stage.mkdir()
        prepare_bundle(stage, theme, shell, wallpaper)
        config = Path(temp) / "drop-in"
        config.write_text(DROPDATA)
        os.rename(stage, STATE)
        try:
            os.link(config, DROP_IN)
        except OSError:
            shutil.rmtree(STATE)
            raise
    print("Notchfolk GDM overlay is ready for the next greeter session.")


def remove():
    if DROP_IN.exists():
        if DROP_IN.is_symlink() or DROP_IN.read_text() != DROPDATA:
            raise ValueError("The greeter drop-in was modified; remove it manually")
        DROP_IN.unlink()
    if STATE.is_dir():
        if STATE.is_symlink() or not (STATE / "prepare").is_file() or (STATE / "prepare").read_text() != PREPARE:
            raise ValueError("The overlay directory does not match this installer")
        shutil.rmtree(STATE)
    print("The standard greeter will be used on its next start.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("install", "remove"))
    args = parser.parse_args()
    try:
        if os.geteuid() != 0:
            raise ValueError("Run this opt-in system command with sudo")
        os.umask(0o022)
        with Path("/run/notchfolk-gdm.lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            (install if args.action == "install" else remove)()
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
