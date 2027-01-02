#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later

"""Seed native GTK and Firefox theme files without replacing custom files."""

from configparser import ConfigParser, Error as ConfigError
import fcntl
import hashlib
import json
import os
from pathlib import Path
import sys
from tempfile import NamedTemporaryFile


HOME_DIR = Path.home()
PROFILE_ROOTS = (
    ".mozilla/firefox",
    ".config/mozilla/firefox",
    ".var/app/org.mozilla.firefox/.mozilla/firefox",
    "snap/firefox/common/.mozilla/firefox",
)


def fingerprint(contents):
    return hashlib.sha256(contents).hexdigest()


def exists(path):
    return path.exists() or path.is_symlink()


def write_state(path, entries):
    with NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as stream:
        temporary = Path(stream.name)
        json.dump(entries, stream)
    try:
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def seed(files, state, entries):
    if any(exists(path) for path in files):
        return
    created = {}
    try:
        for path, contents in files.items():
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open("xb") as stream:
                created[str(path)] = fingerprint(contents)
                stream.write(contents)
        write_state(state, entries | created)
        entries.update(created)
    except OSError:
        for filename in created:
            Path(filename).unlink(missing_ok=True)
        raise


def firefox_profiles():
    roots = [HOME_DIR / root for root in PROFILE_ROOTS]
    roots[1] = Path(os.environ.get("XDG_CONFIG_HOME", HOME_DIR / ".config")) / "mozilla/firefox"
    seen = set()
    for root in roots:
        ini = ConfigParser(interpolation=None)
        try:
            ini.read(root / "profiles.ini", encoding="utf-8")
        except (ConfigError, UnicodeError):
            continue
        for section in ini.sections():
            if not section.startswith("Profile"):
                continue
            value = ini.get(section, "Path", fallback="")
            if not value:
                continue
            profile = Path(value)
            if ini.get(section, "IsRelative", fallback="1") == "1":
                profile = root / profile
            if not profile.is_absolute():
                continue
            profile = profile.resolve()
            if profile in seen or not profile.is_relative_to(HOME_DIR.resolve()) or not profile.is_dir():
                continue
            seen.add(profile)
            yield profile


def install(appearance, state, entries, variant):
    config = Path(os.environ.get("XDG_CONFIG_HOME", HOME_DIR / ".config"))
    gtk = config / "gtk-4.0"
    stylesheet = appearance / "themes" / f"MacTahoe-{variant}" / "gtk-4.0/gtk.css"
    # GTK resolves URLs within an imported stylesheet relative to that stylesheet.
    if stylesheet.is_file() and not exists(gtk / "gtk-dark.css"):
        css = f'/* Notchfolk appearance */\n@import url("{stylesheet.as_uri()}");\n'
        seed({gtk / "gtk.css": css.encode()}, state, entries)

    source = appearance / "firefox"
    if not (source / "userChrome.css").is_file():
        return
    payload = None
    for profile in firefox_profiles():
        chrome = profile / "chrome"
        theme = chrome / "notchfolk-mactahoe"
        prefs = profile / "user.js"
        if any(exists(path) for path in (theme, prefs, chrome / "userChrome.css", chrome / "userContent.css")):
            continue
        if chrome.is_symlink():
            continue
        if payload is None:
            payload = {
                path.relative_to(source): path.read_bytes()
                for path in source.rglob("*") if path.is_file()
            }
        files = {theme / path: data for path, data in payload.items()}
        files[chrome / "userChrome.css"] = b'@import "notchfolk-mactahoe/userChrome.css";\n'
        files[chrome / "userContent.css"] = b'@import "notchfolk-mactahoe/userContent.css";\n'
        files[prefs] = b'user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);\n'
        seed(files, state, entries)


def uninstall(state, entries):
    for filename, digest in entries.items():
        path = Path(filename)
        if path.is_symlink() or not path.is_file():
            continue
        if fingerprint(path.read_bytes()) == digest:
            path.unlink()
            for parent in path.parents:
                if parent.name in ("chrome", "gtk-4.0"):
                    break
                if "notchfolk-mactahoe" not in parent.parts:
                    break
                try:
                    parent.rmdir()
                except OSError:
                    break
    state.unlink(missing_ok=True)


def main():
    mode, appearance_path, data_dir, variant = sys.argv[1:]
    if mode not in ("install", "remove") or variant not in ("Dark", "Light"):
        raise ValueError("invalid app-theme action")
    state = Path(data_dir) / "notchfolk/app-themes.json"
    if mode == "remove" and not state.is_file():
        return
    state.parent.mkdir(parents=True, exist_ok=True)
    with state.with_suffix(".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        entries = json.loads(state.read_text()) if state.is_file() else {}
        if mode == "remove":
            uninstall(state, entries)
        else:
            install(Path(appearance_path).resolve(), state, entries, variant)


if __name__ == "__main__":
    main()
