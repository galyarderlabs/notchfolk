# notchfolk-site

The landing page for [Notchfolk](https://github.com/galyarderlabs/notchfolk), a dynamic island for GNOME.

Adapted from [isle-site](https://github.com/zickrian/isle-site) by zickrian (GPL-3.0-or-later): the night-sea
design and the browser island demo, rebranded for Notchfolk with its own release facts, features and links.
Windows support removed; Notchfolk is Linux with GNOME Shell 46–51 only.

Its demo is the island itself, rebuilt for the browser from the extension's own code. Everything on it runs
locally with made-up data.

## Develop

```sh
npm install
npm run dev          # http://localhost:3000
BASE_PATH=/notchfolk npm run build   # static export in out/, for GitHub Pages
```

Release facts are pinned in `lib/release.json` (Notchfolk 1.9.0, 22 Dec 2026); the changelog page renders
the repository's `CHANGELOG.md`, copied to `lib/changelog.md`.
