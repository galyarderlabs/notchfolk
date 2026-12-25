# Island Runtime Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a source-backed, locally interactive island runtime for the Next.js site, with canonical assets, isolated demo state, safe control dispositions, and no fake GNOME or network actions.

**Architecture:** React owns the island frame, canonical tabs, and one demo context per island. The existing vanilla `real.js` renderer owns page markup and receives an additive mount context whose subscription, clock, asset resolver, and cleanup are scoped to that island; pure demo reducers reuse GNOME-free extension rules and mirror the Rust Pomodoro vectors. Unsupported desktop actions are removed or visibly disabled, never simulated.

**Tech Stack:** Next.js 16.5.3 static export, React 19.3.1, TypeScript 5.9.3, existing vanilla JavaScript/CSS renderer, Node.js 22 built-in tests. No new package dependency.

---

## Execution contract

- Execute inline with a human checkpoint after every task. Subagent dispatch is unavailable; do not retry it.
- Update draft PR #161 in place. Push each task commit, but do not merge, tag, release, deploy, or export over the primary production landing page.
- Each task ends with focused RED–GREEN evidence, the relevant full tests, lint/typecheck, `git diff --check`, and a checkpoint. Do not start the next task before review.
- Browser automation tooling requires separate approval. Do not install Playwright, Chromium, or another browser package in this plan. Preview servers bind to `127.0.0.1` only.
- Demo state is memory-only and isolated per island. Reload restores published fixtures; no `localStorage`, cookies, telemetry, provider request, D-Bus call, or backend is introduced.
- `refs/isle/` is never a runtime source. No Windows work, upstream push, external AUR publication, or production action is in scope.
- Follow `CONTRIBUTING.md`: every new or modified source file starts with `SPDX-License-Identifier: GPL-3.0-or-later`; new demo JavaScript uses 4 spaces, single quotes, and ES modules, while edits match the nearest existing file without drive-by reformatting. Comments explain why, not what.

## Locked scope

Interactive in this plan:

1. Runtime mount/unmount, canonical assets, per-island store, compact/open frame, canonical navigation, and Home cards.
2. Music, Lyrics, audio/output fixture, transport, seek, player choice, Karaoke, and paused dismiss.
3. Timer front/More settings, presets, lengths, switches, Pomodoro transitions, and visible-page clock.
4. Call fixture availability, duration, and Mute. Open call is disabled as GNOME-only; Speaker/Camera/End are removed.
5. Notifications DND, Clear, dismiss, pointer drag, touch swipe, urgency order, and reduced motion. Row/app/action activation is disabled because it opens a real desktop app.
6. Calendar month/day navigation, Today, World Clocks, and add/edit/remove for editable own fixture events. Desktop events stay read-only. No Join control or claim exists.
7. A complete control inventory and safe static/removal disposition for every other current landing and renderer control.

Not in this plan: full landing visual reconstruction, reminders/shelf/files/water/calories CRUD, live assistant/camera/terminal/phone integration, shape-picker interaction, a new canvas renderer, or live GNOME/D-Bus integration. Those controls are removed or honestly non-interactive here.

## Source-of-truth map

| Behavior | Canonical source reused or mirrored |
|---|---|
| Tabs and Call | `gnome-extension/src/pageOrder.js`: `DEFAULT_ORDER`; Call first only while active and excluded from movable order |
| Home | `gnome-extension/src/homeRules.js`: `DEFAULT_HOME_CARDS`, `CARD_PAGES`, layout helpers |
| Playback | GNOME-free helpers extracted from `playback.js`; 250 ms player refresh from `pages/media.js`, lyric wait +30 ms from `pages/lyrics.js` |
| Timer limits | `timerRules.js`: `LENGTHS`, `PRESETS`, `SWITCHES`, `stepped`, `typedMinutes`, `heldNow`, `leftOf`, `roundOf`, `roundNote` |
| Timer state | `crates/notchfolk-core/src/pomodoro.rs`: 25/5/15, four sessions, auto-start defaults, fixed phase duration, completed-vs-skipped focus, long-break multiples, restore deadline |
| Call | `callServices.js` and `pages/call.js`: Mute and Open call only; duration boundary +10 ms |
| Notifications | `notificationRules.js` and `pages/notifications.js`: stable urgency, surrogate-safe 500 units, three actions, 240/24/144/180 ms, 10 px start, pointer 0.5 width, touch 72 px, fade 0.65, 50 ms click block, 180 ms snap-back |
| Calendar | `calendarRules.js` and `pages/calendar.js`: month/day/Today/World Clocks and editable own events; no Join implementation |
| Visibility/motion | `CONTRIBUTING.md` and `docs/product-spec.md`: no offscreen polling, animations stop when settled, icon plus text/shape for state, disabled controls dim in place, reduced motion jumps to the end |

## File structure

### Create

- `docs/island/demo/actions.js` — explicit `data-action` parsing and markup guard; no label inference.
- `docs/island/demo/assets.js` — per-context asset URL resolution.
- `docs/island/demo/calendar.js`, `call.js`, `media.js`, `notifications.js`, `timer.js` — domain reducers/selectors.
- `docs/island/demo/clock.js` — pure deadlines and visible-only scheduler.
- `docs/island/demo/control-inventory.md` — every current landing/renderer control disposition.
- `docs/island/demo/fixtures.js` — deterministic local fixtures and shallow domain overrides.
- `docs/island/demo/pages.js` — canonical-page/renderer mapping and available tabs.
- `docs/island/demo/runtime.js` — context factory joining store, dispatch, assets, and clock.
- `docs/island/demo/store.js` — immutable store and external-store subscription.
- `gnome-extension/src/playbackRules.js` — GNOME-free playback helpers with explicit `atMs`.
- `site/components/island/IslandFrame.tsx` — React compact/header/tabs and subscription.
- `site/components/island/VanillaPage.tsx` — scoped `real.js` mount and cleanup.
- `site/components/island/IslandDemo.tsx` — two independent instances and explicit local scenarios.
- `site/components/island/island.css`, `types.ts` — frame/disabled/fixture styling and inferred types.
- `site/README.md` — development, generated-asset, test, and loopback commands.
- `site/tests/assets.test.mjs`, `demoStore.test.mjs`, `rendererLifecycle.test.mjs`, `mediaDemo.test.mjs`, `timerDemo.test.mjs`, `callDemo.test.mjs`, `notificationsDemo.test.mjs`, `calendarDemo.test.mjs`, `controlInventory.test.mjs`, `controlCoverage.test.mjs`.
- `tests/extension/playbackRules.test.js`.

### Modify

- `docs/island/real.js` — additive mount lifecycle, state-driven vertical-slice pages, explicit actions, canonical assets, safe static dispositions.
- `docs/island/island.js` — backward-compatible per-root context/cleanup only; never import its global label-driven listeners into React.
- `gnome-extension/src/playback.js` — wrap extracted helpers with existing `nowMs()` behavior.
- `site/asset-manifest.mjs`, `site/scripts/export.mjs` — canonical assets and shared safe development/export copy.
- `site/package.json`, `site/.gitignore` — module test mode, inline development/build asset commands, generated-public ignore; no dependency or lockfile change.
- `site/tests/config.test.mjs`, `export.test.mjs`, `routes.test.mjs` — pin commands and runtime route.
- `site/app/page.tsx`, `site/app/globals.css` — minimal runtime proof without exporting over `docs/index.html`.
- `docs/product-spec.md`, `SECURITY.md` — web-demo behavior and static-network disclosure.

## Canonical asset decisions

Use existing repository files only. Prefer white web variants in `docs/icons`; use `gnome-extension/icons` for canonical files missing there.

| Current reference | Decision |
|---|---|
| `notchfolk-pin-fill.svg`, `notchfolk-search.svg` | Use identical canonical files from `gnome-extension/icons`. |
| `notchfolk-drop.svg` | Resolve to `icons/notchfolk-water.svg` from `gnome-extension/icons`. |
| `notchfolk-sun.svg` | Resolve to white `icons/notchfolk-sun-symbolic.svg` from `docs/icons`. |
| `weather-few-clouds-symbolic.svg` | Resolve to `icons/notchfolk-cloud-symbolic.svg` from `docs/icons`. |
| `weather-clear-night-symbolic.svg` | Resolve to `icons/notchfolk-moon.svg` from `docs/icons`. |
| `notchfolk-alert.svg`, `notchfolk-wind.svg`, `weather-showers-scattered-symbolic.svg` | Remove decorative image and retain visible/accessibile text. No canonical equivalent exists; do not invent or mislabel an SVG. |
| Dynamic play/pause, mute, DND, lyrics/output, Open call | Add canonical play/pause, mic/mic-off, bell/bell-off, lyrics/lyrics-fill, output/output-fill, and open symbols. |
| Covers/avatar | Use `docs/covers/bleachers.png` and `docs/covers/avatar.png`; no remote cover request. |

