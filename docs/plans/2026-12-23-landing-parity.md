# Landing Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the complete Notchfolk landing page in the existing Next.js project while preserving its reviewed structure, language, canonical assets, responsive behavior, and source-backed local interactions.

**Architecture:** Compose static sections as React Server Components and place small client boundaries only around disclosures, clipboard actions, local selectors, and actual island demos. Each observed island gets one stable `createDemoContext` instance shared by its own frame and chips through ordinary props; static server content enters those boundaries as React nodes. Use the existing vanilla renderer, canonical asset manifest, Tailwind utilities, and Node tests, with live baseline and final browser evidence gated separately.

**Tech Stack:** Node.js 22.24.0, npm 10.9.9, Next.js 16.5.3, React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.5, PostCSS 8.5.35, ESLint 10.17.0, Node's built-in test runner, and the already downloaded Playwright 1.66.1/Chromium 161.0.8219.4 only after explicit approval.

---

## Status

Draft — awaiting operator review. No landing implementation, live-baseline capture, or production export has been performed under this plan.

Execution is inline in this session because subagent dispatch is unavailable. Execute one task at a time, stop after each task for operator review, and update draft PR #161 in place. Do not open a replacement PR.

## Review decisions and fixed boundaries

1. Deliver on `vibe/next-site-rebuild-289acc` in https://github.com/galyarderlabs/notchfolk/pull/161. Do not merge, tag, release, deploy, force-push, publish to AUR, or push upstream.
2. The visual target is the current Notchfolk site, with applicable `refs/isle/` captures used only as references. Do not ship Isle branding, HTML, CSS, captures, or runtime assets.
3. The later approved `docs/island/demo/control-inventory.md` supersedes the earlier generic shape-picker reference in the accepted design. Remove L042, L069–L070, L091–L122, L124, and L164: 37 removed records, leaving 127 candidate implemented landing IDs. Static shape imagery/copy may remain, but no shape/face picker or `shapes.js` approximation returns.
4. Correct current-release content to Notchfolk 1.9.0, published 2026-12-22, for 64-bit Intel/AMD Linux with GNOME Shell 46–51. Remove Windows tabs, downloads, platform claims, and Windows-only instructions.
5. `docs/og.jpg` is absent. Use canonical `docs/images/banner.png` for social metadata and declare its actual 2240×1120 dimensions; do not fabricate `og.jpg` or claim 1200×630 dimensions.
6. Do not relabel old performance measurements as a 1.9.0 benchmark. Craft may retain the Linux 11 MB/idle/frame measurements only with an explicit historical “Measured with Notchfolk 1.8.0 on Linux” label; remove the Windows 15 MB measurement. If that historical label is not visually acceptable at review, remove the numeric panel rather than invent new data.
7. Replace the hero's simulated “downloaded and installed / extension enabled” output with the real install command and a visible statement that the page does not install anything. Label assistant, alert, provider, and conversation content as local fixtures; never simulate provider execution, recording, installation, calls, clipboard/phone access, or GNOME changes.
8. Remove unsupported Calendar Join copy/control and Files drag/drop/phone claims. GNOME-only actions stay disabled with an explanation or are removed.
9. No semantic `changelog-release` work is included. Landing links may use factual 1.9.0 release metadata and the existing `/notchfolk/changelog/` route, but changelog parsing/rendering remains a separate pending module.
10. No new dependencies, no `site/package-lock.json` change, and no change to `site/.npmrc` (`ignore-scripts=true`). Do not hide the accepted ESLint 10 peer-range diagnostic with overrides.
11. Demo state remains memory-only per island. No `localStorage`, cookies, telemetry, provider requests, D-Bus, backend, phone connection, module singleton, window store, or global React context.
12. Do not run primary-worktree `npm run export` or overwrite primary `docs/index.html` during Tasks 1–9. Task 10 requires separate explicit production-export approval after parity evidence is accepted.
13. Preview servers bind only to `127.0.0.1`; stop the exact process and prove the port has no listener. Never expose a server publicly and never use `chromiumSandbox: false`.
14. Task 1 requires explicit approval to reuse `/tmp/notchfolk-playwright-1.66.1` for the new live-baseline capture. Task 9 requires a separate explicit approval for the final landing-parity browser pass. Island-runtime browser approval does not automatically cover either new pass.
15. `/workspace/github__galyarderlabs__notchfolk` contains unrelated staged Isle/devices work. Do not stash, reset, switch, clean, edit, or export from that worktree; every command in this plan targets `/workspace/github__galyarderlabs__notchfolk-pr161` or a named disposable worktree.

## Established evidence

- Active worktree: `/workspace/github__galyarderlabs__notchfolk-pr161`; HEAD and remote branch were clean and matched at `23b08d2526784d1e1936279a2e256a2f3a5740a5` when this plan was written.
- `site/app/page.tsx` is still minimal. `IslandDemo.tsx` currently creates two contexts, initially Music and Focus; this is not evidence of the full landing page's actual island count.
- Primary `docs/index.html` is a stale generated 1.8.0/Windows page. Its section order is header, hero/demo, Look (`#new`), Why (`#why`), Features, Assistant, Pages, Craft, Install, FAQ, closing CTA (`Look up.`), and footer.
- The existing 164-record inventory, not a new count derived from generated HTML, is authoritative. Thirteen `class="nfk-i"` markers in generated HTML are not a valid count of independent mounted contexts.
- Release `v1.9.0` is `Notchfolk 1.9.0`, published `2026-12-22T23:09:32Z`: https://github.com/galyarderlabs/notchfolk/releases/tag/v1.9.0
- Actual package assets:
  - `https://github.com/galyarderlabs/notchfolk/releases/download/v1.9.0/notchfolk_1.9.0_amd64.deb`
  - `https://github.com/galyarderlabs/notchfolk/releases/download/v1.9.0/notchfolk-1.9.0-1.x86_64.rpm`
  - `https://github.com/galyarderlabs/notchfolk/releases/download/v1.9.0/notchfolk-1.9.0-x86_64-linux.tar.gz`
- `docs/install.md` is authoritative for GNOME Shell 46–51, x86_64, the one-line install, logout/login, packages, and the fact that `packaging/aur` is prepared but not published to AUR.
- Canonical media includes `docs/images/banner.png` and `footer.png` at 2240×1120, `wall.jpg` at 1600×546, `notch.png` at 377×62, `docs/shots/desktop-*.webp` at 1600×900, `page-*.webp` at 780×270, `pill-*.webp` at 360×84, and the existing covers. Task 1 records which of these the live page actually uses; do not add unused files indiscriminately.

## File structure

