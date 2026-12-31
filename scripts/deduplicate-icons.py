#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Galyarder Labs

"""Share identical static assets within the staged icon themes."""

import hashlib
import os
import stat
import sys
from pathlib import Path


def deduplicate(root: Path) -> None:
    originals = {}
    for path in sorted(root.rglob("*")):
        if (path.suffix not in {".svg", ".png", ".xpm"}
                and path.parent.name != "cursors"
                and not (path.name == "metadata.json" and path.parent.parent.name == "cursors_scalable")):
            continue
        info = path.lstat()
        if not stat.S_ISREG(info.st_mode):
            continue
        key = (stat.S_IMODE(info.st_mode), hashlib.sha256(path.read_bytes()).digest())
        original = originals.setdefault(key, path)
        if path != original:
            path.unlink()
            os.link(original, path)


if __name__ == "__main__":
    deduplicate(Path(sys.argv[1]))