Development assets use generated `site/public/_next/static/media`. A disposable probe of locked Next 16.5.3 proved `public/_next/static/media/probe.svg` is served at `/notchfolk/_next/static/media/probe.svg` (200), while the unprefixed URL is 404. Therefore `dev` prepares the mirror inline before `next dev`. `build` removes that generated mirror before `next build`, then copies the same manifest into `out/_next/static/media`; export uses the same copy. The mirror is ignored and never hand-edited. npm's [`ignore-scripts` behavior](https://docs.npmjs.com/cli/v10/using-npm/config#ignore-scripts) means pre/post scripts do not run, so there are no `predev`/`prebuild` scripts. Next's [`public/_next` restriction](https://nextjs.org/docs/messages/public-next-folder-conflict) requires the cleanup before build.

## Tasks

### Task 1: Lock the control inventory and Node module test mode

**Files:**
- Create: `docs/island/demo/control-inventory.md`, `site/tests/controlInventory.test.mjs`
- Modify: `site/package.json`, `site/tests/config.test.mjs`

- [ ] **Step 1: Write the failing inventory test**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const inventory = readFileSync(new URL('../../docs/island/demo/control-inventory.md', import.meta.url), 'utf8');
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('every audited landing record has exactly one explicit disposition', () => {
  const covered = new Set();
  const rows = inventory.matchAll(/^\| ((?:L\d{3}(?:–L?\d{3})?)(?:, L\d{3}(?:–L?\d{3})?)*) \| [^|]+ \| (web|local|source-fixture|disabled-gnome|static|remove) \|/gm);
  for (const row of rows) {
    for (const item of row[1].split(',')) {
      const match = item.trim().match(/L(\d{3})(?:–L?(\d{3}))?/);
      assert.ok(match, item);
      const start = Number(match[1]);
      const end = Number(match[2] ?? match[1]);
      for (let id = start; id <= end; id += 1) {
        assert.equal(covered.has(id), false, `duplicate L${id}`);
        covered.add(id);
      }
    }
  }
  assert.equal(covered.size, 164);
  for (let id = 1; id <= 164; id += 1) assert.ok(covered.has(id), `L${id}`);
});

test('site tests load repository ES modules without adding a dependency', () => {
  assert.equal(pkg.scripts.test, 'node --experimental-default-type=module --test tests/*.test.mjs');
});
```

- [ ] **Step 2: Run and verify RED**

Run: `npm --prefix site test`
Expected: FAIL because the inventory is absent and the script lacks `--experimental-default-type=module`.

- [ ] **Step 3: Write the inventory and update the script**

Create `docs/island/demo/control-inventory.md`. Its table columns are `ID | Control | Disposition | Acceptance`. `Control` cites the current landing record or renderer function and its source; `Disposition` is exactly one of `web`, `local`, `source-fixture`, `disabled-gnome`, `static`, `remove`. A row may use comma-separated IDs and inclusive ranges only when every covered control has the identical disposition and acceptance. The test above expands those lists/ranges and rejects duplicates/gaps.

Use these exact dispositions; split any row whose acceptance differs:

| IDs | Control | Disposition | Acceptance |
|---|---|---|---|
| L001, L023, L072–L077 | Canvases/demo slots | static | Renderer output or independent labelled fixture; never a control or global listener. |
| L002 | Notchfolk home | web | Real `/notchfolk/` route. |
| L003–L008 | Look/Features/Assistant/Pages/Install/Changelog | web | Real fragment or changelog route. |
| L009, L136, L148 | Coffee links | web | Existing explicit Sociabuzz link; no automatic request. |
| L010, L021, L144, L147, L160 | GitHub repository links | web | Canonical Notchfolk repository. |
| L011, L024, L045 | Ask assistant | local | Explicit labelled assistant fixture; Run remains disabled/removed. |
| L012 | Music hero | source-fixture | `island/page`, `page=music`. |
| L013, L055, L080 | Lyrics | source-fixture | Music plus `media/mode=lyrics`; not a canonical tab and no LRCLIB request. |
| L014, L083 | Focus | source-fixture | `island/page`, `page=focus`. |
| L015, L056, L081 | Agents/Assistant fixture | static | Labelled assistant fixture only; never provider execution or a canonical island tab. |
| L069, L070 | Agents/Assistant canonical tabs | remove | The extension has no canonical Agents or Assistant chat tab. |
| L016, L038, L058, L067, L082 | Alerts/Message/Notifications | source-fixture | `island/page`, `page=notifications`. |
| L017, L053, L146 | Version/release links | web | Replace stale 1.8.0 text/target with factual 1.9.0 in landing-parity. |
| L018, L143 | Get Notchfolk | web | Real `#install`. |
| L019, L029 | Download/More disclosure | local | Native `aria-expanded` and `aria-controls`. |
| L020 | See it in action | web | Real `#features`. |
| L022, L062 | Music/Usage demo slots | source-fixture | Independent React context per island. |
| L025, L051, L052 | Provider asks chips | static | Labelled fixture only; no simulated provider answer. |
| L026 | Sing along | source-fixture | Dispatch `media/restore` with `openPage=true`; restore only local playback and open Lyrics. |
| L027, L037 | Meeting chips | source-fixture | Select Calendar fixture day. |
| L028, L030–L036 | System alert chips | static | Labelled alert fixture only; never claim real device/system state. |
| L042 | Record screen chip | remove | Never simulate recording or a privacy indicator. |
| L039, L084 | Reminders | static | Read-only fixture; CRUD outside this plan. |
| L040, L089 | Plan limit/AI usage | static | Read-only fixture; no provider request. |
| L041 | Start a call | source-fixture | Explicitly labelled `call/set-active` demo. |
| L043 | Start focus | source-fixture | Select Timer; only Timer's own control dispatches `timer/toggle`. |
| L044 | Do Not Disturb chip | source-fixture | Select Notifications; DND changes only from its real control. |
| L046–L050 | Provider radios | local | Local provider-label fixture only; no credentials/request. |
| L054 | At rest | local | Explicit compact-frame selection. |
| L057, L088 | Devices | source-fixture | Canonical Devices navigation; internal actions static. |
| L059, L157 | Full changelog | web | Real changelog route. |
| L060–L061 | Comparison radios | local | Explicit comparison state. |
| L063 | Previous | source-fixture | `media/previous`. |
| L064 | Next | source-fixture | `media/next`. |
| L065 | Pause | source-fixture | `media/play-pause` with icon and accessible name. |
| L066 | Music tab | source-fixture | Canonical Music. |
| L068 | Calls tab | source-fixture | First only while local call is active. |
| L071 | Your day | source-fixture | Canonical Home and `DEFAULT_HOME_CARDS`. |
| L078 | Try it live | local | Explicitly open and scroll to associated island. |
| L079 | Music feature | source-fixture | Explicit Music selection. |
| L085 | Calendar feature | source-fixture | Explicit Calendar; delete unsupported Join copy/control. |
| L086, L087 | Clipboard/Files | static | Read-only Shelf; no unasked clipboard read, drag/drop, or phone claim. |
| L090 | Screen time | static | Read-only Apps/Vitals fixture. |
| L091–L122 | Shape/face buttons | remove | No shape-picker interaction or invented `shapes.js` approximations in this plan. |
| L123 | Linux tab | static | Single factual Linux/GNOME label, not a one-item tablist. |
| L124 | Windows tab | remove | Notchfolk 1.9.0 does not ship Windows. |
| L125 | Copy install | web | Clipboard API only from a gesture, with success/failure text. |
| L126 | Debian package | web | Actual v1.9.0 `.deb`. |
| L127 | Fedora package | web | Actual v1.9.0 `.rpm`. |
| L128 | Arch PKGBUILD | web | Canonical `packaging/aur`; do not claim external AUR publication. |
| L129, L155 | Installation guide | web | Canonical `docs/install.md`. |
| L130, L161 | Issues | web | Canonical issue tracker. |
| L131–L135, L137–L139, L141–L142 | FAQ buttons | local | Native disclosure with `aria-expanded`, `aria-controls`, stable layout, factual answers. |
| L140, L158, L163 | Privacy/Security | web | Canonical `SECURITY.md` section/file. |
| L145 | Footer home | web | Real route. |
| L149–L154 | Footer fragments | web | Real `#demo`, `#new`, `#features`, `#assistant`, `#pages`, `#install`. |
| L156 | Releases | web | Canonical releases page. |
| L159 | D-Bus API link | web | Canonical `docs/dbus-api.md`; demo never calls D-Bus. |
| L162 | Contributing | web | Canonical `CONTRIBUTING.md`. |
| L164 | Credits | remove | Remove until a canonical Notchfolk credits destination exists. |

Add renderer rows with the same columns:

| ID | Control | Disposition | Acceptance |
|---|---|---|---|
| R-water | Drink/Settings | remove | Read-only fixture; no daemon/Settings action. |
| R-timer | Reset/Start/More/steppers/presets/switches | source-fixture | Task 6 canonical limits and transitions. |
| R-phone | QR/Ring/Send clipboard | remove | Replace random QR with `Phone pairing requires GNOME`. |
| R-devices | Ring/Send clipboard | remove | Read-only device/battery fixture. |
| R-notifications | DND/Clear/dismiss/drag/swipe | source-fixture | Task 8; row and app-action activation `disabled-gnome`. |
| R-tasks | Add/Edit/Remove/toggle | remove | Read-only Reminders. |
| R-calendar | Month/day/Today/World/own-event form | source-fixture | Task 9; desktop read-only and no Join. |
| R-music, R-lyrics | Transport/modes/seek/choose/dismiss/output/lines | source-fixture | Task 5 local fixtures only. |
| R-usage | Provider dots | static | Read-only selected markers, not buttons. |
| R-call | Mute | source-fixture | Mic/mic-off icon and Mute/Muted text. |
| R-call | Open call | disabled-gnome | Dim in place with `Open call requires GNOME`. |
| R-call | Speaker/Camera/End | remove | absent from `pages/call.js`. |
| R-shelf | Tabs/search/filter/send | remove | Read-only Shelf; no clipboard/sharing claim. |
| R-terminal | Open terminal | disabled-gnome | Dim in place with `Open terminal requires GNOME`. |
| R-calories | Remove/Add/form | remove | Read-only intake fixture. |
| R-camera | Thumb/shutter/record/timer | remove | Show `Camera controls require GNOME`; no simulation. |
| R-agents | New chat/History/Ask/Run/Deny | remove | Static labelled conversation; no command/provider execution. |

Set the test script to:

```json
"test": "node --experimental-default-type=module --test tests/*.test.mjs"
```

Do not run an install or edit the lockfile: lockfile v3 does not record `scripts`, and this task changes no dependency. Verify `git diff -- site/package-lock.json` is empty.

- [ ] **Step 4: Run tests**

Run: `node --experimental-default-type=module --test site/tests/controlInventory.test.mjs && npm --prefix site test`
Expected: PASS; IDs 1–164 and every renderer row have exactly one disposition.

- [ ] **Step 5: Commit and checkpoint**

```bash
git add docs/island/demo/control-inventory.md site/tests/controlInventory.test.mjs site/package.json site/tests/config.test.mjs
git commit -m "test(site): inventory island runtime controls"
git push -u origin vibe/next-site-rebuild-289acc
```

Stop for review.

### Task 2: Serve every canonical asset in development and export

**Files:**
- Create: `site/tests/assets.test.mjs`
- Modify: `site/asset-manifest.mjs`, `site/scripts/export.mjs`, `site/tests/export.test.mjs`, `site/tests/config.test.mjs`, `site/package.json`, `site/.gitignore`

- [ ] **Step 1: Write failing manifest/mirror tests**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assetManifest} from '../asset-manifest.mjs';
import {prepareAssets} from '../scripts/export.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const required = [
  'icons/notchfolk-music.svg', 'icons/notchfolk-play-symbolic.svg',
  'icons/notchfolk-mic-off-symbolic.svg', 'icons/notchfolk-bell-off.svg',
  'icons/notchfolk-lyrics-fill.svg', 'icons/notchfolk-output-fill.svg',
  'icons/notchfolk-pin-fill.svg', 'icons/notchfolk-search.svg',
  'icons/notchfolk-water.svg', 'icons/notchfolk-sun-symbolic.svg',
  'icons/notchfolk-cloud-symbolic.svg', 'icons/notchfolk-moon.svg',
  'covers/bleachers.png', 'covers/avatar.png',
];

test('manifest contains unique canonical runtime assets and no reference captures', () => {
  const names = assetManifest.map(entry => entry.name);
  assert.equal(new Set(names).size, names.length);
  for (const name of required) assert.ok(names.includes(name), name);
  for (const entry of assetManifest) {
    assert.ok(!entry.source.startsWith('refs/'));
    assert.ok(existsSync(path.join(repo, entry.source)), entry.source);
  }
});