| Path | Responsibility |
|---|---|
| `site/app/page.tsx` | Server composition of landing sections and SoftwareApplication JSON-LD |
| `site/app/layout.tsx` | Factual metadata, canonical URL, social image, font, and canonical island stylesheet |
| `site/app/globals.css` | Tailwind/island/landing style entry and global focus/reduced-motion foundations |
| `site/components/landing/SiteHeader.tsx` | Server header and real navigation links |
| `site/components/landing/HeroSection.tsx` | Server hero copy and static content |
| `site/components/landing/HeroDemo.tsx` | Client owner for the hero island context and its chips |
| `site/components/landing/LookSection.tsx` | Server Look/`#new` content |
| `site/components/landing/WhySection.tsx` | Server Why/`#why` comparison content and local comparison boundary |
| `site/components/landing/FeaturesSection.tsx` | Server Features content |
| `site/components/landing/LookFeaturesDemo.tsx` | Client owner for observed Look/Features island contexts and selectors |
| `site/components/landing/AssistantSection.tsx` | Server Assistant steps with explicitly labelled static fixtures |
| `site/components/landing/PagesSection.tsx` | Server Pages content and reviewed static dispositions |
| `site/components/landing/PagesDemo.tsx` | Client boundary only for observed Pages island/selector behavior |
| `site/components/landing/CraftSection.tsx` | Server Craft/privacy/open-source content with factual measurement labels |
| `site/components/landing/InstallSection.tsx` | Server Install content and actual release links |
| `site/components/landing/InstallActions.tsx` | Client download disclosure and gesture-only clipboard action |
| `site/components/landing/FaqSection.tsx` | Server FAQ questions and factual answers |
| `site/components/landing/FaqList.tsx` | Client disclosures with `aria-expanded`/`aria-controls` |
| `site/components/landing/ClosingFooter.tsx` | Server closing CTA and footer |
| `site/components/landing/SectionHeading.tsx` | Shared semantic eyebrow/title/header markup |
| `site/components/landing/Disclosure.tsx` | Shared local button/region disclosure used by hero, Look, Install, and FAQ |
| `site/components/landing/demoConfig.ts` | Task 1 evidence-backed island IDs, labels, initial pages, section ownership, and chip payloads |
| `site/components/landing/useDemoContexts.ts` | Stable per-boundary context creation; no shared global state |
| `site/components/landing/islandActions.ts` | Explicit page/lyrics/call/calendar/open-and-scroll helpers |
| `site/components/landing/landingManifest.mjs` | All 164 IDs mapped to component, disposition, ordered actions, and required browser states |
| `site/components/landing/landing.css` | Only custom responsive, reveal, focus, and reduced-motion rules not expressed by utilities |
| `site/lib/release.server.ts` | Single factual 1.9.0 release/install/link source |
| `site/tests/landingManifest.test.mjs` | Inventory expansion, dispositions, ownership, and action allowlists |
| `site/tests/landingShell.test.mjs` | Header, metadata, release, and canonical asset contracts |
| `site/tests/landingDemo.test.mjs` | Context isolation and chip action contracts |
| `site/tests/landingSections.test.mjs` | Static/local/removed section dispositions and factual copy |
| `site/tests/landingActions.test.mjs` | Disclosure, clipboard, responsive-source, and accessibility contracts |
| `site/scripts/verify-landing-export.mjs` | Post-build SSR attribute/initial-state verification without new dependencies |
| `docs/island/demo/landing-baseline.md` | Reviewed textual baseline, actual context map, asset map, and intentional-difference allowlist |
| `docs/island/demo/landing-verification.md` | Final automated/browser evidence, created only from observed results |

Temporary screenshots, DOM/computed-style captures, browser scripts, and logs stay under `/tmp/notchfolk-landing-parity/`; they are evidence, not runtime inputs. Record hashes and inspected findings in the two documentation files above.

## Interaction contract

- Every implemented record has a literal `data-landing-id="Lxxx"` (or a literal `landingId="Lxxx"` passed to a shared control) in its owning component. Removed IDs never appear in rendered DOM.
- `landingManifest.mjs` assigns each ID to one component and at least one browser state (`initial`, `hover`, `open`, `lyrics`, `more`, `faq`, `compact`, or a named local selector state). Conditional content is verified in that state, not expected in initial SSR HTML.
- `web` records use real fragment/route/repository/release links. External links are href-checked rather than clicked during the no-external-request demo test.
- `local` records change only explicit component state or browser-local frame/disclosure/selection state.
- `source-fixture` records dispatch existing actions to the associated context. Start Focus only selects `focus`; it does not dispatch `timer/toggle`. DND chips only select Notifications; DND changes only from Notifications' own control.
- Lyrics helpers read current state before dispatch because `media/mode` toggles. Use `media/restore` with `openPage: true` for Sing along; for other Lyrics chips, dispatch `media/mode` only when the current mode is not already `lyrics`, then select Music.
- Meeting chips dispatch `calendar/select-day` with the Task 1 mapped fixture day and select `calendar`. Call chips use explicit `call/set-active`; deactivation returns Home when Call is selected.
- `static` records are text, images, or labelled fixtures, not buttons. `disabled-gnome` records are dimmed, disabled, and explain the GNOME requirement. `remove` records are absent.
- Try it live and associated chips use a unique frame ID, dispatch the required action, call `scrollIntoView`, and focus the frame root with `tabIndex={-1}`. Reduced motion is read at gesture time; no animation changes reducer timing.
- Clipboard copy runs only from a click, uses `navigator.clipboard.writeText(INSTALL_COMMAND)`, and renders distinct success/failure text. The command remains selectable when the API fails or is unavailable.

## Tasks

### Task 1: Capture the live baseline and lock the actual island/asset map

**Files:**
- Create: `docs/island/demo/landing-baseline.md`
- Create: `site/components/landing/demoConfig.ts`
- Create: `site/components/landing/landingManifest.mjs`
- Create: `site/tests/landingManifest.test.mjs`
- Temporary: `/tmp/notchfolk-landing-parity/baseline/`

**Approval gate:** Stop before any capture unless the operator explicitly approves live-baseline reuse of the existing Playwright/Chromium tooling. This task does not approve Task 9's final pass.

- [ ] **Step 1: Write the manifest contract test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {LANDING_RECORDS, REMOVED_LANDING_IDS} from '../components/landing/landingManifest.mjs';

const id = (number) => `L${String(number).padStart(3, '0')}`;
const expectedRemoved = [
  42, 69, 70, ...Array.from({length: 32}, (_, index) => 91 + index), 124, 164,
].map(id);

