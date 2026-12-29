# Demo Screen Consistency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use forge-anything:subagent-driven-development (recommended) or forge-anything:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Demo, Look, Stage, and Assistant use one identical Screen frame on mobile and desktop without changing their Island behavior.

**Architecture:** Export `DEMO_SCREEN` from `site/components/Screen.tsx` and spread it at all four call sites. Look also reads `coast.jpg` for its glass blur, and Stage drops its unused per-slide wallpaper field. The existing ResizeObserver and Island props remain unchanged.

**Tech Stack:** Next.js 16.4.6, React 19.3.1, TypeScript, Node.js test runner

---

Run every command from `/home/galyarder/projects/notchfolk` unless a command says otherwise.

### Task 1: Write the failing regression test

**Files:**
- Create: `tests/site/demoScreen.test.js`
- Test: `tests/site/demoScreen.test.js`

- [ ] **Step 1: Create the test with the required preset and call-site assertions**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = path => readFileSync(resolve(root, path), 'utf8');

const SECTIONS = [
  'site/components/sections/Demo.tsx',
  'site/components/sections/Look.tsx',
  'site/components/sections/Stage.tsx',
  'site/components/sections/Assistant.tsx',
];

test('all demo sections use the main Demo screen preset', () => {
  const screen = read('site/components/Screen.tsx');
  assert.match(screen, /export const DEMO_SCREEN = \{[\s\S]*?wallpaper: 'coast',[\s\S]*?width: 1160,[\s\S]*?height: 580,[\s\S]*?narrowHeight: 860,[\s\S]*?framed: true,[\s\S]*?\} as const;/);

  for (const path of SECTIONS) {
    assert.match(read(path), /<Screen \{\.\.\.DEMO_SCREEN\}>/, `${path} must spread DEMO_SCREEN`);
  }

  assert.match(read('site/components/sections/Look.tsx'), /picture\.src = asset\('\/sea\/coast\.jpg'\);/);
  const stage = read('site/components/sections/Stage.tsx');
  assert.doesNotMatch(stage, /slide\.wallpaper/);
  assert.doesNotMatch(stage, /wallpaper: '/);
});
```

- [ ] **Step 2: Run the test and confirm it fails for the missing preset and call sites**

Run:

```bash
NODE_NO_WARNINGS=1 /usr/bin/node --test tests/site/demoScreen.test.js
```

Expected: FAIL. `Screen.tsx` does not export `DEMO_SCREEN`, and the four sections do not spread it.

### Task 2: Add the preset and migrate all four sections

**Files:**
- Modify: `site/components/Screen.tsx`
- Modify: `site/components/sections/Demo.tsx`
- Modify: `site/components/sections/Look.tsx`
- Modify: `site/components/sections/Stage.tsx`
- Modify: `site/components/sections/Assistant.tsx`
- Test: `tests/site/demoScreen.test.js`

- [ ] **Step 1: Export the exact main-Demo preset after `NARROW_BELOW` in `Screen.tsx`**

```ts
const NARROW_BELOW = 640;

export const DEMO_SCREEN = {
  wallpaper: 'coast',
  width: 1160,
  height: 580,
  narrowHeight: 860,
  framed: true,
} as const;
```

- [ ] **Step 2: Use the preset in `Demo.tsx`**

Change the import:

```ts
import {Screen, DEMO_SCREEN} from '../Screen';
```

Replace the current Screen element with:

```tsx
<Reveal><Screen {...DEMO_SCREEN}><Island areaHeight={580} /></Screen></Reveal>
```

- [ ] **Step 3: Use the preset and matching blur image in `Look.tsx`**

Change the import:

```ts
import {Screen, DEMO_SCREEN} from '../Screen';
```

Replace the image assignment:

```ts
picture.src = asset('/sea/coast.jpg');
```

Replace the current Screen element with:

```tsx
<Screen {...DEMO_SCREEN}><Island areaHeight={AREA.height} zoom={zoom} glass={glass} /></Screen>
```

Keep `DESK`, `AREA`, `blurBehind`, `zoom`, and `glass` unchanged.

- [ ] **Step 4: Use the preset and remove Stage's unused wallpaper data**

Change the import:

```ts
import {Screen, DEMO_SCREEN} from '../Screen';
```

Change the Slide type to:

```ts
type Slide = {key: string; label: string; icon: string; title: string; body: string; ms: number; run: Run};
```

Delete these exact properties from the six slide objects:

```ts
wallpaper: 'dawn',
wallpaper: 'deep',
wallpaper: 'night',
wallpaper: 'night',
wallpaper: 'dawn',
wallpaper: 'deep',
```

Replace the current Screen element with:

```tsx
<Screen {...DEMO_SCREEN}><Island areaHeight={580} zoom={1.15} /></Screen>
```

Keep every `run` function, duration, tab, and director behavior unchanged.

- [ ] **Step 5: Use the preset in `Assistant.tsx` without changing its Island**

Change the import:

```ts
import {Screen, DEMO_SCREEN} from '../Screen';
```

Replace the current Screen element with:

```tsx
<Screen {...DEMO_SCREEN}><Island areaHeight={420} /></Screen>
```

- [ ] **Step 6: Run the regression test and confirm it passes**

Run:

```bash
NODE_NO_WARNINGS=1 /usr/bin/node --test tests/site/demoScreen.test.js
```

Expected: PASS, 1 test, 0 failures.

- [ ] **Step 7: Commit the preset, section migrations, and regression test**

```bash
git add site/components/Screen.tsx site/components/sections/Demo.tsx site/components/sections/Look.tsx site/components/sections/Stage.tsx site/components/sections/Assistant.tsx tests/site/demoScreen.test.js
git commit -m "$(cat <<'EOF'
Share the main demo screen preset

Use one coast-framed 1160x580 preset with narrowHeight 860 for Demo, Look,
Stage, and Assistant. Keep section-specific Island behavior unchanged and
add a regression test for the shared frame.

Generated by Mistral Vibe.
Co-Authored-By: Mistral Vibe <vibe@mistral.ai>
EOF
)"
```

### Task 3: Run the site test in CI and verify the result

**Files:**
- Modify: `.github/workflows/ci.yml`
- Test: `tests/site/demoScreen.test.js`

- [ ] **Step 1: Add the site test glob to the existing extension test command**

Replace:

```yaml
run: node --experimental-default-type=module --test tests/extension/*.test.js
```

With:

```yaml
run: node --experimental-default-type=module --test tests/extension/*.test.js tests/site/*.test.js
```

- [ ] **Step 2: Run the complete Node suite**

```bash
NODE_NO_WARNINGS=1 /usr/bin/node --test tests/extension/*.test.js tests/site/*.test.js
```

Expected: PASS, 838 tests, 0 failures.

- [ ] **Step 3: Run TypeScript validation**

```bash
npm --prefix site run lint
```

Expected: exit code 0 and no TypeScript errors.

- [ ] **Step 4: Build the static site**

```bash
npm --prefix site run build
```

Expected: exit code 0 and `site/out/index.html` exists.

- [ ] **Step 5: Check the final diff**

```bash
git diff --check
git status --short
```

Expected: no whitespace errors and only the files in Tasks 2 and 3 plus the design/plan documents are modified.

- [ ] **Step 6: Commit the CI wiring**

```bash
git add .github/workflows/ci.yml
git commit -m "$(cat <<'EOF'
Run demo screen regression test in CI

Include tests/site in the existing Node test command so the shared demo
screen preset stays consistent across all four sections.

Generated by Mistral Vibe.
Co-Authored-By: Mistral Vibe <vibe@mistral.ai>
EOF
)"
```

## Self-review

- Spec coverage: the preset values, four call sites, Look blur image, Stage cleanup, regression test, TypeScript validation, static build, and manual visual-check limitation each have a task.
- Placeholder scan: every code step contains exact code or exact edits; no deferred work remains.
- Type consistency: `DEMO_SCREEN.wallpaper` is the existing `Wallpaper` member `coast`; `width`, `height`, `narrowHeight`, and `framed` match the current `Screen` props. Stage no longer references `slide.wallpaper` after Task 2.
- Test isolation: the regression test reads source files only. It does not open a browser, write dconf, or touch a user profile.
- Visual verification remains explicitly unchecked until someone inspects mobile and desktop rendering.
