#!/usr/bin/env python3
"""Build a GDM theme resource from the *installed stock* GNOME 51 resource.
Never installs, overwrites a resource, or changes GDM configuration.
"""
import argparse
import os
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET

PREFIX = "/org/gnome/shell/theme/"
MARKER = b"MAC TAHOE GDM OVERLAY 51"
REQUIRED = (b".login-dialog-prompt-entry-area", b".login-dialog-input-well",
            b".login-dialog-default-button-well", b".login-dialog-button.next-button")

def run(*args):
    return subprocess.check_output(args)

def paths(resource):
    entries = run("gresource", "list", str(resource)).decode().splitlines()
    if not entries or len(entries) != len(set(entries)):
        raise ValueError("invalid or duplicate resource entries")
    for entry in entries:
        p = PurePosixPath(entry)
        if not entry.startswith("/") or any(x in (".", "..") for x in entry.split("/")) or p.as_posix() != entry:
            raise ValueError(f"unsafe resource entry: {entry}")
    return entries

def extract(resource, entry):
    return run("gresource", "extract", str(resource), entry)

def build(source, output, wallpaper=None):
    source = source.resolve(strict=True)
    output = output.absolute()
    if output.exists() or output.is_symlink() or source == output.resolve():
        raise ValueError("output must be a new file, never the input resource")
    entries = paths(source)
    # GNOME stock and Ubuntu/Yaru-style resources can expose different paths.
    candidates = [p for p in entries if p.startswith(PREFIX)
                  and p.lower().endswith(".css")
                  and "high-contrast" not in p.lower()
                  and ("gnome-shell" in PurePosixPath(p).name or PurePosixPath(p).name in {"gdm.css", "gdm3.css"})]
    original = {p: extract(source, p) for p in entries}
    selected = [p for p in candidates if all(s in original[p] for s in REQUIRED)]
    if not selected:
        raise ValueError("No GNOME 51-compatible native auth stylesheet detected; use the matching STOCK resource.")
    if any(MARKER in data for data in original.values()):
        raise ValueError("input already has this overlay; use a clean stock resource")
    overlay = b"\n/* " + MARKER + b" */\n" + Path(__file__).with_name("overlay.css").read_bytes()
    extra = {}
    if wallpaper:
        img = wallpaper.read_bytes()
        if not img or len(img) > 24 * 1024 * 1024:
            raise ValueError("wallpaper must be 1 byte to 24 MiB")
        if img.startswith(b"\x89PNG\r\n\x1a\n"):
            ext = "png"
        elif img.startswith(b"\xff\xd8\xff"):
            ext = "jpg"
        else:
            raise ValueError("wallpaper must be PNG or JPEG")
        key = PREFIX + "mactahoe-gdm-wallpaper." + ext
        if key in original:
            raise ValueError("wallpaper resource already exists")
        extra[key] = img
        overlay += (f'\n.login-dialog {{ background-image: url("resource://{key}"); background-size: cover; }}\n').encode()
    with tempfile.TemporaryDirectory(prefix="mactahoe-gdm-", dir=output.parent) as temp:
        tmp = Path(temp)
        manifest = ET.Element("gresources")
        group = ET.SubElement(manifest, "gresource", prefix="/")
        expected = dict(original)
        for p in selected:
            expected[p] += overlay
        expected.update(extra)
        for index, (key, data) in enumerate(expected.items()):
            name = f"resource-{index}"
            (tmp / name).write_bytes(data)
            ET.SubElement(group, "file", alias=key.lstrip("/")).text = name
        xml = tmp/"resource.xml"
        ET.ElementTree(manifest).write(xml, encoding="utf-8", xml_declaration=True)
        built = tmp/"patched.gresource"
        run("glib-compile-resources", "--sourcedir", str(tmp), "--target", str(built), str(xml))
        if set(paths(built)) != set(expected):
            raise ValueError("resource set mismatch")
        for key, data in expected.items():
            if extract(built, key) != data:
                raise ValueError(f"roundtrip mismatch: {key}")
        with output.open("xb") as dst, built.open("rb") as src:
            shutil.copyfileobj(src, dst)
        print(f"Patched {len(selected)} stylesheet(s); verified all {len(expected)} resources byte-for-byte.")
        for p in selected:
            print(f"  {p}")
        print(f"Output: {output}")
        print("No system file changed.")

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source", required=True, type=Path, help="unmodified native GNOME 51 theme .gresource")
    p.add_argument("--output", required=True, type=Path, help="new output file, never system file")
    p.add_argument("--wallpaper", type=Path, help="optional own PNG/JPEG")
    a = p.parse_args()
    try:
        build(a.source, a.output, a.wallpaper)
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        p.exit(1, f"ERROR: {exc}\n")

if __name__ == "__main__":
    main()