test('the landing manifest covers every audited record exactly once', () => {
  assert.equal(LANDING_RECORDS.length, 164);
  assert.equal(new Set(LANDING_RECORDS.map(record => record.id)).size, 164);
  for (let number = 1; number <= 164; number += 1) {
    assert.ok(LANDING_RECORDS.some(record => record.id === id(number)), id(number));
  }
  assert.deepEqual([...REMOVED_LANDING_IDS].sort(), expectedRemoved.sort());
  assert.equal(LANDING_RECORDS.filter(record => record.disposition !== 'remove').length, 127);
});

test('every record has an owning component, dispositions, actions, and browser states', () => {
  const dispositions = new Set(['web', 'local', 'source-fixture', 'disabled-gnome', 'static', 'remove']);
  const actions = new Set(['href', 'fragment', 'none', 'remove', 'island/page', 'island/open',
    'island/close', 'media/mode', 'media/restore', 'media/previous', 'media/next',
    'media/play-pause', 'call/set-active', 'calendar/select-day', 'local/select',
    'local/disclosure', 'clipboard/write', 'open-and-scroll']);
  for (const record of LANDING_RECORDS) {
    assert.ok(dispositions.has(record.disposition), record.id);
    assert.match(record.component, /^components\/landing\/.+\.tsx$/, record.id);
    assert.ok(record.states.length > 0, record.id);
    assert.ok(record.actions.length > 0, record.id);
    for (const action of record.actions) assert.ok(actions.has(action), `${record.id}: ${action}`);
    if (record.disposition === 'remove') {
      assert.deepEqual(record.actions, ['remove'], record.id);
    } else {
      assert.ok(!record.actions.includes('remove'), record.id);
    }
  }
});
```

- [ ] **Step 2: Run the focused test and verify RED**

```bash
node --experimental-default-type=module --test site/tests/landingManifest.test.mjs
```

Expected: FAIL because `landingManifest.mjs` does not exist.

- [ ] **Step 3: Capture the approved baseline**

Use the existing sandbox-enabled Playwright installation against `https://galyarderlabs.github.io/notchfolk/`. Save full-page and per-section screenshots at 320, 768, 1024, and 1440 px; capture DOM rectangles and computed styles for header, each section, typography, colors, spacing, and frame/chip states. Capture hover/open/close, demo chips, disclosures, FAQ, compact state, and keyboard focus. Record console errors, failed requests, and the final response URL. Do not send credentials, enable provider access, or interact with real downloads.

Identify actual mounted islands by stable root ID, renderer mount, visible frame, and associated controls. Do not infer context count from `class="nfk-i"`. For every chip, record its associated root and current action. Record which images/shots/covers are actually requested and their canonical repository equivalents.

- [ ] **Step 4: Write the evidence-backed configuration and manifest**

`demoConfig.ts` must export this shape with entries derived only from Step 3:

```ts
export type DemoIslandConfig = {
  id: string;
  frameId: string;
  label: string;
  section: 'hero' | 'look' | 'features' | 'pages';
  initialPage: string;
  initialState?: Record<string, unknown>;
};

export const DEMO_ISLANDS: readonly DemoIslandConfig[] = [];
```

Replace the empty array in the same task with the observed entries; an empty array is a valid RED intermediate, not an acceptable task result. Each manifest `component` is relative to `site/` and matches `components/landing/*.tsx`. Each chip record names its `frameId` and an ordered `actions` array, including both selection and page actions where required, so no control can accidentally target a hidden second store.

`landing-baseline.md` must contain the capture date/URL, screenshot SHA-256 hashes, section/order map, actual island/context table, chip-to-context table, asset-source table, accessible-name/focus findings, and the intentional-difference allowlist. Include applicable `refs/isle/` capture filenames only as visual references.

- [ ] **Step 5: Run GREEN checks**

```bash
node --experimental-default-type=module --test site/tests/landingManifest.test.mjs
node --experimental-default-type=module --test site/tests/controlInventory.test.mjs
npm --prefix site run typecheck
npm --prefix site run build
```

Expected for this task: manifest tests pass, typecheck/build pass, exactly 164 mapped records, 37 removals, 127 implemented candidates, and a nonempty observed island map. Component existence and rendered-ID coverage are added in Task 7 after the owning components exist.

- [ ] **Step 6: Commit and stop for context-map review**

```bash
git add docs/island/demo/landing-baseline.md \
  site/components/landing/demoConfig.ts site/components/landing/landingManifest.mjs \
  site/tests/landingManifest.test.mjs
git commit -m "test(site): map landing parity baseline"
git push -u origin vibe/next-site-rebuild-289acc
```

Do not start Task 2 until the operator accepts the actual context and asset map.

### Task 2: Build the release/asset foundation and header shell

**Files:**
- Create: `site/lib/release.server.ts`
- Create: `site/components/landing/SiteHeader.tsx`
- Create: `site/components/landing/SectionHeading.tsx`
- Create: `site/tests/landingShell.test.mjs`
- Modify: `site/app/layout.tsx`
- Modify: `site/app/page.tsx`
- Modify: `site/app/globals.css`
- Modify: `site/asset-manifest.mjs`
- Modify: `site/tests/assets.test.mjs`
- Modify: `site/tests/routes.test.mjs`

- [ ] **Step 1: Write failing shell tests**

Assert `RELEASE.version === '1.9.0'`, `RELEASE.tag === 'v1.9.0'`, the exact release/date/deb/rpm URLs above, header hrefs for `/notchfolk/`, `#new`, `#features`, `#assistant`, `#pages`, `#install`, and `/notchfolk/changelog/`, and accessible names for coffee/GitHub links. Assert metadata contains Linux/GNOME and 1.9.0, does not advertise Windows, uses `images/banner.png` at 2240×1120, and every newly referenced manifest source exists and excludes `refs/`.

- [ ] **Step 2: Verify RED**

```bash
node --experimental-default-type=module --test site/tests/landingShell.test.mjs
```

Expected: FAIL because `release.server.ts`, `SiteHeader.tsx`, and the full metadata do not exist.

- [ ] **Step 3: Implement the minimal release source**

```ts
export const RELEASE = {
  version: '1.9.0',
  tag: 'v1.9.0',
  name: 'Notchfolk 1.9.0',
  published: '2026-12-22',
  url: 'https://github.com/galyarderlabs/notchfolk/releases/tag/v1.9.0',
  deb: 'https://github.com/galyarderlabs/notchfolk/releases/download/v1.9.0/notchfolk_1.9.0_amd64.deb',
  rpm: 'https://github.com/galyarderlabs/notchfolk/releases/download/v1.9.0/notchfolk-1.9.0-1.x86_64.rpm',
  tarball: 'https://github.com/galyarderlabs/notchfolk/releases/download/v1.9.0/notchfolk-1.9.0-x86_64-linux.tar.gz',
} as const;

export const INSTALL_COMMAND = 'curl -fsSL https://raw.githubusercontent.com/galyarderlabs/notchfolk/main/get.sh | bash';
```