test('development mirror removes stale generated files and copies canonical bytes', () => {
  const out = mkdtempSync(path.join(tmpdir(), 'notchfolk-assets-'));
  const media = path.join(out, '_next', 'static', 'media');
  mkdirSync(media, {recursive: true});
  writeFileSync(path.join(media, 'stale.svg'), 'stale');
  prepareAssets(out);
  assert.equal(existsSync(path.join(media, 'stale.svg')), false);
  assert.equal(readFileSync(path.join(media, 'icons/notchfolk-music.svg'), 'utf8'),
    readFileSync(path.join(repo, 'docs/icons/notchfolk-music.svg'), 'utf8'));
  assert.deepEqual(JSON.parse(readFileSync(path.join(media, 'manifest.json'), 'utf8')),
    assetManifest.map(({name, source}) => ({name, source})));
  const fresh = mkdtempSync(path.join(tmpdir(), 'notchfolk-assets-fresh-'));
  assert.doesNotThrow(() => prepareAssets(fresh));
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --experimental-default-type=module --test site/tests/assets.test.mjs`
Expected: FAIL for missing entries and missing `prepareAssets`.

- [ ] **Step 3: Implement manifest and safe mirror**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

const docsIcon = name => ({name: `icons/${name}`, source: `docs/icons/${name}`});
const extensionIcon = name => ({name: `icons/${name}`, source: `gnome-extension/icons/${name}`});
const docsCover = name => ({name: `covers/${name}`, source: `docs/covers/${name}`});
const webIcons = [
  'notchfolk-apps.svg', 'notchfolk-backward-symbolic.svg', 'notchfolk-bell.svg',
  'notchfolk-camera.svg', 'notchfolk-check-symbolic.svg',
  'notchfolk-chevron-down-symbolic.svg', 'notchfolk-chevron-left-symbolic.svg',
  'notchfolk-chevron-right-symbolic.svg', 'notchfolk-claude.svg',
  'notchfolk-close-symbolic.svg', 'notchfolk-cloud-symbolic.svg', 'notchfolk-flame.svg',
  'notchfolk-forward-symbolic.svg', 'notchfolk-lyrics.svg', 'notchfolk-mic-symbolic.svg',
  'notchfolk-minus-symbolic.svg', 'notchfolk-moon.svg', 'notchfolk-music.svg',
  'notchfolk-output.svg', 'notchfolk-pause-symbolic.svg', 'notchfolk-phone-symbolic.svg',
  'notchfolk-phone.svg', 'notchfolk-play-symbolic.svg', 'notchfolk-plus-symbolic.svg',
  'notchfolk-prayer.svg', 'notchfolk-reset.svg', 'notchfolk-router.svg',
  'notchfolk-settings.svg', 'notchfolk-shelf.svg', 'notchfolk-speaker-2-symbolic.svg',
  'notchfolk-sun-symbolic.svg', 'notchfolk-terminal-symbolic.svg', 'notchfolk-terminal.svg',
  'notchfolk-text.svg', 'notchfolk-timer.svg', 'notchfolk-video-symbolic.svg',
  'notchfolk-water-blue.svg', 'notchfolk-water-fill.svg', 'notchfolk-weather.svg',
  'notchfolk-wifi-symbolic.svg',
];

export const assetManifest = [
  {name: 'icon.svg', source: 'docs/icon.svg'},
  {name: 'fonts/InterVariable.ttf', source: 'data/fonts/InterVariable.ttf'},
  {name: 'fonts/Inter-LICENSE.txt', source: 'data/fonts/Inter-LICENSE.txt'},
  ...webIcons.map(docsIcon),
  ...[
    'notchfolk-bell-off.svg', 'notchfolk-clock-symbolic.svg',
    'notchfolk-lyrics-fill.svg', 'notchfolk-output-fill.svg', 'notchfolk-mic-off-symbolic.svg',
    'notchfolk-open-symbolic.svg', 'notchfolk-pin-fill.svg', 'notchfolk-search.svg',
    'notchfolk-water.svg',
  ].map(extensionIcon),
  docsCover('avatar.png'),
  docsCover('bleachers.png'),
];
```

If a listed web icon exists only in `gnome-extension/icons`, move that exact entry to the extension list; do not create a variant. Export the existing `copyManifestAssets(outDir)` and add:

```js
export function prepareAssets(outDir) {
  const root = path.resolve(outDir);
  const mediaRoot = path.join(root, '_next', 'static', 'media');
  const relative = path.relative(root, mediaRoot);
  if (relative !== path.join('_next', 'static', 'media')) {
    throw new Error(`Refusing asset output: ${mediaRoot}`);
  }
  if (existsSync(mediaRoot)) rmSync(mediaRoot, {recursive: true, force: false});
  copyManifestAssets(root);
}
```

Keep `mediaDestination`'s existing absolute/`..` rejection for every manifest name and the existing canonical-source realpath checks. Add idempotent development cleanup:

```js
export function cleanDevelopmentAssets(outDir) {
  const root = path.resolve(outDir);
  const generatedRoot = path.join(root, '_next');
  const relative = path.relative(root, generatedRoot);
  if (relative !== '_next') {
    throw new Error(`Refusing development output: ${generatedRoot}`);
  }
  if (existsSync(generatedRoot)) {
    rmSync(generatedRoot, { recursive: true, force: false });
  }
}
```

Add CLI `--prepare-dev` calling `prepareAssets(path.join(siteRoot, 'public'))`, `--clean-dev` calling `cleanDevelopmentAssets` on the same directory, and `--assets` calling `copyManifestAssets(path.join(siteRoot, 'out'))`; retain `--clean` and `--export`. Add inline scripts, with no pre/post scripts:

```json
"dev": "node scripts/export.mjs --prepare-dev && next dev",
"build": "node scripts/export.mjs --clean-dev && next build && node scripts/export.mjs --assets"
```

Add `public/_next/static/media/` to `site/.gitignore`. Update config/export tests for these exact commands and path rejection.

- [ ] **Step 4: Run tests and loopback development smoke**

```bash
node --experimental-default-type=module --test site/tests/assets.test.mjs site/tests/export.test.mjs site/tests/config.test.mjs
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
npm --prefix site run build
test -f site/out/_next/static/media/icons/notchfolk-music.svg
test -f site/out/_next/static/media/covers/bleachers.png
test -f site/out/_next/static/media/manifest.json
test ! -e site/public/_next
(cd site && exec setsid npm run dev -- --hostname 127.0.0.1 --port 8766) >/tmp/notchfolk-island-dev.log 2>&1 &
pid=$!
trap 'kill -TERM -- "-$pid" 2>/dev/null || true' EXIT
for i in $(seq 1 60); do curl -fsS http://127.0.0.1:8766/notchfolk/ >/dev/null 2>&1 && break; sleep 1; done
curl -fsS http://127.0.0.1:8766/notchfolk/_next/static/media/icons/notchfolk-music.svg >/dev/null
curl -fsS http://127.0.0.1:8766/notchfolk/_next/static/media/covers/bleachers.png >/dev/null
curl -fsS http://127.0.0.1:8766/notchfolk/_next/static/media/fonts/InterVariable.ttf >/dev/null
curl -fsS http://127.0.0.1:8766/notchfolk/_next/static/media/manifest.json >/dev/null
test "$(curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:8766/_next/static/media/icons/notchfolk-music.svg)" = 404
kill -TERM -- "-$pid" 2>/dev/null || true
wait "$pid" 2>/dev/null || true
trap - EXIT
node site/scripts/export.mjs --clean-dev
test ! -e site/public/_next
```

Expected: tests, lint, typecheck, and build pass; the page and four prefixed assets return 200; the unprefixed asset returns 404; `/proc/net/tcp*` shows no remaining listener. Do not run the primary-worktree export or overwrite `docs/index.html`.

- [ ] **Step 5: Commit and checkpoint**

```bash
git add docs/plans/2026-12-23-island-runtime.md site/asset-manifest.mjs site/scripts/export.mjs site/tests/assets.test.mjs site/tests/export.test.mjs site/tests/config.test.mjs site/package.json site/.gitignore
git diff --cached --check
git commit -m "feat(site): serve canonical island assets"
git push -u origin vibe/next-site-rebuild-289acc
```

Generated `public` files must be absent. Stop for review.

### Task 3: Add canonical page mapping, fixtures, and isolated stores

**Files:**
- Create: `docs/island/demo/fixtures.js`, `pages.js`, `store.js`, `runtime.js`, `clock.js`, `site/tests/demoStore.test.mjs`

- [ ] **Step 1: Write failing navigation/isolation tests**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_ORDER} from '../../gnome-extension/src/pageOrder.js';
import {availablePages, rendererForPage} from '../../docs/island/demo/pages.js';
import {createIslandStore} from '../../docs/island/demo/store.js';
import {FIXTURE_NOW_MS} from '../../docs/island/demo/fixtures.js';

test('every canonical page has a renderer', () => {
  for (const page of DEFAULT_ORDER) assert.equal(typeof rendererForPage(page), 'string', page);
  const store = createIslandStore();
  assert.equal(availablePages(store.getState()).includes('call'), false);
});

test('two islands do not share navigation and reload creates fresh fixtures', () => {
  const first = createIslandStore();
  const second = createIslandStore();
  first.dispatch({type: 'island/page', page: 'focus', nowMs: FIXTURE_NOW_MS});
  assert.equal(first.getState().page, 'focus');
  assert.equal(second.getState().page, 'music');
  const reloaded = createIslandStore();
  assert.deepEqual(reloaded.getState(), second.getState());
  assert.notEqual(reloaded.getState(), second.getState());
});

test('unknown pages are rejected without notifying subscribers', () => {
  const store = createIslandStore();
  const before = store.getState();
  let calls = 0;
  store.subscribe(() => { calls += 1; });
  store.dispatch({type: 'island/page', page: 'agents', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState(), before);
  assert.equal(calls, 0);
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --experimental-default-type=module --test site/tests/demoStore.test.mjs`
Expected: FAIL because the modules are absent.

- [ ] **Step 3: Implement the minimal navigation slice**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {DEFAULT_ORDER} from '../../../gnome-extension/src/pageOrder.js';

export const RENDERER_FOR_PAGE = Object.freeze({
  home: 'home', music: 'music', notifications: 'notifications', focus: 'timer',
  reminders: 'tasks', shelf: 'shelf', terminal: 'terminal', calendar: 'calendar',
  calories: 'calories', water: 'water', prayer: 'prayer', weather: 'weather',
  usage: 'usage', router: 'router', apps: 'apps', phone: 'phone', devices: 'devices',
  vitals: 'vitals', camera: 'camera', call: 'call',
});

export function rendererForPage(page) { return RENDERER_FOR_PAGE[page] ?? null; }
export function canonicalPage(renderer) {
  if (renderer === 'lyrics') return 'music';
  if (renderer === 'clips' || renderer === 'files') return 'shelf';
  return Object.keys(RENDERER_FOR_PAGE).find(page => RENDERER_FOR_PAGE[page] === renderer) ?? 'music';
}
export function availablePages(state) {
  const pages = DEFAULT_ORDER.filter(page => rendererForPage(page) && !(page === 'music' && state.media.dismissed));
  return state.call.active ? ['call', ...pages] : pages;
}
```

`fixtures.js` exports `FIXTURE_NOW_MS = new Date(2026, 11, 23, 10, 0, 0).getTime()` and `createInitialState(overrides = {})`. It returns `nowMs`, `open: true`, `page: 'music'`, and complete media/timer/call/notifications/calendar domains. Merge each domain one level deep. Use two local tracks with positive lengths, one canonical cover, sorted timed lyrics, default Rust timer config, three urgency-varied notifications in fixture order, two World Clock cities, and distinct own/desktop events. The WhatsApp fixture derives its service with `serviceOf` and has `startedAtMs = FIXTURE_NOW_MS - 252_000` even while inactive. Calendar starts with `monthMs = new Date(2026, 11, 1).getTime()`, `selectedDay = '2026-12-23'`, a positive `nextEventId`, and fixture cities using valid IANA zones. Initial Media is `Paused` in this navigation-only slice; Task 5 makes the published interactive fixture `Playing` and adds its clock. No credentials, tokens, real pairing codes, or private data are allowed.

`store.js` implements:

```js
export function createIslandStore(overrides = {}) {
  let state = createInitialState(overrides);
  const listeners = new Set();
  return {
    getState: () => state,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    dispatch(action) {
      const next = reduceIsland(state, action);
      if (next === state) return state;
      state = next;
      for (const listener of [...listeners]) listener();
      return state;
    },
  };
}
```

`reduceIsland` now implements only `island/open`, `island/close`, and `island/page`; unknown actions return identical state. `island/page` accepts only `availablePages(state)`, sets `open: true`, and resets Timer `more` when leaving Focus. Every accepted action with finite `action.nowMs` also updates top-level `nowMs`; `runtime/tick` is the clock action used for domain catch-up. Every store/domain function is immutable: it returns a new changed object or the identical input object, never a mutation. Domain tasks add their reducers and `runtime/tick` behavior without duplication.

`runtime.js` exports `createDemoContext({initialState = {}, assetUrl = name => name, now = Date.now, guardControls = false} = {})`, returning closed-over `getState`, `subscribe`, `dispatch`, `assetUrl`, `connectClock`, and the `guardControls` flag. Dispatch adds `nowMs: action.nowMs ?? now()` and persists nothing. `clock.js` implements the real timeout/IntersectionObserver/`document.visibilitychange` scheduler and cleanup now; `nextClockDelay(state, page, nowMs)` returns null for pages that have no active timed domain in this slice. Task 5 adds Media deadlines, Task 6 Timer, Task 7 Call, Task 8 notification removals, and Task 9 World Clocks.

- [ ] **Step 4: Run focused and canonical tests**

```bash
node --experimental-default-type=module --test site/tests/demoStore.test.mjs
npm --prefix site test
node --experimental-default-type=module --test tests/extension/pageOrder.test.js tests/extension/homeRules.test.js
```

The named Home, page-order, notification, and calendar test files are present in `tests/extension`; run them exactly as written.

- [ ] **Step 5: Commit and checkpoint**

```bash
git add docs/island/demo/fixtures.js docs/island/demo/pages.js docs/island/demo/store.js docs/island/demo/runtime.js docs/island/demo/clock.js site/tests/demoStore.test.mjs
git commit -m "feat(site): isolate island demo state"
git push -u origin vibe/next-site-rebuild-289acc
```

Stop for review.

### Task 4: Make vanilla mounting single-run, asset-aware, and disposable

**Files:**
- Create: `docs/island/demo/actions.js`, `assets.js`, `site/tests/rendererLifecycle.test.mjs`
- Modify: `docs/island/real.js`, `docs/island/island.js`

- [ ] **Step 1: Write failing lifecycle/action tests**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {PAGES, mount} from '../../docs/island/real.js';
import {resolveAssetReferences} from '../../docs/island/demo/assets.js';
import {actionFromElement, assertControlMarkup} from '../../docs/island/demo/actions.js';

function context() {
  const listeners = new Set();
  let state = {value: 0};
  return {
    getState: () => state,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    dispatch() { state = {value: state.value + 1}; for (const listener of listeners) listener(); },
    assetUrl: name => `/notchfolk/_next/static/media/${name}`,
    connectClock: () => () => {},
    guardControls: true,
  };
}
const element = () => ({
  innerHTML: '', textContent: '', querySelectorAll: () => [], querySelector: () => null,
  addEventListener() {}, removeEventListener() {},
  replaceChildren() { this.innerHTML = ''; },
});

test('mount runs after once per render and cleanup is idempotent', () => {
  let after = 0;
  let cleaned = 0;
  PAGES.lifecycleTest = {w: 100, h: 100, page: () => ({
    html: '<button data-action="island/open" aria-label="Open">Open</button>',
    after: () => { after += 1; return () => { cleaned += 1; }; },
  })};
  const ctx = context();
  const cleanup = mount(element(), 'lifecycleTest', ctx);
  assert.equal(after, 1);
  ctx.dispatch();
  assert.equal(after, 2);
  assert.equal(cleaned, 1);
  cleanup();
  cleanup();
  assert.equal(cleaned, 2);
  delete PAGES.lifecycleTest;
});

test('a tick uses targeted update instead of replacing focused markup', () => {
  let after = 0;
  let updates = 0;
  PAGES.updateTest = {
    w: 100, h: 100, layout: () => 'same',
    page: () => ({
      html: '<label>Value<input data-action="island/open" aria-label="Value"></label>',
      after: () => { after += 1; return () => {}; },
      update: (el, state) => { updates += 1; el.updatedValue = state.value; },
    }),
  };
  const ctx = context();
  const el = element();
  const cleanup = mount(el, 'updateTest', ctx);
  const markup = el.innerHTML;
  ctx.dispatch();
  assert.equal(updates, 1);
  assert.equal(el.updatedValue, 1);
  assert.equal(el.innerHTML, markup);
  assert.equal(after, 1);
  cleanup();
  delete PAGES.updateTest;
});

test('asset resolution is per context', () => {
  const html = '<img src="icons/notchfolk-music.svg"><img src="covers/bleachers.png">';
  assert.equal(resolveAssetReferences(html, name => `/assets/${name}`),
    '<img src="/assets/icons/notchfolk-music.svg"><img src="/assets/covers/bleachers.png">');
  assert.equal(resolveAssetReferences(html, name => name), html);
});

test('actions use data attributes and dead controls fail closed', () => {
  const action = actionFromElement({dataset: {action: 'timer/step', key: 'focus_minutes', direction: '-1'}}, {nowMs: 10});
  assert.deepEqual(action, {type: 'timer/step', key: 'focus_minutes', direction: -1, nowMs: 10, reducedMotion: false});
  assert.throws(() => assertControlMarkup('<button>Dead</button>'), /Unwired control/);
  assert.doesNotThrow(() => assertControlMarkup('<button data-action="island/open">Open</button>'));
  assert.doesNotThrow(() => assertControlMarkup('<button disabled aria-disabled="true" style="opacity:.45">Open call requires GNOME</button>'));
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --experimental-default-type=module --test site/tests/rendererLifecycle.test.mjs`
Expected: FAIL because helpers are absent and current `mount` returns `undefined` and invokes `after` twice.

- [ ] **Step 3: Implement the additive contract**

Add the SPDX header to `real.js` and these exact imports; do not leave the mount snippet dependent on undeclared globals:

```js
import {assertControlMarkup, bindActions} from './demo/actions.js';
import {resolveAssetReferences} from './demo/assets.js';
import {canonicalPage} from './demo/pages.js';
import {createDemoContext} from './demo/runtime.js';
```

```js
export function resolveAssetReferences(html, assetUrl) {
  return html.replace(/(src=")(icons\/|covers\/)([^"]+)(")/g,
    (_, before, folder, name, after) => `${before}${assetUrl(`${folder}${name}`)}${after}`);
}

export function actionFromElement(element, {nowMs, reducedMotion = false, inputValue} = {}) {
  const {action: type, id, page, mode, key, day, field, preset, direction, value} = element.dataset;
  if (!type) return null;
  const action = {type, nowMs, reducedMotion};
  for (const [name, item] of Object.entries({id, page, mode, key, day, field}))
    if (item !== undefined) action[name] = item;
  if (preset !== undefined) action.preset = Number(preset);
  if (direction !== undefined) action.direction = Number(direction);
  if (inputValue !== undefined) action.value = String(inputValue);
  else if (value !== undefined) action.value = Number(value);
  return action;
}

export function mount(el, name, context = createDemoContext({initialState: {page: canonicalPage(name)}})) {
  const page = PAGES[name];
  if (!page) { el.textContent = `no page: ${name}`; return () => {}; }
  const select = state => page.select ? page.select(state) : state;
  let disposed = false;
  let disposePage = () => {};
  let view = null;
  let hasRendered = false;
  let selected = select(context.getState());
  let layout = page.layout?.(context.getState()) ?? null;
  const render = () => {
    if (disposed) return;
    const focused = typeof document !== 'undefined' && el.contains?.(document.activeElement)
      ? document.activeElement.dataset.focusKey ?? null
      : null;
    disposePage();
    const state = context.getState();
    view = page.page(state, context);
    const resolved = resolveAssetReferences(view.html, context.assetUrl);
    if (context.guardControls) assertControlMarkup(resolved);
    el.innerHTML = `<div class="notchfolk-page" style="width:${page.w}px;height:${page.h}px">${resolved}</div>`;
    selected = select(state);
    layout = page.layout?.(state) ?? null;
    disposePage = view.after?.(el, context) ?? (() => {});
    if (hasRendered) {
      const target = [...el.querySelectorAll('[data-focus-key]')].find(node => node.dataset.focusKey === focused)
        ?? el.querySelector('[data-autofocus]');
      target?.focus({preventScroll: true});
    }
    hasRendered = true;
  };
  const update = () => {
    if (disposed) return;
    const state = context.getState();
    const nextSelected = select(state);
    const nextLayout = page.layout?.(state) ?? null;
    if (nextLayout !== layout || (nextSelected !== selected && !view?.update)) {
      render();
    } else if (nextSelected !== selected) {
      view.update(el, state, context);
      selected = nextSelected;
      layout = nextLayout;
    }
  };
  const unsubscribe = context.subscribe(update);
  const disconnectClock = context.connectClock(el, canonicalPage(name));
  const disposeActions = bindActions(el, context);
  render();
  return () => {
    if (disposed) return;
    disposed = true;
    unsubscribe();
    disconnectClock();
    disposeActions();
    disposePage();
    disposePage = () => {};
    el.replaceChildren();
  };
}
```

Page definitions may declare `select(state)` and `layout(state)`; page results may declare `update(el, state, context)`. Initial mount and every layout change perform a full render and run `after` exactly once for that render. Before a structural render, capture the focused control's explicit `data-focus-key`; afterward, focus the same key with `preventScroll: true`, or the new page's declared `data-autofocus` target when the old control no longer exists. More/Back/Done and Calendar form targets declare those keys so keyboard focus follows the source instead of dropping to the document. A normal state/tick change calls `update` instead of replacing `innerHTML` whenever the current result provides it; without `update`, the legacy full-render behavior remains. Thus timer/media ticks, draft typing, range drags, and notification pointer capture do not lose focused nodes. `update` changes text, attributes, classes, canvas pixels, or guarded fragments only—it installs no listeners and returns no cleanup. Any fragment containing controls/assets passes through `assertControlMarkup` and `resolveAssetReferences` before insertion. Static pages declare `select: () => null` in Task 10 so unrelated island actions do not render them.

Implement `assertControlMarkup` with Node-built-in regular expressions, not `DOMParser` or a new dependency: tokenize opening `button`, `a`, `input`, `select`, `textarea` tags and any tag whose class contains `st-button`; parse quoted attributes; reject an enabled control without a known `data-action`, a real anchor without `href`, or any control without an accessible name from `aria-label`, associated label text, or nonempty text. Native `disabled` or `aria-disabled="true"` is allowed only with dimmed styling. `MARKUP_ACTIONS` starts with `island/open`, `island/close`, and `island/page`; each domain task adds its own actions before introducing their markup, Task 7 adds `call/set-active`, and `runtime/tick` is never a markup action.

The guard is opt-in through Task 9 so legacy pages that have not yet received their Task 10 disposition do not crash at intermediate checkpoints. Task 4's test context enables it explicitly.

`actions.js` exports `bindActions(el, context) → cleanup`. It installs only root-scoped `click`, `input`, `change`, and `submit` listeners selected by `data-event` (default `click` for buttons, `input` for text, `change` for range/form). It prevents default only for handled actions, reads reduced motion at dispatch time, and removes all listeners in the returned cleanup; `mount` calls that cleanup before `disposePage`. Dynamic icons call `context.assetUrl`; no module-global current context is allowed.

In `island.js`, keep `WeakMap` root → context and root → cleanup. Run previous cleanup before every legacy render; use a generation counter after dynamic imports so a stale promise cannot mount into a detached element. Pass the persistent context to `mount`. Clear legacy cycle intervals and disconnect `ResizeObserver` when removed/offscreen. Do not import `wire.js` or its document-global click handlers into React.

- [ ] **Step 4: Run regressions**

```bash
node --experimental-default-type=module --test site/tests/rendererLifecycle.test.mjs
npm --prefix site test
node --experimental-default-type=module --test tests/extension/*.test.js
npx eslint docs/island/real.js docs/island/island.js docs/island/demo/*.js
```

Expected: PASS. Do not regenerate or edit production `docs/index.html`.

- [ ] **Step 5: Commit and checkpoint**

```bash
git add docs/island/real.js docs/island/island.js docs/island/demo/actions.js docs/island/demo/assets.js site/tests/rendererLifecycle.test.mjs
git commit -m "fix(site): clean up vanilla island mounts"
git push -u origin vibe/next-site-rebuild-289acc
```

Stop for review.

### Task 5: Implement Music, Lyrics, and output fixtures

**Files:**
- Create: `gnome-extension/src/playbackRules.js`, `docs/island/demo/media.js`, `tests/extension/playbackRules.test.js`, `site/tests/mediaDemo.test.mjs`
- Modify: `gnome-extension/src/playback.js`, `docs/island/demo/fixtures.js`, `store.js`, `clock.js`, `actions.js`, `docs/island/real.js`, `site/asset-manifest.mjs`

- [ ] **Step 1: Write failing canonical playback and media tests**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {positionMsAt, lineIndexAt, msUntilLineAt, msUntilSecondTurnsAt} from '../../gnome-extension/src/playbackRules.js';
import {createIslandStore} from '../../docs/island/demo/store.js';
import {availablePages} from '../../docs/island/demo/pages.js';
import {mediaView} from '../../docs/island/demo/media.js';
import {nextClockDelay} from '../../docs/island/demo/clock.js';
import {FIXTURE_NOW_MS} from '../../docs/island/demo/fixtures.js';

test('playback position is rate aware, clamped, and explicit about time', () => {
  const sample = {available: true, status: 'Playing', position_us: 10_000_000,
    length_us: 20_000_000, sampled_at_ms: 1000, rate: 2};
  assert.equal(positionMsAt(sample, 3000), 14_000);
  assert.equal(positionMsAt({...sample, position_us: 19_000_000}, 3000), 20_000);
  assert.equal(positionMsAt({...sample, status: 'Paused'}, 3000), 10_000);
});

test('lyric search and deadlines use the same sample', () => {
  const lines = [{time_ms: 0}, {time_ms: 1000}, {time_ms: 5000}];
  assert.equal(lineIndexAt(lines, 1000), 1);
  assert.equal(lineIndexAt(lines, -1), -1);
  const sample = {available: true, status: 'Playing', position_us: 0,
    length_us: 10_000_000, sampled_at_ms: 0, rate: 1};
  assert.equal(msUntilLineAt(sample, lines, 0, 0), 1000);
  assert.equal(msUntilSecondTurnsAt(sample, 0), 1000);
});

test('transport, seek, modes, and paused dismiss are local transitions', () => {
  const store = createIslandStore();
  store.dispatch({type: 'media/play-pause', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.status, 'Paused');
  store.dispatch({type: 'media/seek', value: 0.5, nowMs: FIXTURE_NOW_MS});
  assert.equal(mediaView(store.getState(), FIXTURE_NOW_MS).positionMs,
    store.getState().media.tracks[0].lengthMs / 2);
  store.dispatch({type: 'media/mode', mode: 'lyrics', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.mode, 'lyrics');
  store.dispatch({type: 'media/mode', mode: 'lyrics', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.mode, 'player');
  store.dispatch({type: 'media/dismiss', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.dismissed, true);
  assert.equal(availablePages(store.getState()).includes('music'), false);
  assert.equal(store.getState().page, 'home');
  store.dispatch({type: 'media/restore', openPage: true, nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.dismissed, false);
  assert.equal(store.getState().media.status, 'Playing');
  assert.equal(store.getState().media.mode, 'lyrics');
  assert.equal(store.getState().page, 'music');
});

test('music uses the source 250 ms refresh and lyric deadline', () => {
  const store = createIslandStore({media: {status: 'Playing'}});
  assert.ok(nextClockDelay(store.getState(), 'music', FIXTURE_NOW_MS) <= 250);
  store.dispatch({type: 'media/mode', mode: 'lyrics', nowMs: FIXTURE_NOW_MS});
  assert.ok(nextClockDelay(store.getState(), 'music', FIXTURE_NOW_MS) <= 250);
  store.dispatch({type: 'media/play-pause', nowMs: FIXTURE_NOW_MS});
  assert.equal(nextClockDelay(store.getState(), 'music', FIXTURE_NOW_MS), null);
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --experimental-default-type=module --test tests/extension/playbackRules.test.js site/tests/mediaDemo.test.mjs`
Expected: FAIL because the extraction and reducer are absent.

- [ ] **Step 3: Extract pure helpers without changing extension behavior**

Move `rateOf`, position/length, lyric search, and deadline calculations into `playbackRules.js` with these exact signatures:

```js
export function positionMsAt(nowPlaying, atMs)
export function lengthMs(nowPlaying)
export function lineIndexAt(lines, position)
export function msUntilLineAt(nowPlaying, lines, index, atMs)
export function msUntilSecondTurnsAt(nowPlaying, atMs)
```

`positionMsAt` performs the existing sample/rate/clamp calculation with `atMs`; deadline helpers call it with the same `atMs`. Preserve the existing `playback.js` API as wrappers:

```js
export function positionMs(nowPlaying) { return positionMsAt(nowPlaying, nowMs()); }
export function msUntilLine(nowPlaying, lines, index) { return msUntilLineAt(nowPlaying, lines, index, nowMs()); }
export function msUntilSecondTurns(nowPlaying) { return msUntilSecondTurnsAt(nowPlaying, nowMs()); }
export {lengthMs, lineIndexAt} from './playbackRules.js';
```

Add `tests/extension/playbackRules.test.js` with the pure examples above plus zero/negative rate, unknown length, before-first-line, and paused-sample cases. Run the full extension suite to prove current callers are unchanged.

- [ ] **Step 4: Implement media reducer, adapter, renderer, and clock**

`media.js` exports `reduceMedia(media, action)`, `mediaSample(state, nowMs)`, and `mediaView(state, nowMs)`. The sample adapts fixture fields to daemon names (`position_us`, `length_us`, `sampled_at_ms`, `rate`, `status`, `available`, lyric `time_ms`) so canonical helpers are called directly. `mediaView` returns track, position, length, active lyric index, mode, volume/output, and transport state.

Implement and compose exactly:

- `media/play-pause`: materialize current position before changing status; paused → playing clears `dismissed`.
- `media/previous`, `media/next`: wrap fixture track index, seek to zero, preserve transport status, reset `sampledAtMs`.
- `media/seek`: clamp value 0..1 and set `positionMs = fraction * lengthMs`.
- `media/mode`: `player`, `lyrics`, or `audio`; selecting the active non-player mode returns to `player`.
- `media/toggle-karaoke`, `media/toggle-mute`: boolean toggles.
- `media/set-volume`: clamp 0..1; `media/set-output`: accept only fixture output IDs.
- `media/choose`: accept only fixture track IDs and reset position/sample time.
- `media/dismiss`: only while not `Playing`; when dismissed, Music leaves `availablePages` and a selected Music page returns Home.
- `media/restore`: explicit external scenario action only; clears `dismissed`, sets `Playing` with a fresh sample time, and when `openPage === true` selects Music with `mode: 'lyrics'`. No hidden player control is required to undo Dismiss.
- `media/activate-line`: accept only a current-track lyric timestamp and seek to it.

Change the published fixture to `Playing` now that its clock exists. Replace hardcoded Music/Lyrics values with `mediaView`. The `music` renderer delegates to the Lyrics layout when `media.mode === 'lyrics'` and to the audio layout when it is `audio`, so React can keep one canonical Music mount; direct legacy `lyrics` mounts remain supported. Both entries declare `layout: state => state.media.mode + ':' + state.media.dismissed` for structural mode changes and `update` for position, times, scrubber, transport icon/name, active lyric, volume/output, and disabled state without replacing the focused node. Every enabled control gets `data-action`; use outline/fill lyrics and output icons plus `aria-pressed`, play/pause icons, and Dismiss only while paused with accessible name `Hide until it plays again`. Audio mode contains a local range, mute button, and fixture output choices. Lyric lines are keyboard-accessible buttons dispatching `media/activate-line`. No LRCLIB, cover, player, or output request occurs.

For `music`, `nextClockDelay` returns null unless Playing; otherwise it uses `Math.min(250, Math.ceil(msUntilSecondTurnsAt(...)) + 2)` and, in Lyrics mode, also `msUntilLineAt(...) + 30`. A due deadline returns 0 for one catch-up, never a tight repeating interval. `connectClock` clears its timeout when closed, offscreen, or `document.hidden`, and dispatches one catch-up `runtime/tick` when visibility returns.

- [ ] **Step 5: Run verification and commit**

```bash
node --experimental-default-type=module --test tests/extension/playbackRules.test.js site/tests/mediaDemo.test.mjs
node --experimental-default-type=module --test tests/extension/*.test.js
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
git diff --check
git add gnome-extension/src/playback.js gnome-extension/src/playbackRules.js tests/extension/playbackRules.test.js docs/island/demo/media.js docs/island/demo/fixtures.js docs/island/demo/store.js docs/island/demo/clock.js docs/island/demo/actions.js docs/island/real.js site/tests/mediaDemo.test.mjs site/asset-manifest.mjs
git commit -m "feat(site): add local music and lyrics runtime"
git push -u origin vibe/next-site-rebuild-289acc
```

Stop for review.

### Task 6: Port the Pomodoro contract and Timer controls

**Files:**
- Create: `docs/island/demo/timer.js`, `site/tests/timerDemo.test.mjs`
- Modify: `docs/island/demo/store.js`, `clock.js`, `actions.js`, `docs/island/real.js`

- [ ] **Step 1: Write failing Rust-vector tests**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {LENGTHS, PRESETS, stepped, typedMinutes} from '../../gnome-extension/src/timerRules.js';
import {createTimer, startTimer, pauseTimer, tickTimer, skipTimer, setTimerConfig, timerView, restoreTimer} from '../../docs/island/demo/timer.js';

const MINUTE = 60_000;
const quick = {focus_minutes: 2, short_break_minutes: 1, long_break_minutes: 3,
  sessions_before_long_break: 2, auto_start_breaks: true, auto_start_focus: true, auto_focus_settled: true};

test('the Rust quick-config sequence is identical', () => {
  let timer = startTimer(createTimer(quick), 0);
  const phases = [];
  for (const at of [2 * MINUTE, 3 * MINUTE, 5 * MINUTE, 8 * MINUTE]) {
    timer = tickTimer(timer, at).timer;
    phases.push(timer.phase);
  }
  assert.deepEqual(phases, ['short_break', 'focus', 'long_break', 'focus']);
  assert.equal(timer.completed_sessions, 0);
});

test('pause, deadline, fixed duration, skip, and auto-start-off match Rust', () => {
  let timer = startTimer(createTimer(quick), 0);
  assert.equal(tickTimer(timer, 119_999).transition, null);
  timer = pauseTimer(timer, 30_000);
  assert.equal(timerView(timer, 30_000).remaining_ms, 90_000);
  assert.equal(tickTimer(timer, 119_999).transition, null);
  timer = startTimer(timer, 120_000);
  timer = setTimerConfig(timer, {...quick, focus_minutes: 99});
  assert.equal(timer.duration_ms, 120_000);
  const skipped = skipTimer(timer, 130_000);
  assert.equal(skipped.timer.completed_sessions, 0);
  assert.equal(skipped.timer.phase, 'short_break');

  let manual = startTimer(createTimer({...quick, auto_start_breaks: false}), 0);
  manual = tickTimer(manual, 120_000).timer;
  assert.equal(manual.phase, 'short_break');
  assert.equal(manual.running, false);
  assert.equal(manual.remaining_ms, MINUTE);
  assert.equal(manual.ends_at_ms, null);
});

test('running restore preserves its end and canonical limits remain in force', () => {
  const running = startTimer(createTimer(quick), 100);
  const restored = restoreTimer(quick, running);
  assert.equal(restored.ends_at_ms, running.ends_at_ms);
  assert.equal(stepped(LENGTHS[0], 180, 1), 180);
  assert.equal(stepped(LENGTHS[1], 1, -1), 1);
  assert.equal(typedMinutes('4m', 1, 180), null);
  assert.deepEqual(PRESETS.map(preset => [preset.focus_minutes, preset.short_break_minutes]),
    [[25, 5], [50, 10], [90, 15]]);
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --experimental-default-type=module --test site/tests/timerDemo.test.mjs`
Expected: FAIL because `timer.js` is absent.

- [ ] **Step 3: Implement the pure Rust mirror**

Use snake_case fields matching `PomodoroView`/`TimerState`: `phase`, `running`, `ends_at_ms`, `started_at_ms`, `remaining_ms`, `duration_ms`, `completed_sessions`, plus `config` and UI-only `more`. Export:

```js
export function createTimer(config)
export function restoreTimer(config, state)
export function timerView(timer, nowMs)
export function startTimer(timer, nowMs)
export function pauseTimer(timer, nowMs)
export function stopTimer(timer)
export function skipTimer(timer, nowMs)
export function tickTimer(timer, nowMs)
export function setTimerConfig(timer, config)
```

Start enters Focus from Idle or resumes with `ends_at_ms = nowMs + remaining_ms`. Pause freezes remaining time. Stop preserves config and returns Idle. Config changes affect only future phases. Advance increments completed sessions only for naturally completed Focus, chooses Long break on completed-session multiples, resets count after Long break, and applies both auto-start flags. Skipped Focus does not increment. `tickTimer` returns `{timer, transition}` and advances at most one phase per call. Restore preserves a running deadline and clamps paused remaining time to a saved positive duration.

Compose `timer/toggle`, `timer/reset`, `timer/more`, `timer/step`, `timer/preset`, `timer/set-length`, and `timer/set-switch`. Steps/typed values reuse `LENGTHS`, `stepped`, `canStep`, `heldNow`, and `typedMinutes`; presets reuse `PRESETS` and `presetOf`. Non-idle phases lock held lengths and presets in place. Leaving Focus sets `more: false`.

- [ ] **Step 4: Replace the invented timer UI and add its clock**

Render ring, time, phase, `Round N of M`, dots, note, Reset, Start/Pause/Resume, and More. Reset is disabled but dimmed in place while Idle. More contains Back/Done, 25/5, 50/10, 90/15, Custom, all four `LENGTHS`, and both `SWITCHES`; use `roundOf`, `roundNote`, `leftOf`, and canonical phase colors. Declare `layout: state => String(state.timer.more)`; front/More changes fully render, while `update` changes only ring, time, phase, round, note, icons, values, and disabled/locked attributes on ordinary ticks/config changes. Every state has icon/text/shape, not only color. All controls have explicit actions and accessible names; disabled steppers stay in place.

For `focus`, `nextClockDelay` returns null unless running. It uses source boundary `remaining % 1000 + 15`, capped at time remaining; a due phase returns 0 so `runtime/tick` performs the Rust transition. Hidden/offscreen pages clear the timeout. Reduced motion changes no state-machine timing.

- [ ] **Step 5: Run verification and commit**

```bash
node --experimental-default-type=module --test site/tests/timerDemo.test.mjs
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
git diff --check
git add docs/island/demo/timer.js docs/island/demo/store.js docs/island/demo/clock.js docs/island/demo/actions.js docs/island/real.js site/tests/timerDemo.test.mjs
git commit -m "feat(site): port pomodoro timer runtime"
git push -u origin vibe/next-site-rebuild-289acc
```

Stop for review.

### Task 7: Add Call availability, duration, and honest controls

**Files:**
- Create: `docs/island/demo/call.js`, `site/tests/callDemo.test.mjs`
- Modify: `docs/island/demo/fixtures.js`, `store.js`, `clock.js`, `actions.js`, `pages.js`, `docs/island/real.js`, `site/asset-manifest.mjs`

- [ ] **Step 1: Write failing Call tests**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {createIslandStore} from '../../docs/island/demo/store.js';
import {availablePages} from '../../docs/island/demo/pages.js';
import {callView} from '../../docs/island/demo/call.js';
import {nextClockDelay} from '../../docs/island/demo/clock.js';
import {FIXTURE_NOW_MS} from '../../docs/island/demo/fixtures.js';

test('Call exists first only during the active fixture', () => {
  const store = createIslandStore();
  assert.equal(availablePages(store.getState()).includes('call'), false);
  store.dispatch({type: 'call/set-active', active: true, openPage: true, nowMs: FIXTURE_NOW_MS});
  assert.equal(availablePages(store.getState())[0], 'call');
  assert.equal(store.getState().page, 'call');
  assert.equal(callView(store.getState().call, FIXTURE_NOW_MS).durationMs, 252_000);
  store.dispatch({type: 'call/toggle-mute', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().call.muted, true);
  store.dispatch({type: 'call/set-active', active: false, nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().page, 'home');
});

test('Call uses its own visible second boundary', () => {
  const store = createIslandStore({call: {active: true, startedAtMs: FIXTURE_NOW_MS - 252_000}});
  assert.equal(nextClockDelay(store.getState(), 'call', FIXTURE_NOW_MS), 1010);
  store.dispatch({type: 'call/set-active', active: false, nowMs: FIXTURE_NOW_MS});
  assert.equal(nextClockDelay(store.getState(), 'call', FIXTURE_NOW_MS), null);
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --experimental-default-type=module --test site/tests/callDemo.test.mjs`
Expected: FAIL because the Call reducer/view and deadline are absent.

- [ ] **Step 3: Implement Call state and renderer**

`call.js` exports `reduceCall` and `callView`. `call/set-active` accepts a boolean, sets `startedAtMs = action.nowMs - 252_000` when activating the published fixture, and selects Call only when `openPage === true`. Deactivation while Call is selected returns Home. `call/toggle-mute` works only while active. `callView` returns `durationMs = max(0, nowMs - startedAtMs)` and canonical service from `serviceOf`.

Render only source controls: Mute and Open call. Declare `layout: state => String(state.call.active)` and use `update` for duration, microphone/mic-off icon, `Mute`/`Muted` text, and accessible name so the once-per-second tick does not replace the control. Open call is native-disabled, dimmed in place, with visible/accessibile text `Open call requires GNOME`; preview activation is non-interactive. Delete Speaker, Camera, and End. Add visible `Demo call` label. For active Call, `nextClockDelay` returns `1000 - (elapsedMs % 1000) + 10`; at exactly 252000 ms this is 1010. Inactive or hidden Call returns no deadline.

- [ ] **Step 4: Run verification and commit**

```bash
node --experimental-default-type=module --test site/tests/callDemo.test.mjs site/tests/demoStore.test.mjs
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
git diff --check
git add docs/island/demo/call.js docs/island/demo/fixtures.js docs/island/demo/store.js docs/island/demo/clock.js docs/island/demo/actions.js docs/island/demo/pages.js docs/island/real.js site/tests/callDemo.test.mjs site/asset-manifest.mjs
git commit -m "feat(site): add honest call demo runtime"
git push -u origin vibe/next-site-rebuild-289acc
```

Stop for review.

### Task 8: Implement Notifications without faking app activation

**Files:**
- Create: `docs/island/demo/notifications.js`, `site/tests/notificationsDemo.test.mjs`
- Modify: `docs/island/demo/store.js`, `clock.js`, `actions.js`, `docs/island/real.js`, `site/asset-manifest.mjs`

- [ ] **Step 1: Write failing ordering, timing, and swipe tests**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {listOrder, shownText} from '../../gnome-extension/src/notificationRules.js';
import {createIslandStore} from '../../docs/island/demo/store.js';
import {swipeDisposition} from '../../docs/island/demo/notifications.js';
import {nextClockDelay} from '../../docs/island/demo/clock.js';
import {FIXTURE_NOW_MS} from '../../docs/island/demo/fixtures.js';

test('urgency ordering is stable and text truncation is surrogate safe', () => {
  const rows = [{id: 'low', urgency: 0}, {id: 'normal', urgency: 1}, {id: 'critical', urgency: 3}];
  assert.deepEqual(listOrder(rows).map(row => row.id), ['critical', 'normal', 'low']);
  const text = 'a'.repeat(499) + '😀' + 'tail';
  assert.equal(shownText(text).endsWith('\ud83d'), false);
  assert.ok(shownText(text).length <= 500);
});

test('Clear uses source stagger and reduced motion removes immediately', () => {
  const store = createIslandStore();
  store.dispatch({type: 'notifications/clear', nowMs: FIXTURE_NOW_MS, reducedMotion: false});
  const removals = store.getState().notifications.items.map(item => item.removeAtMs - FIXTURE_NOW_MS);
  assert.deepEqual(removals, [240, 264, 288]);
  assert.ok(nextClockDelay(store.getState(), 'notifications', FIXTURE_NOW_MS) <= 240);
  const many = createIslandStore({notifications: {items: Array.from({length: 8}, (_, id) => ({id}))}});
  many.dispatch({type: 'notifications/clear', nowMs: FIXTURE_NOW_MS, reducedMotion: false});
  assert.equal(many.getState().notifications.items.at(-1).removeAtMs - FIXTURE_NOW_MS, 384);
  const reduced = createIslandStore();
  reduced.dispatch({type: 'notifications/clear', nowMs: FIXTURE_NOW_MS, reducedMotion: true});
  assert.equal(reduced.getState().notifications.items.length, 0);
  reduced.dispatch({type: 'runtime/tick', nowMs: FIXTURE_NOW_MS});
  assert.equal(reduced.getState().notifications.items.length, 0);
});

test('pointer and touch thresholds are distinct and vertical motion is ignored', () => {
  assert.equal(swipeDisposition({pointerType: 'mouse', dx: 9, dy: 0, width: 200}), 'ignore');
  assert.equal(swipeDisposition({pointerType: 'mouse', dx: 99, dy: 0, width: 200}), 'return');
  assert.equal(swipeDisposition({pointerType: 'mouse', dx: 100, dy: 0, width: 200}), 'dismiss');
  assert.equal(swipeDisposition({pointerType: 'touch', dx: 71, dy: 0, width: 200}), 'return');
  assert.equal(swipeDisposition({pointerType: 'touch', dx: 72, dy: 0, width: 200}), 'dismiss');
  assert.equal(swipeDisposition({pointerType: 'touch', dx: 100, dy: 101, width: 200}), 'ignore');
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --experimental-default-type=module --test site/tests/notificationsDemo.test.mjs`
Expected: FAIL because the reducer/timing helpers are absent.

- [ ] **Step 3: Implement reducer and exact interaction rules**

`notifications.js` exports `reduceNotifications(notifications, action)` and `swipeDisposition({pointerType, dx, dy, width})`. Reuse `listOrder`, `shownText`, `urgencyClass`, `urgencyRank`, and `groupCaptions` directly. Export `MAX_ACTIONS = 3`, `LEAVE_MS = 240`, `STAGGER_MS = 24`, `STAGGER_MAX_MS = 144`, `EMPTY_FADE_MS = 180`, `SWIPE_START_PX = 10`, `SWIPE_DISMISS_SHARE = 0.5`, `SWIPE_DISMISS_PX = 72`, `SWIPE_FADE = 0.65`, `SWIPE_CLICK_BLOCK_MS = 50`, and `SWIPE_BACK_MS = 180`; do not use `alertSwipeRules.js`'s separate 0.4 rule.

Implement `notifications/toggle-dnd`, `notifications/clear`, `notifications/dismiss`, and `runtime/tick` removal. Clear marks items with `removeAtMs = now + LEAVE_MS + min(index * STAGGER_MS, STAGGER_MAX_MS)`; reduced motion removes them in the clear action itself, so no tick is needed. Single dismiss uses `LEAVE_MS`, or removes immediately with reduced motion. Empty Clear is native-disabled and dimmed in place. DND uses bell/bell-off icons and exact note `Do Not Disturb: new ones wait here; urgent ones still show`.

Declare a constant Notifications `layout` and use `update` for DND icon/note, Clear disabled state, empty state, and the row list keyed by notification ID; ordinary removals never replace the header or an active drag node. `after` installs root-delegated pointer handlers once, so replacement rows need no new listeners. `swipeDisposition` starts only after 10 px of primarily rightward travel. Mouse/pen dismisses at `width * 0.5`; touch at 72 px. Shorter movement returns; vertical/left movement is ignored. Root-scoped pointer handlers set pointer capture, fade to at most 0.65, block subsequent click for 50 ms, and snap back over 180 ms. Cleanup releases capture, cancels animations/timeouts, and removes listeners. Animations run only while mounted/visible; reduced motion jumps to the end. `nextClockDelay` returns `max(0, earliest removeAtMs - nowMs)` so a due removal gets one immediate catch-up, or null when empty/hidden.

Notification row activation and action buttons are native-disabled with `Available in GNOME` accessible text; at most three action buttons render. The demo never opens an app, replies, or marks a real notification seen.

- [ ] **Step 4: Run verification and commit**

```bash
node --experimental-default-type=module --test site/tests/notificationsDemo.test.mjs
node --experimental-default-type=module --test tests/extension/notificationRules.test.js
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
git diff --check
git add docs/island/demo/notifications.js docs/island/demo/store.js docs/island/demo/clock.js docs/island/demo/actions.js docs/island/real.js site/tests/notificationsDemo.test.mjs site/asset-manifest.mjs
git commit -m "feat(site): add local notifications runtime"
git push -u origin vibe/next-site-rebuild-289acc
```

Stop for review.

### Task 9: Implement Calendar navigation, World Clocks, and own-event fixtures

**Files:**
- Create: `docs/island/demo/calendar.js`, `site/tests/calendarDemo.test.mjs`
- Modify: `docs/island/demo/store.js`, `clock.js`, `actions.js`, `docs/island/real.js`, `site/asset-manifest.mjs`

- [ ] **Step 1: Write failing Calendar tests**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {nextWholeHour, suggestedTimes, durationText, agendaMarks} from '../../gnome-extension/src/calendarRules.js';
import {createIslandStore} from '../../docs/island/demo/store.js';
import {nextClockDelay} from '../../docs/island/demo/clock.js';
import {FIXTURE_NOW_MS} from '../../docs/island/demo/fixtures.js';

test('month, Today, day selection, and World Clocks are local transitions', () => {
  const store = createIslandStore();
  const month = store.getState().calendar.monthMs;
  store.dispatch({type: 'calendar/month', direction: 1, nowMs: FIXTURE_NOW_MS});
  assert.ok(store.getState().calendar.monthMs > month);
  store.dispatch({type: 'calendar/today', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.monthMs, month);
  store.dispatch({type: 'calendar/select-day', day: '2026-12-24', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.selectedDay, '2026-12-24');
  store.dispatch({type: 'calendar/toggle-world', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.showWorldClocks, true);
  assert.ok(nextClockDelay(store.getState(), 'calendar', FIXTURE_NOW_MS) > 0);
});

test('only editable own events can be added, changed, and removed', () => {
  const store = createIslandStore();
  store.dispatch({type: 'calendar/start-add', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.draft.start, suggestedTimes(new Date(FIXTURE_NOW_MS)).start);
  store.dispatch({type: 'calendar/change-draft', field: 'title', value: 'Dinner', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'start', value: '18:00', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'end', value: '19:00', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/save', nowMs: FIXTURE_NOW_MS});
  const added = store.getState().calendar.events.find(event => event.title === 'Dinner');
  assert.equal(added.own, true);
  store.dispatch({type: 'calendar/start-edit', id: added.id, nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'title', value: 'Dinner updated', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/save', nowMs: FIXTURE_NOW_MS});
  assert.ok(store.getState().calendar.events.some(event => event.title === 'Dinner updated'));
  store.dispatch({type: 'calendar/remove', id: added.id, nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.events.some(event => event.id === added.id), false);
  const desktop = store.getState().calendar.events.find(event => !event.own);
  store.dispatch({type: 'calendar/remove', id: desktop.id, nowMs: FIXTURE_NOW_MS});
  assert.ok(store.getState().calendar.events.some(event => event.id === desktop.id));
});

test('canonical time helpers and invalid form behavior stay explicit', () => {
  assert.equal(nextWholeHour(23 * 60 + 59), null);
  assert.equal(durationText(new Date(0), new Date(90 * 60_000)), '1 h 30 min');
  assert.equal(agendaMarks([], new Date(0)).line, null);
  const store = createIslandStore();
  store.dispatch({type: 'calendar/start-add', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'title', value: 'Invalid', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'start', value: '19:00', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'end', value: '18:00', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/save', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.draft.error, 'End must be after start');
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --experimental-default-type=module --test site/tests/calendarDemo.test.mjs`
Expected: FAIL because the Calendar reducer is absent.

- [ ] **Step 3: Implement reducer and form contract**

`calendar.js` exports `reduceCalendar(calendar, action)`. Reuse `suggestedTimes`, `nextWholeHour`, `durationText`, `untilText`, `agendaMarks`, `busyDays`, `dayKey`, `startOfDay`, and `addDays` directly. State contains `monthMs`, `selectedDay`, `showWorldClocks`, `cities`, `events`, `nextEventId`, and `draft` (`null` or `{mode, id, title, date, start, end, calendar, error}`).

Implement `calendar/month` ±1, `calendar/today`, `calendar/select-day`, `calendar/toggle-world`, `calendar/start-add`, `calendar/start-edit`, `calendar/change-draft`, `calendar/save`, `calendar/cancel-form`, and `calendar/remove`. Start-add uses `suggestedTimes(new Date(action.nowMs))`. Save requires nonempty title, valid fixture date/calendar, and end after start; invalid save keeps draft and sets exact error `End must be after start`. Edit/remove reject non-own events by returning identical state. New IDs use `nextEventId`; no account/network is contacted.

- [ ] **Step 4: Replace Calendar markup and add its visible-only clock**

Render previous/next month with accessible names, month title/Today, keyboard-accessible day buttons, selected/today/busy marks, agenda rows using canonical helpers, and a World Clocks toggle whose pressed state also changes the visible panel. Declare `layout: state => [state.calendar.draft?.mode ?? 'none', state.calendar.showWorldClocks, state.calendar.monthMs, state.calendar.selectedDay].join(':')`; month/day/World/form-mode changes fully render, while `update` changes only World Clock time text and draft error text. In particular, `calendar/change-draft` never replaces the focused input or resets its selection. Desktop rows have no edit/remove controls. Own rows expose Add/Edit/Remove through explicit form actions; form uses native labels, required fields, submit/cancel, and reducer error text. Delete Done-without-form, unsupported Join, and fake desktop-event actions.

When `showWorldClocks` is true and Calendar is visible, `nextClockDelay` schedules next minute boundary +50 ms; otherwise null. City times use browser `Intl` with fixture IANA zone only—no location request. Leaving Calendar cancels draft and clock.

- [ ] **Step 5: Run verification and commit**

```bash
node --experimental-default-type=module --test site/tests/calendarDemo.test.mjs
node --experimental-default-type=module --test tests/extension/calendarRules.test.js
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
git diff --check
git add docs/island/demo/calendar.js docs/island/demo/store.js docs/island/demo/clock.js docs/island/demo/actions.js docs/island/real.js site/tests/calendarDemo.test.mjs site/asset-manifest.mjs
git commit -m "feat(site): add local calendar runtime"
git push -u origin vibe/next-site-rebuild-289acc
```

Stop for review.

### Task 10: Close every remaining control and asset gap

**Files:**
- Modify: `docs/island/real.js`, `docs/island/demo/actions.js`, `docs/island/demo/runtime.js`, `docs/island/demo/control-inventory.md`, `site/asset-manifest.mjs`
- Create: `site/tests/controlCoverage.test.mjs`
- Test: `site/tests/controlInventory.test.mjs`, `site/tests/assets.test.mjs`

- [ ] **Step 1: Write failing all-page/all-variant coverage**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {PAGES} from '../../docs/island/real.js';
import {createDemoContext} from '../../docs/island/demo/runtime.js';
import {assertControlMarkup} from '../../docs/island/demo/actions.js';
import {assetManifest} from '../asset-manifest.mjs';

const variants = [
  {},
  {page: 'call', call: {active: true}},
  {page: 'focus', timer: {more: true}},
  {page: 'music', media: {mode: 'lyrics'}},
  {page: 'music', media: {mode: 'audio', status: 'Paused'}},
  {page: 'notifications', notifications: {items: []}},
  {page: 'calendar', calendar: {showWorldClocks: true}},
];

test('every renderer page and variant has only wired, named, or honestly disabled controls', () => {
  for (const [name, page] of Object.entries(PAGES)) {
    for (const override of variants) {
      const context = createDemoContext({initialState: override});
      const {html} = page.page(context.getState(), context);
      assert.doesNotThrow(() => assertControlMarkup(html), `${name}: ${html.slice(0, 120)}`);
    }
  }
});

test('every rendered icon and cover resolves to a manifest entry', () => {
  const names = new Set(assetManifest.map(entry => entry.name));
  for (const [name, page] of Object.entries(PAGES)) {
    for (const override of variants) {
      const context = createDemoContext({initialState: override});
      const {html} = page.page(context.getState(), context);
      for (const match of html.matchAll(/src="((?:icons|covers)\/[^"]+)"/g)) {
        assert.ok(names.has(match[1]), `${name}: ${match[1]}`);
      }
    }
  }
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --experimental-default-type=module --test site/tests/controlCoverage.test.mjs`
Expected: FAIL on unwired buttons, missing dynamic icons, and unsupported controls.

- [ ] **Step 3: Apply the inventory literally**

Add `home` to `PAGES` as `{w: 983, h: 184, page: home}` before running the coverage test. Its renderer uses `DEFAULT_HOME_CARDS` (`notifications`, `focus`, `reminders`, `calendar`) and `CARD_PAGES`, with four keyboard-accessible `data-action="island/page"` card buttons and read-only summaries from each domain fixture. It has no unimplemented internal card controls; Reminders remains read-only. Home uses targeted `update` for those summaries. Every static non-Home page declares `select: () => null`; dynamic pages keep the default whole-state selection and the targeted `update` contracts from Tasks 5–9. Task 11 consumes this renderer rather than creating a second Home implementation.

Implement every `R-*` row: remove out-of-scope action markup and orphaned listeners/styles created by this change; keep read-only fixture content; use native-disabled controls only for Call Open and Terminal Open with visible GNOME explanations. Every disabled marker in renderer HTML also carries `style="opacity:.45"` so the markup guard and legacy site dim it in place; React's scoped stylesheet preserves the same rule. Remove random phone QR, camera shutter/record/UI timer, calorie remove/add form, reminder CRUD, water actions, device actions, shelf actions, assistant composer/history/run/deny, and Call Speaker/Camera/End. Static segmented labels are spans, not buttons. No page may imply a fixture changed real desktop state.

Apply canonical asset decisions exactly: pin/search from extension, water drop, white sun, cloud, moon, and removal of alert/wind/showers images. Add outline/fill and dynamic icons to manifest. Delete no canonical file and create no substitute SVG. Remove any `shapes.js` import from new runtime.

Expand `assertControlMarkup` to reject unknown actions, enabled controls without names, fake `.st-button` elements, and enabled elements with `data-disposition="gnome"`. After every page/variant passes, change `createDemoContext`'s `guardControls` default from `false` to `true` and add a regression test proving the default is enabled; this is the point where legacy and React mounts fail closed by default. Add a test that new runtime files contain no `document.addEventListener('click'`, no label-to-page map, and no import of `wire.js` or `shapes.js`. The only document-level listener permitted is scoped, cleaned-up `visibilitychange` in `clock.js`.

- [ ] **Step 4: Run all static coverage and regressions**

```bash
node --experimental-default-type=module --test site/tests/controlCoverage.test.mjs site/tests/controlInventory.test.mjs site/tests/assets.test.mjs
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
node --experimental-default-type=module --test tests/extension/*.test.js
git diff --check
```

Expected: all 23 current renderer pages plus new Home pass every variant; all asset references resolve; no dead control remains. Stop for review before React integration.

- [ ] **Step 5: Commit and checkpoint**

```bash
git add docs/island/real.js docs/island/demo/actions.js docs/island/demo/runtime.js docs/island/demo/control-inventory.md site/asset-manifest.mjs site/tests/controlCoverage.test.mjs site/tests/controlInventory.test.mjs site/tests/assets.test.mjs
git commit -m "fix(site): close island control and asset gaps"
git push -u origin vibe/next-site-rebuild-289acc
```

### Task 11: Integrate the runtime with React using one context per island

**Files:**
- Create: `site/components/island/types.ts`, `VanillaPage.tsx`, `IslandFrame.tsx`, `IslandDemo.tsx`, `island.css`
- Modify: `site/app/page.tsx`, `site/app/globals.css`, `site/tests/routes.test.mjs`, `site/tests/config.test.mjs`

- [ ] **Step 1: Write failing route/component contract tests**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('the minimal route mounts two independent client islands', () => {
  const page = read('app/page.tsx');
  assert.match(page, /IslandDemo/);
  assert.match(page, /1\.9\.0/);
  assert.match(page, /Linux\/GNOME/);
  const demo = read('components/island/IslandDemo.tsx');
  assert.ok((demo.match(/createDemoContext/g) ?? []).length >= 2);
  assert.doesNotMatch(demo, /localStorage|fetch\(|D-Bus|wire\.js|shapes\.js/);
});

test('VanillaPage returns mount cleanup and Frame uses an external store', () => {
  const vanilla = read('components/island/VanillaPage.tsx');
  assert.match(vanilla, /return mount\(/);
  assert.match(vanilla, /rendererForPage/);
  const frame = read('components/island/IslandFrame.tsx');
  assert.match(frame, /useSyncExternalStore/);
  assert.match(frame, /availablePages/);
  assert.match(frame, /useId/);
  assert.match(frame, /nfk-i/);
  assert.doesNotMatch(frame, /document\.addEventListener\(['"]click/);
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --experimental-default-type=module --test site/tests/routes.test.mjs`
Expected: FAIL because components are absent.

- [ ] **Step 3: Implement the typed React boundary**

`types.ts` infers types rather than duplicating the store:

```ts
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {createDemoContext} from '../../../docs/island/demo/runtime.js';

export type IslandContext = ReturnType<typeof createDemoContext>;
export type IslandState = ReturnType<IslandContext['getState']>;
```

Every new client source starts with the SPDX comment, then the directive; comments before a directive do not change its prologue:

```tsx
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import {useEffect, useRef} from 'react';
import {mount} from '../../../docs/island/real.js';
import {rendererForPage} from '../../../docs/island/demo/pages.js';
import type {IslandContext} from './types';

export function VanillaPage({context, page}: {context: IslandContext; page: string}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    const renderer = rendererForPage(page);
    if (!element || !renderer) return;
    return mount(element, renderer, context);
  }, [context, page]);
  return <div ref={ref} className="nfk-real" data-page={page} />;
}
```

`IslandFrame.tsx` calls `useSyncExternalStore(context.subscribe, context.getState, context.getState)`, renders native compact Open and explicit Close buttons, and native tabs from `availablePages(state)`. Its root is `.nfk-i` with a `.nfk-shell` child; compact/header/tabs/body use the existing `.nfk-compact`, `.notchfolk-header.nfk-bar`, `.notchfolk-tabs.nfk-tabs`, and `.nfk-page` classes so `real-scoped.css` actually matches. React `useId` supplies unique tablist/tab/panel IDs and `aria-controls`/`aria-labelledby` per island; no `notchfolkIsland` duplicate ID is used. Tabs use `aria-selected`, roving `tabIndex`, ArrowLeft/ArrowRight/Home/End keyboard selection, and explicit `context.dispatch({type: 'island/page', page})`. Call is first only while active. Lyrics is reachable through Music mode, not a tab. Home consumes the single renderer added in Task 10; its four `DEFAULT_HOME_CARDS` buttons open Notifications, Focus, Reminders, or Calendar through the same explicit store action.

`IslandDemo.tsx` creates two contexts with `useState(() => createDemoContext(...))`, one starting at Music and one at Focus, and passes `assetPath` from `site/lib/paths.ts` as each `assetUrl`. Its external scenario button dispatches `call/set-active` only on the first context and is labelled `Start demo call`/`End demo call`. The second context must not change. No context is stored on `window` or a module global.

`page.tsx` retains factual `Notchfolk 1.9.0 for Linux/GNOME.` and mounts `<IslandDemo />`. `globals.css` imports existing `docs/island/real-scoped.css` and new frame styles through paths accepted by locked Next/Turbopack; do not copy or rewrite canonical CSS. `island.css` scopes frame layout, visible focus, disabled dimming, fixture notes, and `@media (prefers-reduced-motion: reduce)` to the island. Responsive visual scaling belongs to `landing-parity`; this task uses contained horizontal scrolling rather than clipping controls.

- [ ] **Step 4: Run build and loopback route/asset checks**

```bash
node --experimental-default-type=module --test site/tests/routes.test.mjs
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
npm --prefix site run build
npm --prefix site audit
test -f site/out/index.html
test -f site/out/changelog/index.html
test -f site/out/_next/static/media/icons/notchfolk-music.svg
test -f site/out/_next/static/media/covers/bleachers.png
git diff --check
```

Expected: PASS, audit reports 0 vulnerabilities, and the accepted ESLint peer diagnostic remains visible rather than hidden with overrides. Do not run `npm run export` in primary and do not edit `docs/index.html`.

Start `(cd site && exec ./node_modules/.bin/next dev --hostname 127.0.0.1 --port 8766)` as a direct background process, verify `/notchfolk/` and representative icon/cover/font URLs with curl, stop that exact PID, and verify no listener remains. Browser interaction verification waits for Task 12's separate approval.

- [ ] **Step 5: Commit and checkpoint**

```bash
git add site/components/island site/app/page.tsx site/app/globals.css site/tests/routes.test.mjs site/tests/config.test.mjs
git commit -m "feat(site): mount isolated island runtime in React"
git push -u origin vibe/next-site-rebuild-289acc
```

Stop for review. The minimal scaffold is still not exported over production.

### Task 12: Document the contract and verify a disposable export

**Files:**
- Create: `site/README.md`
- Modify: `docs/product-spec.md`, `SECURITY.md`, `docs/island/demo/control-inventory.md`, `site/tests/routes.test.mjs`

- [ ] **Step 1: Write failing documentation contract checks**

Add to `site/tests/routes.test.mjs`:

```js
test('web demo behavior and network limits are documented', () => {
  const spec = readFileSync(new URL('../../docs/product-spec.md', import.meta.url), 'utf8');
  const security = readFileSync(new URL('../../SECURITY.md', import.meta.url), 'utf8');
  const readme = read('README.md');
  assert.match(spec, /Web demo runtime/);
  assert.match(spec, /memory-only/);
  assert.match(security, /website demo/i);
  assert.match(security, /same-origin static/i);
  assert.match(readme, /127\.0\.0\.1/);
  assert.match(readme, /--ignore-scripts/);
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --experimental-default-type=module --test site/tests/routes.test.mjs`
Expected: FAIL because the documents lack the contract.

- [ ] **Step 3: Write exact documentation**

Add before `## 3. Interaction flow` in `docs/product-spec.md`:

```markdown
## Web demo runtime

The website demo is a local, memory-only fixture, not a connection to GNOME, notchfolkd, a provider, or a phone. Each island owns its state; reload restores the published fixtures. Canonical tabs follow `pageOrder.js`, Call appears first only while its fixture is active, and Lyrics is a Music mode. Music, Timer, Call, Notifications, Calendar, and Home controls change only their own island's fixture. Desktop-only actions are removed or visibly disabled; the demo never claims to open windows, execute commands, capture media, pair devices, activate notifications, or change system settings. Clocks and animations run only for the visible page and stop offscreen, while reduced motion jumps to the settled state. Every enabled control has an explicit action and accessible name; `docs/island/demo/control-inventory.md` records every legacy landing and renderer disposition.
```

Add after the network table in `SECURITY.md`, before `## What stays on your computer`:

```markdown
The Notchfolk website demo runs entirely in the browser with memory-only fixtures. GitHub Pages serves same-origin static HTML, JavaScript, CSS, fonts, icons, and cover images; the demo sends no fixture state, credentials, notifications, calendar events, or provider requests and opens no D-Bus or phone connection. External repository, release, issue, and coffee links are followed only when the visitor chooses them. The install-command Copy button uses the browser Clipboard API only after that explicit gesture.
```

`site/README.md` contains locked install/test/build commands, explains generated `public/_next/static/media`, states primary-worktree `npm run export` is forbidden until landing parity is approved, and gives only:

```bash
npm ci --ignore-scripts
npm test
npm run lint
npm run typecheck
npm run build
npm audit
npm run dev -- --hostname 127.0.0.1 --port 8766
```

Update inventory implementation status with exact task/evidence; do not mark manual GNOME, external AUR, browser, or landing-parity checks complete.

- [ ] **Step 4: Run the complete local gate and commit documentation**

```bash
npm --prefix site test
npm --prefix site run lint
npm --prefix site run typecheck
npm --prefix site run build
npm --prefix site audit
node --experimental-default-type=module --test tests/extension/*.test.js
git diff --check
git add docs/product-spec.md SECURITY.md docs/island/demo/control-inventory.md site/README.md site/tests/routes.test.mjs
git commit -m "docs(site): specify island runtime behavior"
git push -u origin vibe/next-site-rebuild-289acc
```

Expected: all checks pass before commit. Stop if any fails; do not export a known-bad tree.

- [ ] **Step 5: Verify the committed export in a disposable worktree**

```bash
repo=/workspace/github__galyarderlabs__notchfolk
tmp=/tmp/notchfolk-island-runtime-export
preview=/tmp/notchfolk-island-preview-root
before=$(git -C "$repo" hash-object "$repo/docs/index.html")
rm -rf "$tmp" "$preview"
trap 'git -C "$repo" worktree remove --force "$tmp" >/dev/null 2>&1 || true; rm -rf "$preview"' EXIT
git -C "$repo" worktree add --detach "$tmp" HEAD
(cd "$tmp/site" && npm ci --ignore-scripts && npm run export)
mkdir -p "$preview"
ln -s "$tmp/docs" "$preview/notchfolk"
(cd "$preview" && exec python3 -m http.server 8767 --bind 127.0.0.1) >/tmp/notchfolk-island-preview.log 2>&1 &
pid=$!
cleanup() {
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  git -C "$repo" worktree remove --force "$tmp" >/dev/null 2>&1 || true
  rm -rf "$preview"
}
trap cleanup EXIT
for i in $(seq 1 30); do curl -fsS http://127.0.0.1:8767/notchfolk/ >/dev/null 2>&1 && break; sleep 1; done
for route in /notchfolk/ /notchfolk/changelog/ /notchfolk/_next/static/media/icons/notchfolk-music.svg /notchfolk/_next/static/media/covers/bleachers.png /notchfolk/_next/static/media/fonts/InterVariable.ttf; do
  curl -fsS "http://127.0.0.1:8767$route" >/dev/null
done
test -f "$tmp/docs/index.html"
test -f "$tmp/docs/changelog/index.html"
test -f "$tmp/docs/_next/static/media/manifest.json"
test "$before" = "$(git -C "$repo" hash-object "$repo/docs/index.html")"
if git -C "$tmp" status --short | awk '{print $2}' | grep -vE '^docs/(index.html|changelog/|_next/)'; then
  echo 'Unexpected generated path' >&2
  exit 1
fi
cleanup
trap - EXIT
```

Verify all of the following from that command's output and the earlier export log:

- `docs/index.html`, `docs/changelog/index.html`, canonical icons/covers/fonts, and manifest exist in the disposable export.
- Primary worktree's `docs/index.html` hash is unchanged.
- Disposable generated changes are limited to `docs/index.html`, `docs/changelog/`, and `docs/_next/`.
- A static server bound only to `127.0.0.1:8767` returns 200 for `/notchfolk/`, `/notchfolk/changelog/`, one icon, one cover, and the font, with no external request needed.
- Server is stopped, `/proc` shows no listener, and disposable worktree is removed.

- [ ] **Step 6: Browser approval gate and final checkpoint**

Before interactive browser verification, ask the operator to approve temporary browser tool, version, and installation location under `/tmp`. Do not add it to `site/package.json`, do not use `chromiumSandbox: false`, and do not widen binding. The approved browser pass must prove every enabled inventory control, two-island isolation, Call availability, clock cleanup hidden/offscreen, reload to fresh fixtures, keyboard names/states, reduced motion, canonical asset responses, zero console errors/failed requests/unrequested external requests. Record exact tool approval and evidence separately.

Stop for review. Do not claim interactive browser verification, full landing parity, or production export until approved evidence exists.

## Self-review

- [x] Spec coverage: every locked-scope item and source-map row points to a task; out-of-scope controls have explicit inventory dispositions.
- [x] Placeholder scan: no TBD/TODO, stub reducer, guessed provider action, fake GNOME success, or “write tests for the above” step remains.
- [x] Type consistency: `createDemoContext`, `createIslandStore`, `mount`, `rendererForPage`, `canonicalPage`, `nextClockDelay`, domain actions, `layout`/`update`, and cleanup signatures match across tasks.
- [x] Asset consistency: every dynamic icon/cover has a manifest entry; missing canonical symbols are removed rather than invented; development/export share one manifest.
- [x] Lifecycle consistency: `after` runs exactly once per full render, targeted updates preserve focused nodes, every subscription/listener/observer/timeout/animation has cleanup, and no clock runs hidden/offscreen.
- [x] Delivery consistency: only PR #161's branch is updated; no primary production export, dependency addition, browser install, merge, release, deployment, or external publication occurs without separate approval.
