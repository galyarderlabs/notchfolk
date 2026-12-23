<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- Copyright (C) 2026 Galyarder Labs -->

# Notchfolk website

This package contains the Next.js website and its local island demo. The locked stack is Next.js 16.5.3, React 19.3.1, TypeScript 5.9.3, Node `>=22.24.0 <23`, and npm 10.9.9. Do not update dependencies or the lockfile as part of demo work.

## Install and verify

Run these commands from `site/`:

```bash
npm ci --ignore-scripts
npm test
npm run lint
npm run typecheck
npm run build
npm audit
npm run dev -- --hostname 127.0.0.1 --port 8766
```

The explicit `--ignore-scripts` matches `site/.npmrc`; dependency lifecycle scripts are not part of the build. The development server is loopback-only. Stop it after the smoke check and confirm that its port has no remaining listener.

## Assets and demo behavior

The export scripts generate `public/_next/static/media` from `site/asset-manifest.mjs` and the canonical Notchfolk sources. Development prepares those assets before Next starts; the build cleans generated assets before `next build` and copies the manifest into `out` afterward. Do not hand-edit generated files or move them into another public directory.

Each island owns a memory-only fixture store. Reloading restores the published fixtures; the demo has no persistence, telemetry, provider requests, D-Bus, backend, or phone connection. GNOME-only actions are removed or visibly disabled with an explanation. The product behavior and control dispositions are recorded in `docs/product-spec.md` and `docs/island/demo/control-inventory.md`.

Running `npm run export` in the primary worktree is **forbidden** until landing parity is approved, because it overwrites the published `docs/index.html`. The island-runtime export check must run only in a detached disposable worktree, followed by a loopback-only static preview and cleanup.

## Verification limits

The automated checks use Node, VM, fake DOM, SSR, and HTTP smoke tests; they do not themselves constitute interactive browser or manual GNOME verification. Separate approved browser evidence and its limits are recorded in `docs/island/demo/control-inventory.md`. Browser tooling requires separate approval of its tool, version, and temporary installation location; it must not be added to this package. Full landing parity and external AUR publication remain separate work.