Add only Task 1-mapped images/shots/covers to `asset-manifest.mjs`, using names such as `images/banner.png` and sources such as `docs/images/banner.png`. Use `assetPath` for every runtime image; no direct `refs/` or unrelated external placeholder URL.

- [ ] **Step 4: Implement the server header and metadata**

Preserve the current Notchfolk header order and language: home, Look, Features, Assistant, Pages, Install, Changelog, coffee, and GitHub. Use semantic `header`/`nav`, real links, the canonical icon, and `SectionHeading` with explicit `eyebrow`/`title` props. Keep the existing island demo temporarily below the new header; do not wire new demo state in this task.

Set `metadataBase` to `https://galyarderlabs.github.io/notchfolk/`, canonical `/notchfolk/`, factual title/description, OpenGraph/Twitter image `assetPath('images/banner.png')` with width 2240 and height 1120, and theme color from the baseline. Add SoftwareApplication JSON-LD in `page.tsx` with `operatingSystem: 'Linux (GNOME Shell 46–51)'`, `softwareVersion: RELEASE.version`, `downloadUrl: RELEASE.url`, and `image` using the same canonical banner.

- [ ] **Step 5: Run focused and regression checks**

```bash
node --experimental-default-type=module --test site/tests/landingShell.test.mjs
node --experimental-default-type=module --test site/tests/assets.test.mjs
node --experimental-default-type=module --test site/tests/routes.test.mjs
npm --prefix site run lint
npm --prefix site run typecheck
npm --prefix site run build
```

Expected: all focused tests and gates pass; no lockfile or dependency change.

- [ ] **Step 6: Commit, push, append the checkpoint to PR #161, and stop**

```bash
git add site/lib/release.server.ts site/components/landing/SiteHeader.tsx \
  site/components/landing/SectionHeading.tsx site/tests/landingShell.test.mjs \
  site/app/layout.tsx site/app/page.tsx site/app/globals.css \
  site/asset-manifest.mjs site/tests/assets.test.mjs site/tests/routes.test.mjs
git commit -m "feat(site): add landing shell and release facts"
git push -u origin vibe/next-site-rebuild-289acc
```

### Task 3: Port the hero and its associated island/chips

**Files:**
- Create: `site/components/landing/HeroSection.tsx`
- Create: `site/components/landing/HeroDemo.tsx`
- Create: `site/components/landing/Disclosure.tsx`
- Create: `site/components/landing/useDemoContexts.ts`
- Create: `site/components/landing/islandActions.ts`
- Create: `site/tests/landingDemo.test.mjs`
- Modify: `site/components/island/IslandFrame.tsx`
- Modify: `site/components/island/IslandDemo.tsx` or remove it if Task 3 leaves no callers
- Modify: `site/app/page.tsx`
- Modify: `site/tests/routes.test.mjs`

- [ ] **Step 1: Write failing hero/context tests**

Assert the hero preserves `The notch your desktop never had.`, current Notchfolk supporting language, Get Notchfolk/`#install`, See it in action/`#features`, factual Linux/GNOME availability, and the actual mapped hero `frameId`. Assert one `createDemoContext` per `DemoIslandConfig`, no context creation during render retries, no second dispatch target, no `localStorage`/`fetch`/window store/global React context, and no simulated install-success copy.

Test every hero chip against the inventory: assistant selection is labelled local fixture only; Music/Focus/Notifications select canonical pages; Lyrics preserves an already-selected Lyrics mode; Meeting selects its mapped Calendar day; Start/End demo call uses `call/set-active`; Start Focus does not start the timer; DND does not toggle DND; static alert/provider fixtures are not buttons. The hero Download disclosure has an accessible name, `aria-expanded`, and a unique `aria-controls` relationship.

- [ ] **Step 2: Verify RED**

```bash
node --experimental-default-type=module --test site/tests/landingDemo.test.mjs
```

Expected: FAIL because the hero demo boundary and helpers do not exist.

- [ ] **Step 3: Implement stable context ownership**

```ts
'use client';

import {useState} from 'react';
import {createDemoContext} from '../../../docs/island/demo/runtime.js';
import {assetPath} from '../../lib/paths';
import type {DemoIslandConfig} from './demoConfig';

export function useDemoContexts(configs: readonly DemoIslandConfig[]) {
  const [contexts] = useState(() => configs.map(config => createDemoContext({
    initialState: {page: config.initialPage, ...config.initialState},
    assetUrl: assetPath,
  })));
  return contexts;
}
```

Create the shared disclosure in the same task so later sections do not redefine it:

```tsx
'use client';

import {useId, useState, type ReactNode} from 'react';

export function Disclosure({landingId, label, heading = false, children}: {
  landingId: string;
  label: string;
  heading?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId().replace(/:/g, '');
  const panel = `disclosure-${id}`;
  const button = <button type="button" data-landing-id={landingId} aria-expanded={open}
    aria-controls={panel} onClick={() => setOpen(value => !value)}>{label}</button>;
  return <div>
    {heading ? <h3>{button}</h3> : button}
    <div id={panel} hidden={!open}>{children}</div>
  </div>;
}
```

`HeroDemo` receives static server content as a `ReactNode` prop, calls `useDemoContexts` once with the hero subset, and passes the same context to its chips and `IslandFrame`. Add optional `frameId` to `IslandFrame`; use it as the section ID and add `tabIndex={-1}` plus `data-demo-island={frameId}`. Do not add document-level listeners.

- [ ] **Step 4: Implement explicit island actions**

```ts
import type {IslandContext} from '../island/types';

export function openIsland(context: IslandContext, frameId: string, page?: string) {
  if (page) context.dispatch({type: 'island/page', page});
  else context.dispatch({type: 'island/open'});
  const frame = document.getElementById(frameId);
  frame?.scrollIntoView({block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  frame?.focus({preventScroll: true});
}

export function showLyrics(context: IslandContext, frameId: string, restore = false) {
  if (restore) context.dispatch({type: 'media/restore', openPage: true});
  else {
    if (context.getState().media.mode !== 'lyrics') context.dispatch({type: 'media/mode', mode: 'lyrics'});
    context.dispatch({type: 'island/page', page: 'music'});
  }
  openIsland(context, frameId);
}
```

`openIsland` must not dispatch a second page action after `showLyrics` has selected Music. Replace fake terminal success output with the real command and “Run this in your own terminal; this page does not install or change your desktop.”

