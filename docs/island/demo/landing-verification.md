<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- Copyright (C) 2026 Galyarder Labs -->

# Landing verification

Date: 2026-12-25. Operator order: finish the rest through live; that
order replaced the plan's per-task human checkpoints and the separate
Task 9/10 approval gates.

## Observed evidence

- Site tests: 115/115 pass (`node --test tests/*.test.mjs`, Node
  v24.22.1; the old `--experimental-default-type=module` flag no longer
  exists on this Node and is not needed for `.mjs` tests).
- `npm run build`, `npm run lint`, `npm run typecheck`: pass.
- Manifest: 164 records, 37 removed (42, 69, 70, 91–122, 124, 164),
  127 implemented candidates.
- Browser (Playwright-core + chrome-headless-shell, local export served
  under `/notchfolk/`): mobile 390×844 and desktop 1440×900.
  `scrollWidth === innerWidth` at both widths (390, 1440). Four island
  contexts mounted. H1 present. Indonesian toggle switches copy and
  persists. Console errors: only GitHub API tunnel failures in the
  headless VM (star count and commit list fall back to static values);
  no page errors.
- Exported `index.html` contains no "Windows" and factual 1.9.0
  Linux/GNOME content.

## Limits

- No manual GNOME verification.
- Headless screenshots are evidence of layout, not operator visual
  approval; the operator is the sole visual grader.
- Live GitHub API rows could not be observed from the headless VM
  tunnel; fallback rows were observed instead.
