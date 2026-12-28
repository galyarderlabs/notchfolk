#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 zickrian
# Copyright (C) 2026 Galyarder Labs
# Writes the Large size's type into gnome-extension/stylesheet.css: every font size of the open island's pages,
# 12% larger (to the half pixel), under `.notchfolk-page.notchfolk-large`, between the two "Large type" marks there.
# Run it after changing a page's font size: scripts/large-type.py (tests/extension/largeType.test.js checks it ran).
import pathlib
import re
import sys

SCALE = 1.12
CSS = pathlib.Path(__file__).resolve().parent.parent / 'gnome-extension' / 'stylesheet.css'
BEGIN = '/* Large type: begin (written by scripts/large-type.py, not by hand) */'
END = '/* Large type: end */'
LAST = '/* ── Glass theme '
REGIONS = [('/* ── Music ', LAST), ('/* Devices page:', '/* Desktop Widgets')]
SHARED = ['.notchfolk-entry', '.notchfolk-pill', '.notchfolk-pill-small', '.notchfolk-empty-title',
          '.notchfolk-empty-hint', '.notchfolk-segment']


def scaled(px):
    return f'{round(float(px) * SCALE * 2) / 2:g}'


def rules(text):
    """Each rule's selector and font size, comments left out."""
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    for selector, body in re.findall(r'([^{}]+)\{([^{}]*)\}', text):
        size = re.search(r'font-size:\s*([0-9.]+)px', body)
        if size:
            yield ' '.join(selector.split()), size.group(1)


def large(selector):
    """`selector` on a Large page: the page's class goes before its first part, after an id that leads it."""
    parts = []
    for one in selector.split(','):
        one = one.strip()
        lead = re.match(r'(#notchfolkIsland\S*)\s+(.*)', one)
        parts.append(f'{lead.group(1)} .notchfolk-page.notchfolk-large {lead.group(2)}' if lead
                     else f'.notchfolk-page.notchfolk-large {one}')
    return ', '.join(parts)


def without_block(css):
    if BEGIN not in css:
        return css
    end = css.index(END) + len(END)
    return css[:css.index(BEGIN)] + css[end:]


def block(css):
    css = without_block(css)
    pages = ''
    for first, last in REGIONS:
        start = css.index(first)
        end = css.index(last, start) if last else len(css)
        pages += css[start:end]
    shared = css[:css.index('/* ── Top bar ')]
    lines = [BEGIN]
    for selector, size in rules(shared):
        if any(part.strip().split(':')[0].split(' ')[-1] in SHARED for part in selector.split(',')):
            lines.append(f'{large(selector)} {{ font-size: {scaled(size)}px; }}')
    for selector, size in rules(pages):
        lines.append(f'{large(selector)} {{ font-size: {scaled(size)}px; }}')
    lines.append(END)
    return '\n'.join(lines)


def updated(css):
    base = without_block(css)
    at = base.index(LAST)
    prefix = base[:at].rstrip() + '\n\n'
    return prefix + block(base) + '\n\n' + base[at:]


def main():
    css = CSS.read_text()
    new = updated(css)
    if '--check' in sys.argv:
        sys.exit(0 if new == css else 'stylesheet.css: the Large type is out of date; run scripts/large-type.py')
    CSS.write_text(new)


if __name__ == '__main__':
    main()