- [ ] **Step 5: Run focused and full regression checks**

```bash
node --experimental-default-type=module --test site/tests/landingDemo.test.mjs
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
npm --prefix site run build
node --experimental-default-type=module --test tests/extension/*.test.js
```

Expected: focused tests pass, existing site/extension suites remain green, and the old minimal `IslandDemo` has no orphaned caller.

- [ ] **Step 6: Commit, push, update PR #161, and stop**

Use commit message `feat(site): port landing hero demo`.

### Task 4: Port Look, Why, and Features with independent local state

**Files:**
- Create: `site/components/landing/LookSection.tsx`
- Create: `site/components/landing/WhySection.tsx`
- Create: `site/components/landing/FeaturesSection.tsx`
- Create: `site/components/landing/LookFeaturesDemo.tsx`
- Modify: `site/components/landing/demoConfig.ts`
- Modify: `site/components/landing/islandActions.ts`
- Modify: `site/app/page.tsx`
- Modify: `site/tests/landingDemo.test.mjs`
- Modify: `site/tests/landingSections.test.mjs`

- [ ] **Step 1: Write failing section and isolation tests**

Cover the current structure/language for `Black or glass`, `Why Notchfolk`, and `Features`; factual 1.9.0/22 Dec 2026 release text; At rest/Lyrics/Assistant/Devices/Alerts dispositions; Regular 600 px/Large 720 px comparison radios; compact-frame selection; previous/next/play-pause; canonical Music/Calls/Home tabs; and independent contexts for every observed Look/Features root. Prove dispatching to one context leaves every other context's state identical.

Assert Assistant is a labelled static fixture rather than a canonical tab, Calls appears first only while that same context's call is active, Record screen is absent, and no provider/request/D-Bus API appears.

- [ ] **Step 2: Verify RED**

```bash
node --experimental-default-type=module --test site/tests/landingSections.test.mjs
node --experimental-default-type=module --test site/tests/landingDemo.test.mjs
```

Expected: FAIL because the three sections and their client boundary do not exist.

- [ ] **Step 3: Implement server content and the smallest shared client boundary**

Keep static copy/images in Server Components. If Look and Features chips target the same observed island, `LookFeaturesDemo` owns that one context and receives both server sections as React-node props; if Task 1 observed separate roots, create one context per root and never share state between them. Use native radio inputs with explicit local state for provider/comparison choices and visible selected markers.

At rest uses `island/close`; canonical page chips use `island/page`; transport chips dispatch only `media/previous`, `media/next`, or `media/play-pause` to the associated context. The Look More control reuses Task 3's `Disclosure` rather than adding a second disclosure state implementation. Try it live uses `openIsland`. Static screenshot content must not claim to be a live renderer.

- [ ] **Step 4: Run GREEN and regression checks**

```bash
node --experimental-default-type=module --test site/tests/landingSections.test.mjs
node --experimental-default-type=module --test site/tests/landingDemo.test.mjs
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
npm --prefix site run build
```

Expected: all pass, including state-isolation and removed-control assertions.

- [ ] **Step 5: Commit, push, update PR #161, and stop**

Use commit message `feat(site): port look and features sections`.

### Task 5: Port Assistant, Pages, and Craft without unsupported execution

**Files:**
- Create: `site/components/landing/AssistantSection.tsx`
- Create: `site/components/landing/PagesSection.tsx`
- Create: `site/components/landing/PagesDemo.tsx` only if Task 1 mapped an interactive Pages root
- Create: `site/components/landing/CraftSection.tsx`
- Modify: `site/app/page.tsx`
- Modify: `site/tests/landingSections.test.mjs`
- Modify: `site/components/landing/landingManifest.mjs`

- [ ] **Step 1: Write failing content/disposition tests**

Assert all five Assistant steps retain their reviewed sequence but are labelled as illustrative/local fixtures, with no provider answer or Run execution. Assert Every page retains canonical Music, Lyrics, Notifications, Focus, Calendar, Shelf, Devices, Usage, and read-only Apps/Vitals content; Assistant fixtures are not canonical tabs; Calendar Join and Files/phone claims are absent; L091–L122 shape/face buttons are absent.

Assert Craft preserves Private, In your control, and Open source language, removes Windows metrics, and labels any retained numeric Linux measurements as historical 1.8.0 rather than 1.9.0.

- [ ] **Step 2: Verify RED**

```bash
node --experimental-default-type=module --test site/tests/landingSections.test.mjs
```

Expected: FAIL because these section components do not exist.

- [ ] **Step 3: Implement the sections and reviewed removals**

Use canonical Task 1-mapped images with meaningful alt text. Static assistant/alert/provider content includes a visible “Illustrative fixture — no provider or desktop is connected” label. Pages selection uses only the observed `PagesDemo` context and existing canonical actions. Render shape customization as static canonical content without “Pick one” or interactive shape/face controls. Remove unsupported Join, recording, drag/drop, phone, and provider-execution claims rather than replacing them with simulations.

- [ ] **Step 4: Run GREEN and regression checks**

```bash
node --experimental-default-type=module --test site/tests/landingSections.test.mjs
node --experimental-default-type=module --test site/tests/landingManifest.test.mjs
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
npm --prefix site run build
```

Expected: all pass; no removed ID is assigned to a rendered component.

- [ ] **Step 5: Commit, push, update PR #161, and stop**

Use commit message `feat(site): port assistant pages and craft sections`.

### Task 6: Port Install, FAQ, closing CTA, and footer

**Files:**
- Create: `site/components/landing/InstallSection.tsx`
- Create: `site/components/landing/InstallActions.tsx`
- Create: `site/components/landing/FaqSection.tsx`
- Create: `site/components/landing/FaqList.tsx`
- Create: `site/components/landing/ClosingFooter.tsx`
- Create: `site/tests/landingActions.test.mjs`
- Modify: `site/app/page.tsx`
- Modify: `site/tests/landingSections.test.mjs`
- Modify: `site/tests/landingManifest.test.mjs`

- [ ] **Step 1: Write failing interaction/content tests**

Assert a single factual Linux/GNOME label rather than a one-item tablist, no Windows tab, the exact install command, actual deb/rpm URLs, canonical `packaging/aur` link with “not published to AUR” text, and canonical installation-guide/issue/privacy/security/D-Bus/contributing links. Assert all ten FAQ buttons have unique `aria-controls`, `aria-expanded`, accessible names, and document-flow answer regions. Assert Credits is absent and footer version/date/platform are factual.

Test clipboard success and failure contracts: no write before a gesture, exact command written on success, visible success text, and visible failure text when `navigator.clipboard` is absent or rejects.

- [ ] **Step 2: Verify RED**

```bash
node --experimental-default-type=module --test site/tests/landingActions.test.mjs
node --experimental-default-type=module --test site/tests/landingSections.test.mjs
```

Expected: FAIL because the install/FAQ/footer components do not exist.

- [ ] **Step 3: Implement disclosures and clipboard behavior**

```tsx
'use client';

import type {ReactNode} from 'react';
import {Disclosure} from './Disclosure';

type FaqItem = {id: string; question: string; answer: ReactNode};

export function FaqList({items}: {items: readonly FaqItem[]}) {
  return <div>{items.map(item => <Disclosure key={item.id} landingId={item.id}
    label={item.question} heading>{item.answer}</Disclosure>)}</div>;
}
```

Keep answers in document flow, not absolute overlays. `InstallActions` owns its copy status, reuses the shared `Disclosure` for any mapped install disclosure, calls Clipboard API only in the click handler, and clears no global state. FAQ answers must match `docs/install.md`, `SECURITY.md`, and canonical repository behavior while distinguishing extension network behavior from the network-free web demo.

- [ ] **Step 4: Implement factual links and closing content**

Use `RELEASE.deb`, `RELEASE.rpm`, and `RELEASE.url`; link Arch to `https://github.com/galyarderlabs/notchfolk/tree/main/packaging/aur`; link guides to canonical GitHub `blob/main` files. Preserve `Questions, answered.`, `Look up.`, Get Notchfolk free, Star on GitHub, footer section order, coffee/source/issue links, and GPL-3.0-or-later. Remove Credits until a canonical Notchfolk credits destination exists.

- [ ] **Step 5: Run GREEN and regression checks**

```bash
node --experimental-default-type=module --test site/tests/landingActions.test.mjs
node --experimental-default-type=module --test site/tests/landingSections.test.mjs
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
npm --prefix site run build
```

Expected: all pass, including clipboard failure and disclosure relationship checks.

- [ ] **Step 6: Commit, push, update PR #161, and stop**

Use commit message `feat(site): port install faq and footer`.

### Task 7: Prove responsive structure, accessibility, and all 164 dispositions

**Files:**
- Create: `site/components/landing/landing.css`
- Create: `site/scripts/verify-landing-export.mjs`
- Modify: `site/app/globals.css`
- Modify: `site/components/landing/*.tsx`
- Modify: `site/components/island/island.css` only for demonstrated frame containment/responsive issues
- Modify: `site/tests/landingActions.test.mjs`
- Modify: `site/tests/landingManifest.test.mjs`

- [ ] **Step 1: Write failing responsive/accessibility/export contracts**

Assert the landing main overrides the scaffold's `max-width:72rem`/padding, the header uses `min(720px, calc(100% - 24px))` or the Task 1 measured equivalent rather than a fixed 720px at small widths, navigation wraps without adding an uninventoried menu button, and frame/page overflow is contained inside its own scroll region. Assert visible `:focus-visible`, accessible-name requirements, and `prefers-reduced-motion: reduce` rules.

The export verifier removes `<script>...</script>` before reading SSR attributes, collects actual `data-landing-id` values, rejects duplicates in one state and every removed ID, and compares initial IDs with the manifest's `initial` state. Full union coverage across conditional states remains a Task 9 browser assertion.

Extend `landingManifest.test.mjs` with `existsSync`/`readFileSync`, `path`, and `fileURLToPath` imports and this source-to-owner contract:

```js
test('every implemented ID has an existing owner and complete source coverage', () => {
  const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const implemented = LANDING_RECORDS.filter(record => record.disposition !== 'remove');
  const literals = new Set();
  for (const record of implemented) {
    const file = path.join(siteRoot, record.component);
    assert.ok(existsSync(file), `${record.id}: ${record.component}`);
    const source = readFileSync(file, 'utf8');
    const ownLiteral = new RegExp(`[\"']${record.id}[\"']`);
    assert.match(source, ownLiteral, `${record.id}: missing literal in ${record.component}`);
    for (const match of source.matchAll(/[\"'](L\d{3})[\"']/g)) literals.add(match[1]);
  }
  assert.equal(literals.size, 127);
  for (const record of implemented) assert.ok(literals.has(record.id), record.id);
  for (const removed of REMOVED_LANDING_IDS) assert.ok(!literals.has(removed), removed);
});
```

- [ ] **Step 2: Verify RED**

```bash
node --experimental-default-type=module --test site/tests/landingActions.test.mjs
npm --prefix site run build
node site/scripts/verify-landing-export.mjs
```

Expected: FAIL on the missing responsive/export contracts; record the actual failure before editing.

- [ ] **Step 3: Implement the smallest demonstrated CSS/markup fixes**

Prefer the baseline's Tailwind utilities. Add custom CSS only for measured reveal/keyframe/scrollbar/focus behavior and responsive containment. At 320 px, all header links and primary actions remain readable and reachable; island tabs may scroll inside their labelled tablist, but the page itself must not gain horizontal overflow and Close must remain reachable. Do not rewrite canonical `real-scoped.css`.

```css
.landing-main {
  width: 100%;
  max-width: none;
  margin: 0;
  padding: 0;
}

.landing-main :focus-visible {
  outline: 2px solid #0a84ff;
  outline-offset: 3px;
}

@media (prefers-reduced-motion: reduce) {
  .landing-main *, .landing-main *::before, .landing-main *::after {
    scroll-behavior: auto !important;
    transition-duration: 0s !important;
    animation-duration: 0s !important;
    animation-iteration-count: 1 !important;
  }
}
```

- [ ] **Step 4: Run all static gates**

```bash
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
npm --prefix site run build
node site/scripts/verify-landing-export.mjs
node --experimental-default-type=module --test tests/extension/*.test.js
npx eslint docs/island/real.js docs/island/island.js docs/island/demo/*.js
git diff --check
```

Expected: all pass; manifest remains exactly 164 records/37 removals/127 implemented candidates; no primary `docs/index.html` change.

- [ ] **Step 5: Commit, push, update PR #161, and stop**

Use commit message `feat(site): complete responsive landing inventory`.

### Task 8: Run full gates and a disposable production export

**Files:**
- Modify only if a demonstrated failure requires a focused fix: the owning Task 2–7 source/test file
- Temporary: `/tmp/notchfolk-landing-parity-export`
- Temporary: `/tmp/notchfolk-landing-parity/export-logs/`

- [ ] **Step 1: Run the complete automated gate set**

```bash
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
npm --prefix site run build
node site/scripts/verify-landing-export.mjs
npm --prefix site audit
node --experimental-default-type=module --test tests/extension/*.test.js
npx eslint docs/island/real.js docs/island/island.js docs/island/demo/*.js
git diff --check
```

Expected: all tests/lint/typecheck/build pass and audit reports 0 vulnerabilities. Record exact counts; do not claim browser parity from these checks.

- [ ] **Step 2: Record the reviewed export candidate without an empty commit**

If Step 1 required a focused fix, stage only that source/test fix by path, read `git status --short`, unstage generated `site/out`, `.next`, `next-env.d.ts`, `site/AGENTS.md`, logs, and unrelated files, and commit with `fix(site): verify landing parity export`. If no file changed, reuse Task 7's HEAD and do not create an empty commit. Record the exact HEAD for the export and do not push yet.

- [ ] **Step 3: Export only in a detached disposable worktree**

```bash
repo=/workspace/github__galyarderlabs__notchfolk-pr161
tmp=/tmp/notchfolk-landing-parity-export
mkdir -p /tmp/notchfolk-landing-parity/export-logs
sha256sum "$repo/docs/index.html" > /tmp/notchfolk-landing-parity/export-logs/primary-index.before
git -C "$repo" worktree add --detach "$tmp" HEAD
cd "$tmp/site"
npm ci --ignore-scripts
npm run export
git -C "$tmp" status --short
```

Expected: success at the exact reviewed HEAD. Generated changes are limited to `docs/index.html`, `docs/changelog/`, and `docs/_next/`; canonical input images/shots/covers remain intact. Record generated path counts and verify the new landing content/assets exist in fresh HTML and RSC payloads.

- [ ] **Step 4: Smoke the disposable export on loopback**

```bash
repo=/workspace/github__galyarderlabs__notchfolk-pr161
tmp=/tmp/notchfolk-landing-parity-export
preview=$(mktemp -d /tmp/notchfolk-landing-preview.XXXXXX)
ln -s "$tmp/docs" "$preview/notchfolk"
(cd "$preview" && exec python3 -m http.server 8769 --bind 127.0.0.1) >/tmp/notchfolk-landing-parity/export-logs/http.log 2>&1 &
server_pid=$!
cleanup() {
  kill "$server_pid" 2>/dev/null || true
  wait "$server_pid" 2>/dev/null || true
  rm -f "$preview/notchfolk"
  rmdir "$preview" 2>/dev/null || true
}
trap cleanup EXIT
for attempt in 1 2 3 4 5 6 7 8 9 10; do
  curl --fail --silent --output /dev/null http://127.0.0.1:8769/notchfolk/ && break
  sleep 0.2
done
for route in /notchfolk/ /notchfolk/changelog/ \
  /notchfolk/_next/static/media/images/banner.png \
  /notchfolk/_next/static/media/icons/notchfolk-music.svg \
  /notchfolk/_next/static/media/fonts/InterVariable.ttf; do
  curl --fail --silent --output /dev/null --write-out "%{http_code} $route\n" "http://127.0.0.1:8769$route"
done
kill "$server_pid"
wait "$server_pid" 2>/dev/null || true
trap - EXIT
cleanup
cd "$repo"
if ss -ltnp | grep -q ':8769'; then echo 'port 8769 still has a listener' >&2; exit 1; fi
sha256sum -c /tmp/notchfolk-landing-parity/export-logs/primary-index.before
git -C "$repo" worktree remove --force "$tmp"
```

Expected: 200 for both routes and every sampled canonical image/font/asset. Poll the exact PID and port after SIGTERM; prove `8769` has zero listeners. The force removal applies only to the named disposable worktree after its evidence is copied; never use it on either primary worktree. Confirm the active primary worktree's `docs/index.html` hash is unchanged.

- [ ] **Step 5: Push, append exact evidence to PR #161, monitor CI, and stop**

```bash
git push -u origin vibe/next-site-rebuild-289acc
gh pr checks 161 --repo galyarderlabs/notchfolk --watch --interval 15
```

Expected: branch push and all PR checks pass. Any failure gets an evidence-backed focused fix; do not start Task 9 without separate browser approval.

### Task 9: Run final real-browser interaction and visual comparison

**Files:**
- Create from observed results only: `docs/island/demo/landing-verification.md`
- Temporary: `/tmp/notchfolk-landing-parity/final/`
- Modify only for demonstrated regressions: the owning source/test file

**Approval gate:** Require new explicit approval for this final pass and reuse of `/tmp/notchfolk-playwright-1.66.1`. Task 1 baseline approval is not sufficient.

- [ ] **Step 1: Write the browser assertions from the manifest before running**

The temporary Playwright script must derive expected IDs/states/actions from `landingManifest.mjs` and `demoConfig.ts`. It must collect the union of actual `[data-landing-id]` values across all mapped states, assert exactly the 127 implemented IDs, assert all 37 removed IDs are absent in every state, and exercise every enabled landing button/local selector/disclosure/clipboard path. Record actual counts rather than reusing the island-runtime 184/184 count.

- [ ] **Step 2: Run the approved export in a fresh disposable worktree and preview**

Use the Task 8 procedure at the new HEAD, bind only `127.0.0.1:8769`, and launch Chromium with `chromiumSandbox: true`. Do not add Playwright to `site/package.json`, install global browser dependencies, or disable the sandbox.

- [ ] **Step 3: Verify interactions and regression behavior**

Cover every header/hero/Look/Why/Features/Assistant/Pages/Install/FAQ/CTA/footer control; every actual island and its associated chips; Music Player/Lyrics/Audio; Timer front/More; Notifications mouse/touch; Calendar forms/world clocks; Call ordering; compact/open/close; Try it live focus/scroll; clipboard success and denied/unavailable failure; reload fixture restoration; and state isolation between every pair of contexts. href-check external links without navigating to them.

Assert zero console errors, page errors, failed requests, HTTP errors, and external requests from the final local demo. Any external request blocks completion unless it is an explicitly reviewed visitor-gesture navigation tested separately from the demo.

- [ ] **Step 4: Verify keyboard, reduced motion, and four widths**

At 320, 768, 1024, and 1440 px, capture full-page/section screenshots, DOM rectangles, computed styles, `document.documentElement.scrollWidth === window.innerWidth`, clipped-control rectangles, accessible names, and visible focus. Tab through every interactive region and operate tabs/disclosures/radios with keyboard controls. Emulate reduced motion and prove CSS/scroll behavior changes without changing reducer deadlines or state transitions.

- [ ] **Step 5: Compare against Task 1 and inspect the evidence**

Capture the same states as baseline and inspect screenshots with the available image-analysis tool. Record each difference as approved factual release/platform/asset/interaction correction, generated asset hash, responsive accessibility fix, or unintended blocker. Unintended structure, language, spacing, color, overflow, missing content, or state differences block completion; do not declare pixel parity from DOM checks alone.

Preserve JSON evidence and scripts under `/tmp/notchfolk-landing-parity/final/`. Write only observed results to `landing-verification.md`, including headless/synthetic-visibility limits and the fact that this is not manual GNOME verification.

- [ ] **Step 6: Clean up, commit evidence/fixes, push, update PR #161, and stop**

Stop the exact preview PID, prove port 8769 has zero listeners, and remove only the named disposable worktree with `git worktree remove --force /tmp/notchfolk-landing-parity-export` after preserving its evidence. Run focused RED–GREEN tests for any browser-found fix, then all Task 8 gates. Commit with a message naming the demonstrated fix/evidence, push, monitor PR #161 CI, and ask the operator whether the parity evidence is accepted. Do not start Task 10 automatically.

### Task 10: Update documentation and export production only after separate approval

**Files:**
- Modify: `docs/island/demo/control-inventory.md`
- Modify: `docs/island/demo/landing-baseline.md` only to add final comparison references
- Modify: `docs/island/demo/landing-verification.md`
- Modify: `site/README.md`
- Modify: `site/tests/routes.test.mjs`
- Modify: `docs/plans/2026-12-23-landing-parity.md`
- Generated only after approval: `docs/index.html`, `docs/changelog/`, `docs/_next/`

**Approval gates:** Both (a) operator acceptance of Task 9 parity evidence and (b) explicit approval to run primary-worktree `npm run export` are required. If either is absent, stop after documentation drafts without changing the current `Landing parity | Pending` contract.

- [ ] **Step 1: Write failing documentation assertions from accepted evidence**

First change only `routes.test.mjs`: replace the `Landing parity | Pending` expectation with `Landing parity | Passed with limits`, require a link to `docs/island/demo/landing-verification.md`, and assert README records the actual browser widths/results and remaining verification limits. Do not yet edit the inventory or README. Do not mark manual GNOME verification, AUR publication, deployment, or changelog-release complete.

- [ ] **Step 2: Verify RED, update documentation, and verify GREEN**

```bash
node --experimental-default-type=module --test site/tests/routes.test.mjs
```

Expected against the unchanged documentation: FAIL because the inventory still says Pending and `landing-verification.md` is not referenced. Then update inventory/README/plan status with exact commit counts, browser widths, control union, console/network results, screenshot comparison allowlist, and remaining boundaries. Mark the plan ready for production export rather than complete. Rerun the same command and require PASS before committing.

- [ ] **Step 3: Run pre-export gates and commit documentation**

```bash
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
npm --prefix site run build
node site/scripts/verify-landing-export.mjs
git diff --check
```

Commit the reviewed source/documentation changes with `docs(site): record landing parity verification`; do not include generated output in this commit.

- [ ] **Step 4: Run the explicitly approved primary export**

Only now, in `/workspace/github__galyarderlabs__notchfolk-pr161`:

```bash
npm --prefix site run export
```

Expected: fresh `docs/index.html`, `docs/changelog/`, and `docs/_next/`; no changes outside approved generated paths and intended source/docs files. Verify 1.9.0/Linux/GNOME content, canonical banner/assets, no current Windows advertisement, no removed controls, and fresh RSC payloads. Do not merge or deploy.

- [ ] **Step 5: Verify, commit generated output, push, and monitor**

```bash
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
git diff --check
git status --short
```

Stage intended source/docs files and generated paths explicitly, never `git add -A`. Commit generated output with `build(site): export landing parity`, push `vibe/next-site-rebuild-289acc`, update PR #161 with final evidence, and run `gh pr checks 161 --repo galyarderlabs/notchfolk --watch --interval 15`. Only after the export and CI pass, mark Task 10 and the plan complete with the actual commit/check counts.

## Verification matrix

| Accepted requirement | Plan evidence |
|---|---|
| Header, hero/demo, Look, Features, Assistant, Pages, Install, FAQ, CTA, footer | Tasks 2–6; Task 9 screenshot/DOM comparison |
| Why and Craft current Notchfolk structure | Tasks 4–5; factual measurement/platform corrections |
| Current language with only intentional corrections | Task 1 allowlist; Tasks 2–6 content tests; Task 9 inspection |
| Every button source-backed/local/static/removed; no dead controls | `landingManifest.mjs`, Tasks 1–7 tests, Task 9 union/exercise proof |
| Actual island/context mapping and isolation | Task 1 map; Tasks 3–4 context tests; Task 9 pair isolation/reload |
| Canonical assets and no Isle runtime | Tasks 1–2 asset map/manifest; existing assets tests; Task 8 export sampling |
| 1.9.0 Linux/GNOME release facts | Task 2 release source/metadata; Task 6 packages/FAQ/footer |
| No unsupported Windows/shape/provider/GNOME simulation | Explicit removals and copy tests in Tasks 3–7; Task 9 absence checks |
| 320/768/1024/1440 usability | Task 7 static contracts; Task 9 real-browser rectangles/screenshots |
| Keyboard, names, focus, reduced motion | Tasks 6–7 markup/CSS tests; Task 9 keyboard/media emulation |
| Baseline and final comparison | Task 1 approved capture; Task 9 separately approved comparison |
| Fresh static export and safe paths | Task 8 disposable export; Task 10 separately approved primary export |
| No early changelog-release implementation | Fixed boundary 9; Task 10 documentation assertions |
| Human checkpoints and RED–GREEN evidence | Every task ends with commit/push/PR checkpoint and stops |

## Self-review

- Spec coverage: every `landing-parity` acceptance bullet and testing-strategy item maps to the matrix above. Island-runtime and changelog-release behavior are regression constraints, not reimplemented scope.
- Type consistency: `DemoIslandConfig`, `IslandContext`, `frameId`, `data-landing-id`, manifest dispositions/actions, and helper names are defined before later tasks use them. Task 1's evidence-backed array is explicitly required to be nonempty at that checkpoint.
- Export safety: no task before Task 10 permits primary export; Task 8 and Task 9 use detached worktrees and loopback only.
- Evidence safety: no plan step claims unobserved browser results, manual GNOME verification, external AUR publication, deployment, or production parity.
- Placeholder scan: no step delegates unspecified error handling, test writing, or section implementation to a later task. Evidence-dependent values are confined to Task 1 and must be reviewed before state wiring.

## Execution handoff

Plan complete and saved to `docs/plans/2026-12-23-landing-parity.md`. Execute inline, one task at a time with operator review after each task. The first implementation action is Task 1's manifest RED test, but no live capture occurs until the operator explicitly approves that browser reuse; Task 9 and Task 10 retain their own later approval gates.
