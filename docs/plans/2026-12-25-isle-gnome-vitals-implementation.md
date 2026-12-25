# Isle 1.9.2 GNOME Port and Vitals Fan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port applicable non-Windows Isle 1.9.2 behavior into Notchfolk, keep Vitals as the only monitoring backend, add opt-in Home tiles, and add read-only per-fan RPM readings with independent 60-second histories.

**Architecture:** Standalone fixes are cherry-picked without committing and resolved against Notchfolk; the mixed release commit is ported only through reviewed, path-limited hunks. Selective sampling and fan discovery stay in `notchfolkd` behind `io.galyarderlabs.notchfolk.Vitals1`, while pure JavaScript rules drive visibility, tiles, freshness, and fan history. No Isle collector, Windows file, second System page, fan controller, or online service is introduced.

**Tech Stack:** Rust (`notchfolk-core`, `notchfolk-daemon`, Tokio, Serde, zbus), GNOME Shell JavaScript (GJS, St, Clutter), GSettings, Node.js tests, CSS, SVG, Cargo/npm/shellcheck.

---

## Fixed inputs and delivery rules

- Notchfolk: `/workspace/github__galyarderlabs__notchfolk`; upstream reference: `/workspace/github__zickrian__isle`.
- Branch `vibe/isle-1.9.2-gnome-7d78d8`; update existing draft PR `#188` in `galyarderlabs/notchfolk`, never a replacement.
- Approved design: `docs/plans/2026-12-25-isle-1.9.2-gnome-vitals-design.md`.
- Upstream `v1.9.1`: `945ccb6fd89a241975be59971debc2719c9ed52e`; `v1.9.2`: `98c099a41293e083e301016a017a9e074b95316d`; Notchfolk baseline: `59e5f297547fb0c498288d9f5d0fd59f3fff21cd`.
- The release has **nine** commits after `v1.9.1`, including one merge. Never cherry-pick merge `2c54aa324d063192c381cc81c2fcc6e22d357755` or mixed `209a0f4c2d4048356135896fc10ec10733d16ccb` wholesale.
- Skip `541cfe7d72eebd00fd97a947458e256ed5964b57` (website), `0c1424266b298d925ad179752cb329996b8a2b96` (AUR), and `98c099a41293e083e301016a017a9e074b95316d` (Windows lint).
- Preserve Notchfolk names, schemas, icons, docs, versions, migrations, custom pages, and user work. Preserve Glass's excluded-window filter, customized dock overview restoration, Voice's extra close action, and eight-second `STILL_WORKING_S` delay.
- Do not edit `tasks/plan.md` or `tasks/todo.md`. Do not add `isle-peek-large` or expand Notchfolk's `open-size` contract to alerts.
- Every behavior task starts with a focused failing test, ends green, and creates a small commit. Stage explicit paths only.
- Actual GNOME rendering, physical fans, GPU, multi-display, and GNOME 46/newest Shell require real manual/CI evidence; source tests alone do not verify them.

## Task 1: Fetch immutable upstream references and verify the baseline

- [ ] **Step 1: Confirm the worktree and branch.**

```sh
cd /workspace/github__galyarderlabs__notchfolk
git status --short --branch
git rev-parse HEAD
git rev-parse origin/main
```

Expected: the task branch, no modified files, and HEAD containing design commit `012dd0090126ead31f09c2102d211314cdfbdd11`. Stop if unrelated work is present.

- [ ] **Step 2: Fetch tags into remote-tracking refs without moving Notchfolk tags.**

```sh
git fetch --no-tags https://github.com/zickrian/isle.git \
  refs/tags/v1.9.1:refs/remotes/isle-upstream/v1.9.1 \
  refs/tags/v1.9.2:refs/remotes/isle-upstream/v1.9.2
git rev-parse 'isle-upstream/v1.9.1^{}'
git rev-parse 'isle-upstream/v1.9.2^{}'
git log --reverse --format='%H%x09%P%x09%s' isle-upstream/v1.9.1..isle-upstream/v1.9.2
```

Expected: the fixed hashes above and nine log entries. No file change or empty commit.

## Task 2: Port Glass visible-frame bounds without losing Notchfolk's exclusion

- [ ] **Step 1: Add a failing test to `tests/extension/glassRules.test.js`.**

```js
import {backdropFrame, seenPlace} from '../../gnome-extension/src/glassRules.js';

test('Glass uses the visible frame rather than the transparent buffer margin', () => {
    const actor = {x: 100, y: 200, width: 900, height: 700};
    const frame = {x: 112, y: 218, width: 820, height: 630};
    const buffer = {x: 100, y: 200, width: 900, height: 700};
    assert.deepEqual(seenPlace(actor, frame, buffer), {
        actor, x: 112, y: 218, width: 820, height: 630,
    });
});
```

Run `node --test tests/extension/glassRules.test.js`; expected red: `seenPlace` is not exported.

- [ ] **Step 2: Cherry-pick the standalone change without committing and resolve surgically.**

```sh
git cherry-pick -n 1ac58168d63bb4abeb5e8e78060922e022fa77ae
git status --short
```

Drop upstream `CHANGELOG.md` and `docs/product-spec.md` hunks from this slice; Task 17 updates Notchfolk docs. Use final `seen` behavior from `isle-upstream/v1.9.2`, not older `framePlace`. Add to `glassRules.js`:

```js
export function seenPlace(actor, frame, buffer) {
    return {
        actor,
        x: actor.x + frame.x - buffer.x,
        y: actor.y + frame.y - buffer.y,
        width: frame.width,
        height: frame.height,
    };
}
```

Import it in `glass.js` and replace only normal-window placement:

```js
const seen = actor => {
    const frame = actor.meta_window.get_frame_rect();
    const buffer = actor.meta_window.get_buffer_rect();
    return seenPlace(actor, frame, buffer);
};
const shown = actors.filter(actor => actor.visible);
this._places = shown.filter(actor => actor !== this._excludedWindow && actor.meta_window &&
    !actor.meta_window.is_override_redirect()).map(seen);
this._overrides = shown.filter(actor => actor.meta_window?.is_override_redirect()).map(place);
```

`actor !== this._excludedWindow` is mandatory. Override-redirect windows keep actor bounds. Then run:

```sh
git cherry-pick --quit
node --test tests/extension/glassRules.test.js tests/extension/glassPerformance191.test.js
npx eslint gnome-extension/src/glass.js gnome-extension/src/glassRules.js tests/extension/glassRules.test.js
```

Expected: exit 0.

- [ ] **Step 3: Commit only Glass source and test.**

```sh
git add -- gnome-extension/src/glass.js gnome-extension/src/glassRules.js tests/extension/glassRules.test.js
git status --short
git commit -m "fix: bound Glass by visible window frames"
```

## Task 3: Strip desktop session variables from user-scoped OpenCode auth

- [ ] **Step 1: Add a failing test in `crates/notchfolk-daemon/src/assistant/opencode.rs`.**

```rust
#[test]
fn user_auth_command_removes_desktop_environment() {
    let command = auth_command(Path::new("/bin/true"), Path::new("/tmp/data"), false);
    let removed: Vec<String> = command
        .get_envs()
        .filter(|(_, value)| value.is_none())
        .map(|(name, _)| name.to_string_lossy().into_owned())
        .collect();
    for name in ["DISPLAY", "WAYLAND_DISPLAY", "DBUS_SESSION_BUS_ADDRESS", "XDG_RUNTIME_DIR"] {
        assert!(removed.iter().any(|removed| removed == name), "user auth must remove {name}");
    }
}
```

Run `cargo test -p notchfolk-daemon user_auth_command_removes_desktop_environment`; expected red: removals absent.

- [ ] **Step 2: Cherry-pick `1f4d45f195f06edc94df3e7ebd8fb985542eb92e` with `-n`, applying behavior only to Notchfolk paths.**

```sh
git cherry-pick -n 1f4d45f195f06edc94df3e7ebd8fb985542eb92e
git status --short
```

Never retain a created `crates/isle-daemon/**` path. Add:

```rust
const DESKTOP_ENV: &[&str] = &[
    "DISPLAY",
    "WAYLAND_DISPLAY",
    "DBUS_SESSION_BUS_ADDRESS",
    "XDG_RUNTIME_DIR",
];

pub fn without_desktop(command: &mut std::process::Command) {
    for name in DESKTOP_ENV {
        command.env_remove(name);
    }
}
```

Change only the non-sandbox branch:

```rust
} else {
    let mut command = std::process::Command::new(program);
    without_desktop(&mut command);
    command
};
```

Preserve Notchfolk's `process_group(0)`, `wait_auth`, `join_auth`, credential scrubbing, and sandbox. `WAYLAND_SOCKET` comes in Task 8. Run:

```sh
git cherry-pick --quit
cargo fmt --all
cargo test -p notchfolk-daemon user_auth_command_removes_desktop_environment
cargo test -p notchfolk-daemon assistant::opencode::tests
```

Expected: exit 0.

- [ ] **Step 3: Commit the daemon file.**

```sh
git add -- crates/notchfolk-daemon/src/assistant/opencode.rs
git status --short
git commit -m "fix: keep OpenCode auth away from the desktop session"
```

## Task 4: Apply final alert readability values within Notchfolk's Large contract

- [ ] **Step 1: Add a failing test to `tests/extension/alertsLayout.test.js`.**

```js
test('alert subtitles use final readable values without Large-alert scaling', () => {
    const css = read('stylesheet.css');
    assert.match(css, /\.notchfolk-peek-subtitle \{ font-size: 13px; color: rgba\(255, 255, 255, 0\.75\); \}/);
    assert.match(css, /#notchfolkIsland\.notchfolk-translucent \.notchfolk-peek-subtitle \{ color: rgba\(255, 255, 255, 0\.83\); \}/);
    assert.doesNotMatch(css, /notchfolk-peek-large/);
});
```

Run `node --test tests/extension/alertsLayout.test.js`; expected red: current values are `12px`, `0.5`, and `0.67`.

- [ ] **Step 2: Resolve the standalone cherry-pick to final v1.9.2 values, not intermediate alphas.**

```sh
git cherry-pick -n a1d519cd62f13481e2201ee23bf863f865bfcc34
git status --short
```

Set exactly:

```css
.notchfolk-peek-subtitle { font-size: 13px; color: rgba(255, 255, 255, 0.75); }
#notchfolkIsland.notchfolk-translucent .notchfolk-peek-subtitle { color: rgba(255, 255, 255, 0.83); }
```

Remove the subtitle from the shared translucent `0.67` selector. Do not add upstream's `14.5px` Large-alert rule: Notchfolk has no `notchfolk-peek-large` contract. Run:

```sh
git cherry-pick --quit
node --test tests/extension/alertsLayout.test.js
npx eslint tests/extension/alertsLayout.test.js
```

Expected: exit 0.

- [ ] **Step 3: Commit stylesheet and test.**

```sh
git add -- gnome-extension/stylesheet.css tests/extension/alertsLayout.test.js
git status --short
git commit -m "fix: improve alert subtitle readability"
```

## Task 5: Reconcile dock auto-hide to final timed behavior

### Task 5A: Land the standalone overlap slice

- [ ] **Step 1: Add failing tests to `tests/extension/dockRules.test.js`.**

```js
test('standalone dock overlap rules distinguish touching from overlap', () => {
    const dock = {x: 400, y: 1020, width: 400, height: 60};
    assert.equal(rectsOverlap(dock, {x: 500, y: 1000, width: 200, height: 40}), true);
    assert.equal(rectsOverlap(dock, {x: 0, y: 0, width: 1920, height: 1020}), false);
    assert.equal(shouldHideDock({mode: 'overlap', overview: false, hovered: false, held: false, overlapped: true}), true);
    assert.equal(shouldHideDock({mode: 'overlap', overview: true, hovered: false, held: false, overlapped: true}), false);
    assert.equal(shouldHideDock({mode: 'off', overview: false, hovered: false, held: false, overlapped: true}), false);
});
```

Import both functions and run `node --test tests/extension/dockRules.test.js`; expected red: missing exports.

- [ ] **Step 2: Cherry-pick `3e33a37f05026ca559ea38d473a4695c3c9704e5` with `-n` and resolve in Notchfolk's favor except the new behavior.**

```sh
git cherry-pick -n 3e33a37f05026ca559ea38d473a4695c3c9704e5
git status --short
```

Add:

```js
export function rectsOverlap(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x &&
        a.y < b.y + b.height && a.y + a.height > b.y;
}

export function shouldHideDock({mode, overview, hovered, held, overlapped}) {
    if (overview || hovered || held)
        return false;
    if (mode === 'always')
        return true;
    if (mode === 'overlap')
        return Boolean(overlapped);
    return false;
}
```

Add schema key `dock-auto-hide` with choices `off`/`overlap`/`always`, default `off`, and a Notchfolk `choiceRow` in `prefs.js`. Port the standalone edge actor, overlap watcher, strut, and hide methods, retaining `NotchfolkDash`, `notchfolkDock`, `notchfolk-*`, customized `_overview`, and other-dock restoration. Run:

```sh
git cherry-pick --quit
node --test tests/extension/dockRules.test.js tests/extension/dock.test.js tests/extension/barDock191.test.js
glib-compile-schemas --strict --dry-run gnome-extension/schemas
npx eslint gnome-extension/src/dock.js gnome-extension/src/dockRules.js gnome-extension/prefs.js
```

Expected: exit 0. Commit as `feat: hide the dock when windows overlap`.

### Task 5B: Replace immediate hide with final timing and reveal rules

- [ ] **Step 1: Add failing final-state tests to `tests/extension/dockRules.test.js`.**

```js
test('dockStep debounces overlap, honors overrides, and schedules decisions', () => {
    let mind = {...DOCK_SHOWN};
    const input = {mode: 'overlap', overview: false, held: false, fullscreen: false, busy: false,
        pressed: false, dragging: false, at: null, used: false, gap: -1};
    mind = dockStep(mind, 0, input);
    assert.equal(mind.covered, false);
    mind = dockStep(mind, 50, input);
    assert.equal(mind.covered, false);
    mind = dockStep(mind, 100, input);
    assert.equal(mind.covered, true);
    assert.equal(dockStep(mind, 100, {...input, overview: true}).shown, true);
    assert.equal(dockStep(mind, 100, {...input, fullscreen: true, at: 100}).over, false);
    assert.equal(gapBetween({x: 0, y: 0, width: 10, height: 10}, {x: 15, y: 0, width: 5, height: 5}), 5);
    assert.equal(gapBetween({x: 0, y: 0, width: 10, height: 10}, {x: 5, y: 0, width: 5, height: 5}), -5);
});
```

Run the focused test; expected red: `DOCK_SHOWN`, `dockStep`, and `gapBetween` missing.

- [ ] **Step 2: Port complete final pure rules from `isle-upstream/v1.9.2:gnome-extension/src/dockRules.js`.**

Use `git show` as exact source for timing constants, `DOCK_SHOWN`, `dockStep`, and `gapBetween`. Keep existing Notchfolk lift/color rules. Preserve exact timings: 120 ms pointer rest, 300 ms drag rest, 300 ms leave, 100 ms after use, 100 ms cover, 250 ms clear, 12 px rest reach, and 12 px clear gap.

- [ ] **Step 3: Port only final dock integration methods from `isle-upstream/v1.9.2:gnome-extension/src/dock.js`.**

Add `cursorTracker` from `compat.js`, `Spring`/`SpringDriver` from `spring.js`, and final pure-rule imports. Add constants `EDGE=2`, `OPEN_EDGE=12`, `BUTTONS`, and `WINDOW_TYPES`. Port `_view`, `_mind`, `_down`, `_slide`, `_followWindows`, `_lookLater`, `_findGap`, `_followPointer`, `_across`, `_decide`, `_lookAt`, `_slideAway`, `_slid`, and `_syncStrut` with these rules:

1. Rename `IsleDash`→`NotchfolkDash`, `isleDock`→`notchfolkDock`, and new `isle-*` classes→`notchfolk-*`.
2. Keep Notchfolk's current `_overview`, `_restoreOthers`, extension-state checks, and teardown behavior; extend teardown for `_looking`, timer, pointer tracker, window connections, `SpringDriver`, and `_view`.
3. `_findGap` filters normal/dialog/modal-dialog/utility windows, excludes `customJS_ding`, includes transients, and uses `showing_on_its_workspace()`; do not retain the standalone primary-monitor-only scan.
4. Hidden visuals slide inside clipped `_view`; `_hit` and strut do not slide. Edge reveal uses `cursorTracker()` and no broad input region.
5. Only `dock-auto-hide=off` reserves the strut. Overview, menus, drags, keyboard focus, and fullscreen follow final `dockStep`.

Run:

```sh
node --test tests/extension/dockRules.test.js tests/extension/dock.test.js tests/extension/barDock191.test.js tests/extension/barRules.test.js
npx eslint gnome-extension/src/dock.js gnome-extension/src/dockRules.js
glib-compile-schemas --strict --dry-run gnome-extension/schemas
```

Expected: exit 0. Commit as `feat: add timed dock edge reveal and overlap modes`. Multi-monitor/fullscreen rendering remains manual.

## Task 6: Port motion primitives and reviewed consumers

### Task 6A: Add pure motion rules

- [ ] **Step 1: Add failing tests to `tests/extension/motion.test.js`.**

```js
test('touch helpers share final distances and timing rules', () => {
    assert.equal(pressScale(100), 0.96);
    assert.equal(pressScale(1), 0.84);
    assert.equal(glides(3.9, 500), false);
    assert.equal(glides(4, 300), true);
    assert.deepEqual(boxBetween({x: 0, y: 10, width: 20, height: 30},
        {x: 10, y: 20, width: 40, height: 50}, 0.5),
    {x: 5, y: 15, width: 30, height: 40});
    assert.deepEqual(TOUCH.press, {ms: 80, curve: 'EASE_OUT_QUAD'});
    assert.deepEqual(TOUCH.release, {ms: 200, curve: 'EASE_OUT_CUBIC'});
});
```

Run `node --test tests/extension/motion.test.js`; expected red: missing exports.

- [ ] **Step 2: Append complete final pure additions from `isle-upstream/v1.9.2:gnome-extension/src/motion.js`.**

Required values: `TOUCH.press=80`, `release=200`, `iconOut=70`, `iconIn=170`, `appear=180`, `move=220`; `PRESS_DEPTH=4`, `PRESS_MOST=0.16`, `SWAP_SCALE=0.6`, `PRESS_DIM=185`, `GLIDE_FROM=4`, `GLIDE_AFTER_MS=300`. Keep existing spring/`paced` code. Run focused test and ESLint; expected exit 0. Commit as `feat: add shared touch motion rules`.

### Task 6B: Add Choices and widget interactions without replacing Notchfolk's widgets

- [ ] **Step 1: Extend `motionConsumers.test.js` and `motionSettings.test.js` with failing contracts.**

Cover `timed`, `moves`, `pressable`, `tap`, `swapIcon`, `popIn`, `reveal`, `reflow`, and Slider glide. Assert `restsAt` checks hyphenated transitions; `setButtonIcon` delegates to `swapIcon`; private fields are `_notchfolkDip`, `_notchfolkNext`, `_notchfolkRevealed`, never `_isle*`; direct slider input calls `_put` and cancels glide; destroyed timelines stop. Run both files; expected red.

- [ ] **Step 2: Create `gnome-extension/src/choices.js` from complete final upstream source.**

```sh
git show isle-upstream/v1.9.2:gnome-extension/src/choices.js > /tmp/notchfolk-choices.js
```

Copy the complete class, retain SPDX/upstream copyright, add Galyarder Labs copyright, and use Notchfolk private identifiers. Public API remains `Choices`, `add(button)`, `choose(button)`, and `row`.

- [ ] **Step 3: Apply only final `widgets.js` interaction hunks.**

```sh
git diff 209a0f4c2d4048356135896fc10ec10733d16ccb^ 209a0f4c2d4048356135896fc10ec10733d16ccb -- \
  gnome-extension/src/widgets.js > /tmp/isle-widgets-192.patch
```

Port `timed`, `moves`, `pressable`, `tap`, `dip`, `rise`, `swapIcon`, `popIn`, `reveal`, `reflow`, `restsAt` fix, `setButtonIcon` delegation, and Slider `_drawn`/`_glide`/`_draw`/`_put`. Do not overwrite the whole file. Preserve Notchfolk's `soundOnClick`, extra Call/Voice controls, `slideBy`, battery, cover, and alert motion. Rename every `_isle*` field to `_notchfolk*`. `compat.js` already exports `eventActor`.

Run:

```sh
node --test tests/extension/motion.test.js tests/extension/motionConsumers.test.js tests/extension/motionSettings.test.js
npx eslint gnome-extension/src/choices.js gnome-extension/src/widgets.js
```

Expected: exit 0. Commit as `feat: add press icon and reflow interactions`.

### Task 6C: Port final consumers and distinct page fixes

- [ ] **Step 1: Add focused failing tests before editing each consumer.**

- `expanded.js`, `pages/apps.js`, `pages/shelf.js`, `pages/timer.js`: `Choices` replaces manual checked grounds while selected state remains correct.
- `chat.js`, `monthGrid.js`, `pages/call.js`, `pages/media.js`, `pages/notifications.js`, `pages/timer.js`, `voice.js`, Home: shared press/tap/pop/reveal/swap replace only equivalent custom animation.
- `pages/clips.js`, `pages/files.js`: `reflow` keeps cards stable, removal waits for fade, new matching clipboard items are searched.
- `pages/usage.js`: existing provider dots update in place when count is unchanged.
- `voice.js`: new working phase sets both `_workingAt` and `_stepAt`; `STILL_WORKING_S=8` remains.
- `pages/tasks.js`: deleted reminders fold once, failed removal restores the row, ticked reminders retain Notchfolk's fold and extra controls.

Use `motionConsumers.test.js`, `motionSettings.test.js`, and `homeIntegration.test.js`; run them and confirm each new assertion fails for the current behavior.

- [ ] **Step 2: Apply corresponding final hunks path-by-path from `209a0f4`.**

For each file, run `git diff 209a0f4c2d4048356135896fc10ec10733d16ccb^ 209a0f4c2d4048356135896fc10ec10733d16ccb -- gnome-extension/src/voice.js`, substituting that file's actual repository path in the final argument; do not take unrelated hunks. Rename new classes/icons/CSS/private fields to Notchfolk. Specific rules:

1. `voice.js`: preserve `_closeButton`, toolbar membership, and eight-second delay; change only working-phase timestamp and shared motion calls.
2. `tasks.js`: preserve current tick folding, renaming, scheduled reminders, and close action. Port only Map-based leaving reason, shared `_fold`, immediate delete, and failed-delete restoration.
3. `expanded.js`: preserve tab sizing, hover, page order, and header behavior while introducing `Choices`/`reveal`.
4. `timer.js` and `call.js`: replace direct play/mute assignment with `swapIcon` and `notchfolk-*` icons.
5. Skip every `isle-peek-large` and duplicate eight-second-delay hunk.

Run:

```sh
node --test tests/extension/motion.test.js tests/extension/motionConsumers.test.js \
  tests/extension/motionSettings.test.js tests/extension/homeIntegration.test.js \
  tests/extension/calendarTimetable.test.js
npx eslint gnome-extension/src
```

Expected: exit 0. Commit logical groups separately: `feat: animate choices and page controls`, `fix: settle clipboard and reminder removal`, and `fix: reset voice step timing on new work`.

## Task 7: Port multi-display and existing-Settings activation fixes

- [ ] **Step 1: Add failing tests to `barRules.test.js`, `dock.test.js`, and controller lifecycle tests.**

```js
assert.equal(isTopBar({x: 0, y: 0, width: 1920, height: 32}, {x: 0, y: 0, width: 1920, height: 1080}), true);
assert.equal(isTopBar({x: 0, y: 200, width: 1920, height: 32}, {x: 0, y: 0, width: 1920, height: 1080}), false);
assert.equal(clockUnderIsland({centre: 960, monitor: {x: 0, width: 1920}, island: 300}), true);
assert.equal(clockUnderIsland({centre: 100, monitor: {x: 0, width: 1920}, island: 300}), false);
```

Add an island test proving enter outside an unlaid-out actor is ignored, and a controller test proving all six direct `openPreferences()` sites route through `_openSettings()` while its fallback retains one call.

- [ ] **Step 2: Port final pure bar rules and pointer-enter guard.**

Copy `isTopBar` and `clockUnderIsland` exactly from final `barRules.js`. Add final `_enteredFromAfar(event)` to `island.js` and use:

```js
if (!event.get_event_sequence() && !this._enteredFromAfar(event))
    this._setHovered(true);
```

- [ ] **Step 3: Add `otherBars.js` from complete final upstream source and integrate lifecycle.**

Use `git show isle-upstream/v1.9.2:gnome-extension/src/otherBars.js` as complete source. Keep GNOME's own `Main.panel.statusArea.dateMenu` untouched. Instantiate in `_buildIsland`, update `places` from `_syncOtherBars()` after primary/mirror geometry changes, and destroy in teardown. Extend `_footprint(compact, onBar=true)` as final upstream. Preserve Notchfolk mirror alert sizing; do not introduce Large-alert scaling.

- [ ] **Step 4: Add `_openSettings()` and replace direct calls at current `controller.js` lines 497, 756, 828, 2135, 3724, and 3805.**

```js
_openSettings() {
    const open = global.display.list_all_windows()
        .find(window => window.get_wm_class() === 'org.gnome.Shell.Extensions' &&
            window.get_title() === this._extension.metadata.name);
    if (open)
        Main.activateWindow(open);
    else
        this._extension.openPreferences();
}
```

Run:

```sh
node --test tests/extension/barRules.test.js tests/extension/dock.test.js \
  tests/extension/barDock191.test.js tests/extension/homeIntegration.test.js
npx eslint gnome-extension/src/island.js gnome-extension/src/otherBars.js \
  gnome-extension/src/barRules.js gnome-extension/src/controller.js
```

Expected: exit 0. Commit as `fix: handle other bars and existing Settings windows`. Real multi-display behavior remains pending.

## Task 8: Port final OpenCode desktop detection and usage guards

- [ ] **Step 1: Add failing Rust tests for five-variable environment, version-prefix detection, and usage guard.**

Extend Task 3's array with `WAYLAND_SOCKET`. Add fake executable tests using temp paths prefixed `notchfolk-opencode-app-` for outputs `opencode-rune 2.6.7 (stable)`, `opencode v2.6.7`, `1.18.30`, and exit 1; expected true/false/false/false. Add a usage-command test asserting all five variables are removed and `PATH` is not cleared. Run focused tests; expected red.

- [ ] **Step 2: Extend `DESKTOP_ENV` with `WAYLAND_SOCKET` and add final detection without weakening the sandbox.**

Make `assistant/apps.rs::app_dirs` `pub`. Import `BTreeMap` in `assistant/opencode.rs` and add:

```rust
static DESKTOP_APPS: Mutex<BTreeMap<PathBuf, (std::time::SystemTime, bool)>> =
    Mutex::new(BTreeMap::new());

pub fn is_desktop_app(program: &Path) -> bool {
    desktop_app_installed() && says_it_is_the_desktop_app(program)
}

fn desktop_app_installed() -> bool {
    super::apps::app_dirs(&dirs::home_dir().unwrap_or_default())
        .iter()
        .any(|folder| folder.join("ai.opencode.desktop.desktop").is_file())
}

fn says_it_is_the_desktop_app(program: &Path) -> bool {
    let Some((path, changed)) = version_key(program) else {
        return false;
    };
    let mut known = DESKTOP_APPS.lock().unwrap_or_else(PoisonError::into_inner);
    if let Some((_, desktop)) = known.get(&path).filter(|(time, _)| *time == changed) {
        return *desktop;
    }
    let desktop = says_version(program).is_some_and(|said| said.starts_with("opencode-rune"));
    known.insert(path, (changed, desktop));
    desktop
}
```

Implement `says_version` with this complete Notchfolk-specific bounded read; do not import Isle's process APIs:

```rust
fn says_version(program: &Path) -> Option<String> {
    let mut command = std::process::Command::new(program);
    without_desktop(&mut command);
    command
        .arg("--version")
        .current_dir("/")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    command.process_group(0);
    let mut child = command.spawn().ok()?;
    let started = std::time::Instant::now();
    let mut stdout = child.stdout.take()?;
    let reader = std::thread::spawn(move || {
        let mut bytes = Vec::new();
        std::io::Read::read_to_end(&mut stdout, &mut bytes).map(|_| bytes)
    });
    let status = wait_auth(&mut child, AUTH_TIMEOUT);
    let bytes = join_auth(reader, &mut child, started, AUTH_TIMEOUT).ok()?.ok()?;
    let status = status.ok()?;
    status.success().then(|| String::from_utf8_lossy(&bytes).into_owned())
}
```

Change only `Provider::program`'s final predicate:

```rust
.filter(|path| path.is_file())
.find(|path| self != Provider::Opencode || !super::opencode::is_desktop_app(path))
```

Re-export `without_desktop` from `assistant/mod.rs`. In `usage/opencode.rs::cli_json`, call `crate::assistant::without_desktop(command.as_std_mut());` after existing config removals and before `run_quota_cli`.

Run:

```sh
cargo fmt --all
cargo test -p notchfolk-daemon assistant::opencode::tests
cargo test -p notchfolk-daemon usage::opencode::tests
cargo clippy -p notchfolk-daemon --all-targets -- -D warnings
```

Expected: exit 0. Commit as `fix: distinguish OpenCode desktop from its CLI`.

## Task 9: Port Calendar, Shelf, filename, and reminder polish

- [ ] **Step 1: Add failing focused tests for the final polish contract.**

Extend `calendarRules.test.js`, `calendarTimetable.test.js`, `homeRules.test.js`, and motion consumer tests to assert:

1. Empty Calendar text is `Nothing for today` or `Nothing for this day`; the icon is `notchfolk-calendar-check`; world-strip plus no-account visibility hides the picture so it leaves no empty room.
2. `splitAtExtension` divides Pango pixels by `label.get_resource_scale()` and measures only the last word when deciding whether the whole name fits.
3. Reminder check margin is `2px`; Home's `margin-top: 1px` override is removed and its check uses `translation_y = px(-2)`; count labels use final upstream alignment where applicable.
4. Shelf SVG geometry matches final upstream but filenames/references are `notchfolk-shelf.svg` and `notchfolk-shelf-fill.svg`; no download-arrow path remains.

Run the focused tests and confirm each new assertion fails for the stated current behavior.

- [ ] **Step 2: Apply only corresponding final hunks from `209a0f4`.**

- In `pages/calendar.js`, port empty-state icon/text, picture visibility, and applicable press feedback. Keep Notchfolk's Online Accounts wording and providers.
- Add `gnome-extension/icons/notchfolk-calendar-check.svg` from final `isle-calendar-check.svg` vector geometry.
- In `pages/files.js`, port complete `splitAtExtension` changes and the `_helperActive` versus `reflow` branch; preserve Notchfolk's helper-window lifecycle.
- In `stylesheet.css`, change `.notchfolk-reminder .notchfolk-reminder-check` to `margin-top: 2px`, remove Home's margin override, and add only styles required by Tasks 6 and 13.
- In `pages/home.js`, add final count alignment and Home reminder check translation without changing tick behavior.
- Replace both Notchfolk Shelf SVGs' vector geometry with final upstream Shelf geometry, retaining Notchfolk filenames/references.

Run:

```sh
node --test tests/extension/calendarRules.test.js tests/extension/calendarTimetable.test.js \
  tests/extension/homeRules.test.js tests/extension/motionConsumers.test.js
npx eslint gnome-extension/src/pages/calendar.js gnome-extension/src/pages/files.js gnome-extension/src/pages/home.js
```

Expected: exit 0. Commit as `fix: polish calendar files and reminder alignment`.

## Task 10: Audit port scope and Notchfolk identity before changing Vitals

- [ ] **Step 1: Review the complete port diff against the approved inventory.**

```sh
git diff --stat main...HEAD
git diff --name-only main...HEAD -- gnome-extension crates
git diff main...HEAD -- gnome-extension/src gnome-extension/prefs.js \
  gnome-extension/schemas crates/notchfolk-core crates/notchfolk-daemon | \
  rg '^\+.*(\bisle\b|\bIsle\b|ISLE|_isle|isle-)' || true
```

Expected: no new runtime Isle identifier, no `crates/isle-windows/**`, no Windows behavior, no imported `systemMonitor.js`, no second System page, no release/version/branding change, and no change to `tasks/plan.md` or `tasks/todo.md`. Existing attribution and documents intentionally discussing Isle are not violations. Resolve any suspect hunk before proceeding.

- [ ] **Step 2: Run the existing focused regression set.**

```sh
node --test tests/extension/glassRules.test.js tests/extension/glassPerformance191.test.js \
  tests/extension/barRules.test.js tests/extension/dockRules.test.js tests/extension/dock.test.js \
  tests/extension/barDock191.test.js tests/extension/homeRules.test.js \
  tests/extension/homeIntegration.test.js tests/extension/motion.test.js \
  tests/extension/motionConsumers.test.js tests/extension/motionSettings.test.js \
  tests/extension/alertsLayout.test.js tests/extension/calendarRules.test.js \
  tests/extension/calendarTimetable.test.js
cargo test -p notchfolk-daemon assistant::opencode::tests
cargo test -p notchfolk-daemon usage::opencode::tests
```

Expected: exit 0. Commit only any documented audit correction as `fix: preserve Notchfolk behavior in Isle port`.

## Task 11: Add additive metric selection and selective daemon sampling

### Task 11A: Add eleven legacy metric IDs and config validation

- [ ] **Step 1: Add failing config tests in `crates/notchfolk-daemon/src/vitals.rs`.**

Cover absent `metrics`, every explicit legacy ID, empty enabled array, empty disabled array, unknown ID, malformed JSON, invalid intervals, and proof absent metrics excludes fan work. Test that failed parsing does not replace the previously accepted config at the D-Bus boundary. Run `cargo test -p notchfolk-daemon vitals::tests`; expected red on the new config assertions.

- [ ] **Step 2: Add legacy `Metric` to `crates/notchfolk-core/src/vitals.rs`.**

```rust
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Metric {
    Cpu,
    Memory,
    Swap,
    Temperature,
    Network,
    Disk,
    Uptime,
    Load,
    Processes,
    CpuFrequency,
    Gpu,
}

impl Metric {
    pub const LEGACY: [Self; 11] = [
        Self::Cpu, Self::Memory, Self::Swap, Self::Temperature, Self::Network, Self::Disk,
        Self::Uptime, Self::Load, Self::Processes, Self::CpuFrequency, Self::Gpu,
    ];

    pub fn legacy_set() -> BTreeSet<Self> {
        Self::LEGACY.into_iter().collect()
    }
}
```

`Fan` is added with its working sampler in Task 15; no intermediate config claims unsupported behavior.

- [ ] **Step 3: Change `SamplingConfig` without changing existing field meanings.**

```rust
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(default)]
pub struct SamplingConfig {
    pub enabled: bool,
    pub interval_seconds: u64,
    pub metrics: Option<BTreeSet<Metric>>,
}

impl Default for SamplingConfig {
    fn default() -> Self {
        Self {enabled: false, interval_seconds: 2, metrics: None}
    }
}

impl SamplingConfig {
    fn parse(text: &str) -> Result<Self, String> {
        let config: Self = serde_json::from_str(text).map_err(|err| err.to_string())?;
        if ![1, 2, 5, 10].contains(&config.interval_seconds) {
            return Err("interval_seconds must be one of 1, 2, 5 or 10".into());
        }
        if config.enabled && config.metrics.as_ref().is_some_and(BTreeSet::is_empty) {
            return Err("metrics must not be empty when sampling is enabled".into());
        }
        Ok(config)
    }

    fn interval(&self) -> Duration {
        Duration::from_secs(self.interval_seconds)
    }

    fn selected(&self) -> BTreeSet<Metric> {
        self.metrics.clone().unwrap_or_else(Metric::legacy_set)
    }
}
```

Remove `Copy`; clone config in the run loop. Unknown IDs fail through Serde. `enabled:false` accepts a valid empty array and stops sampling. Commit after focused green tests as `feat: validate selective Vitals metrics`.

### Task 11B: Sample only requested legacy metrics and publish freshness

- [ ] **Step 1: Add failing sampler and JSON tests.**

Test each requested legacy sampler runs once, unrequested compatibility fields retain default types, `sampled_metrics` contains exactly samplers that ran, and absent metrics produces eleven IDs. Add a fake GPU probe proving it is not called when `gpu` is absent. Test first network sample establishes a baseline without inventing a rate, and accepted config changes reset baselines and cancel in-flight work.

- [ ] **Step 2: Extend `Vitals` additively and thread the selected set through `Vitals::sample`.**

```rust
#[derive(Debug, Clone, Default, PartialEq, serde::Serialize)]
pub struct Vitals {
    #[serde(default)]
    pub sampled_metrics: BTreeSet<Metric>,
    pub cpu_percent: f64,
    pub cpu_available: bool,
    pub cpu_cores: Vec<f64>,
    pub memory_used_bytes: u64,
    pub memory_total_bytes: u64,
    pub swap_used_bytes: u64,
    pub swap_total_bytes: u64,
    pub temperature_c: f64,
    pub network_down_bytes_per_s: f64,
    pub network_up_bytes_per_s: f64,
    pub network_available: bool,
    pub disk_used_bytes: u64,
    pub disk_total_bytes: u64,
    pub uptime_seconds: u64,
    pub load_1: f64,
    pub load_5: f64,
    pub load_15: f64,
    pub process_count: u64,
    pub cpu_frequency_mhz: f64,
    pub gpu_percent: Option<f64>,
    pub gpu_frequency_mhz: Option<f64>,
}
```

Keep every existing field name/type unchanged. Start each sample from `Vitals::default()`, call a reader only when selected, and insert that metric after its sampler runs. Availability flags/`Option` still determine usability; `sampled_metrics` means fresh snapshot, not guaranteed hardware success. Do not run CPU's 250 ms delta, network, temperature, disk, uptime/load/process/frequency, or GPU reads for unselected metrics.

Add `Gpu::sample_selected_with(requested, probe)` around existing `sample_with`; production passes `metrics.contains(&Metric::Gpu)` and `probe_gpu`. False returns `(None, None)` without invoking the probe. Preserve NVIDIA timeout and GPU reset/re-probe behavior when selected. Update `run` to clone config, pass `config.selected()`, retain `tokio::select!` cancellation, and reset `previous`, `net_before`, `Temperature`, and `Gpu` on config change.

Run:

```sh
cargo fmt --all
cargo test -p notchfolk-daemon vitals::tests
cargo test -p notchfolk-core vitals::tests
cargo clippy -p notchfolk-daemon -p notchfolk-core --all-targets -- -D warnings
```

Expected: exit 0. Commit as `feat: sample only fresh Vitals metrics`.

## Task 12: Map visible consumers to metrics and honor freshness

- [ ] **Step 1: Create `tests/extension/vitalsConfig.test.js` with failing contract tests.**

Cover full-page flags/More, Home bars/tiles, closed CPU/temperature, unions, no consumer, deterministic order, interval fallback, absent `sampled_metrics` legacy fallback, present freshness excluding stale values, and older-daemon fan data unavailable rather than zero. Run `node --test tests/extension/vitalsConfig.test.js`; expected red: module not found.

- [ ] **Step 2: Create `gnome-extension/src/vitalsConfig.js` with this complete pure contract.**

```js
export const LEGACY_METRICS = [
    'cpu', 'memory', 'swap', 'temperature', 'network', 'disk',
    'uptime', 'load', 'processes', 'cpu_frequency', 'gpu',
];
export const METRICS = [...LEGACY_METRICS, 'fan'];
const MORE = ['disk', 'swap', 'load', 'processes', 'cpu_frequency', 'uptime'];

export function requiredMetrics({page = false, home = null, closed = 'none', flags = {}, fan = false} = {}) {
    const wanted = new Set();
    if (page) {
        for (const name of MORE)
            wanted.add(name);
        if (flags.cpu) {
            wanted.add('cpu');
            wanted.add('temperature');
        }
        if (flags.gpu)
            wanted.add('gpu');
        if (flags.memory)
            wanted.add('memory');
        if (flags.network)
            wanted.add('network');
        if (fan)
            wanted.add('fan');
    }
    if (home === 'bars') {
        for (const name of ['cpu', 'memory', 'temperature'])
            wanted.add(name);
    } else if (home === 'tiles') {
        for (const name of ['cpu', 'memory', 'temperature', 'gpu', 'disk'])
            wanted.add(name);
    }
    if (closed === 'cpu' || closed === 'temperature')
        wanted.add(closed);
    return METRICS.filter(name => wanted.has(name));
}

export function sampledMetrics(vitals) {
    return new Set(Array.isArray(vitals?.sampled_metrics)
        ? vitals.sampled_metrics
        : LEGACY_METRICS);
}

export function metricFresh(vitals, name) {
    return sampledMetrics(vitals).has(name);
}

export function fanReadings(vitals) {
    return metricFresh(vitals, 'fan') && Array.isArray(vitals?.fans) ? vitals.fans : null;
}

export function vitalsConfig({enabled, intervalSeconds, metrics}) {
    const interval = [1, 2, 5, 10].includes(intervalSeconds) ? intervalSeconds : 2;
    const config = {enabled, interval_seconds: interval};
    if (enabled)
        config.metrics = METRICS.filter(name => metrics.includes(name));
    return JSON.stringify(config);
}
```

`fanReadings` returns `null` for an older daemon, unrequested metric, or stale snapshot; `[]` remains distinct and means requested with no channels.

- [ ] **Step 3: Replace the controller's boolean-only request with the pure union while preserving visibility signals.**

Add both schema keys before any controller read: `vitals-card-look` as a string with choices `bars`/`tiles` and default `bars`, and `vitals-fan` as a Boolean default `true`. Their Settings rows arrive in Tasks 13 and 16; until then the defaults are valid and the controller passes `fan:false`.

Rename `_vitalsSamplingNeeded` to `_vitalsConsumers`, preserve its primary/mirror visibility calculations, and return `{page, home, closed}` instead of only a Boolean, with `home` set to `bars`/`tiles` from `vitals-card-look` only while that card is visible. `_syncVitals` reads page flags and interval; calls `requiredMetrics({...consumers, flags, fan})`; disables sampling when empty; and serializes through `vitalsConfig`. `_stopVitalsSampling` sends disabled config through the same helper. Add `vitals-card-look`, `vitals-fan`, `vitals-cpu`, `vitals-gpu`, `vitals-memory`, and `vitals-network` to settings that resync. `vitals-graphs` and temperature unit do not alter required metrics. Until Task 16, pass `fan:false`; Task 16 changes that input to the actual setting.

- [ ] **Step 4: Gate every existing consumer with `metricFresh` in the same commit.**

Update Home bars, closed-island CPU/temperature, and all full Vitals cards/More readings so unlisted compatibility values render unavailable, never fresh zero. Absent `sampled_metrics` takes the legacy path. Update `vitalsLifecycleTask13.test.js`, `vitalsUiTask13.test.js`, and Home/compact tests first to prove stale rejection and legacy compatibility.

Run:

```sh
node --test tests/extension/vitalsConfig.test.js tests/extension/vitalsLifecycleTask13.test.js \
  tests/extension/vitalsUiTask13.test.js tests/extension/vitalsScale.test.js \
  tests/extension/homeRules.test.js tests/extension/homeIntegration.test.js
npx eslint gnome-extension/src/vitalsConfig.js gnome-extension/src/controller.js \
  gnome-extension/src/pages/home.js gnome-extension/src/pages/vitals.js gnome-extension/src/compact.js
```

Expected: exit 0. Commit as `feat: request Vitals metrics for visible consumers`.

## Task 13: Add opt-in Home Vitals tiles backed only by daemon state

- [ ] **Step 1: Add failing `tests/extension/vitalsTiles.test.js` and extend Home layout tests.**

Cover order CPU/GPU/memory/disk, four in 2×2, three closing up with last across both columns, one/two in one column, unavailable omission, Standard/Large `tileParts`, default `bars`, immediate look changes, freshness, °F display conversion with thresholds still evaluated from raw Celsius, and invalid unit fallback to °C. Use final upstream layout expectations but Notchfolk thresholds: `loadLevel` 70/90 for CPU/GPU/memory, `storageLevel` 75/90 for disk, and `cpuTemperatureLevel` 80/95 for heat.

- [ ] **Step 2: Create `gnome-extension/src/vitalsTileRules.js`.**

```js
import {metricFresh} from './vitalsConfig.js';
import {metricAvailable} from './vitalsScale.js';

export const TILES = [['cpu', 'CPU'], ['gpu', 'GPU'], ['memory', 'Memory'], ['disk', 'Disk']];

export function shownTiles(readings) {
    return TILES.map(([name]) => name).filter(name => readings[name]?.available === true);
}

export function tilePlaces(count, {width, height, gap}) {
    const columns = count > 2 ? 2 : 1;
    const wide = Math.floor((width - gap * (columns - 1)) / columns);
    const tall = Math.floor((height - gap) / 2);
    return Array.from({length: count}, (_, at) => {
        const column = at % columns;
        const across = column === 0 && at === count - 1;
        return {
            x: column * (width - wide),
            y: Math.floor(at / columns) * (tall + gap),
            width: across ? width : wide,
            height: tall,
        };
    });
}

const TILE = {
    standard: {ring: 28, least: 20, inset: 8, tight: 5, words: 41, beside: 68},
    large: {ring: 36, least: 26, inset: 10, tight: 6, words: 45, beside: 76},
};

export function tileParts(width, large) {
    const {ring, least, inset, tight, words, beside} = large ? TILE.large : TILE.standard;
    if (width >= 3 * inset + ring + words)
        return {x: inset, ring, words: 2 * inset + ring, beside: width >= 3 * inset + ring + beside};
    const size = Math.max(least, Math.min(ring, 2 * Math.floor((width - words - 2 * tight - 2) / 2)));
    return {x: tight, ring: size, words: 2 * tight + size, beside: false};
}
```

Append this complete reading mapper to the same module; it is the only shape Home passes to `VitalsTiles`:

```js
export function homeReadings(vitals, unit = 'C') {
    const shownUnit = unit === 'F' ? 'F' : 'C';
    const cpuOK = metricFresh(vitals, 'cpu') &&
        metricAvailable(vitals?.cpu_available, vitals?.cpu_percent);
    const celsius = metricFresh(vitals, 'temperature') &&
        Number.isFinite(vitals?.temperature_c) && vitals.temperature_c > 0
        ? vitals.temperature_c : null;
    const memoryOK = metricFresh(vitals, 'memory') &&
        Number.isFinite(vitals?.memory_total_bytes) && vitals.memory_total_bytes > 0 &&
        Number.isFinite(vitals?.memory_used_bytes) && vitals.memory_used_bytes >= 0;
    const gpuOK = metricFresh(vitals, 'gpu') && Number.isFinite(vitals?.gpu_percent);
    const diskOK = metricFresh(vitals, 'disk') &&
        Number.isFinite(vitals?.disk_total_bytes) && vitals.disk_total_bytes > 0 &&
        Number.isFinite(vitals?.disk_used_bytes) && vitals.disk_used_bytes >= 0;
    const memoryShare = memoryOK ? vitals.memory_used_bytes / vitals.memory_total_bytes : 0;
    const diskShare = diskOK ? vitals.disk_used_bytes / vitals.disk_total_bytes : 0;
    return {
        cpu: {
            available: cpuOK,
            share: cpuOK ? vitals.cpu_percent / 100 : 0,
            text: cpuOK ? `${Math.round(vitals.cpu_percent)}%` : '—',
            degrees: celsius === null ? null : Math.round(shownUnit === 'F' ? celsius * 9 / 5 + 32 : celsius),
            celsius,
            unit: shownUnit,
        },
        gpu: {
            available: gpuOK,
            share: gpuOK ? vitals.gpu_percent / 100 : 0,
            text: gpuOK ? `${Math.round(vitals.gpu_percent)}%` : '—',
            degrees: null,
        },
        memory: {
            available: memoryOK,
            share: memoryShare,
            text: memoryOK ? `${Math.round(memoryShare * 100)}%` : '—',
            degrees: null,
        },
        disk: {
            available: diskOK,
            share: diskShare,
            text: diskOK ? `${Math.round(diskShare * 100)}%` : '—',
            degrees: null,
        },
    };
}
```

- [ ] **Step 3: Generate `gnome-extension/src/pages/vitalsTiles.js` from the complete final class with exact backend/identity substitutions.**

```sh
git show isle-upstream/v1.9.2:gnome-extension/src/pages/systemTiles.js > /tmp/vitalsTiles.js
sed \
  -e "s#import {loadLevel, meterDuration, temperatureLevel} from '../systemMonitor.js';#import {cpuTemperatureLevel, loadLevel, meterDuration, storageLevel} from '../vitalsScale.js';#" \
  -e "s#import {TILES, diskLevel, shownTiles, tileParts, tilePlaces} from '../systemTileRules.js';#import {TILES, shownTiles, tileParts, tilePlaces} from '../vitalsTileRules.js';#" \
  -e 's/diskLevel/storageLevel/g' \
  -e 's/temperatureLevel/cpuTemperatureLevel/g' \
  -e 's/SystemTiles/VitalsTiles/g' \
  -e 's/SystemPage/VitalsPage/g' \
  -e 's/systemMonitor.js/vitalsScale.js/g' \
  -e 's/systemTileRules.js/vitalsTileRules.js/g' \
  -e 's/Palette.RED/Palette.HOT/g' \
  -e 's/isle/notchfolk/g' \
  -e 's/Isle/Notchfolk/g' \
  /tmp/vitalsTiles.js > gnome-extension/src/pages/vitalsTiles.js
for name in cpu gpu memory disk; do
  git show "isle-upstream/v1.9.2:gnome-extension/icons/isle-${name}.svg" \
    > "gnome-extension/icons/notchfolk-${name}.svg"
done
```

Add Galyarder Labs' copyright line after the retained upstream line. Add these two constants to `palette.js` without changing existing colors:

```js
export const YELLOW = rgb('ffb748');
export const HOT = rgb('ff6961');
```

Replace the generated `Tile.update` method with this complete unit-aware version so display conversion never changes the Celsius threshold input:

```js
update({share, text, degrees = null, celsius = degrees, unit = 'C'}) {
    this._glide(share);
    this._figure.text = text;
    this._heat.text = degrees === null ? '' : `${degrees}°${unit}`;
    const level = degrees === null ? null : cpuTemperatureLevel(celsius);
    if (level !== this._heatLevel) {
        if (this._heatLevel)
            this._heat.remove_style_class_name(this._heatLevel);
        this._heatLevel = level;
        if (level)
            this._heat.add_style_class_name(level);
    }
    this.accessible_name = `${this._title} ${text}${degrees === null ? '' : `, ${degrees} °${unit}`}`;
}
```

The generated export is `VitalsTiles`; all classes/icons are `notchfolk-*`. It uses existing `Ring`, `icon`, `label`, `iconSize`, `px`, `Theme.semantic`, and `meterDuration`, with Notchfolk's `loadLevel`, `storageLevel`, `cpuTemperatureLevel`, warm `#ffb748`, and hot `#ff6961`. `update(readings, large)` returns whether any available tile exists and lays out only `shownTiles`. Readings are supplied by Home through `homeReadings(daemon.state.vitals, selectedUnit)`; no collector is imported. Verify the substitutions produce no `systemMonitor`, `systemTileRules`, `isle`, `diskLevel`, or standalone `temperatureLevel` reference before running tests.

- [ ] **Step 4: Integrate the look without changing default Bars layout.**

Add the Settings → Pages → Vitals `Home card` combo (`Bars`/`Tiles`) for the `vitals-card-look` schema key created in Task 12.

Thread optional `vitalsLook='bars'` through these exact signatures: `cardWidths(name, large = false, vitalsLook = 'bars')`, `rowWidth(names, large = false, preferred = false, vitalsLook = 'bars')`, and a `vitalsLook = 'bars'` property in `homeLayout`'s destructured input. Add tile-only widths `standard.vitals=[176,188]` and `large.vitals=[200,208]`; callers omitting the argument retain current widths. Home passes the actual setting, includes look changes in `resized`, and `expanded.js` listens to `changed::vitals-card-look` with the same `_syncWidth()` path as `home-cards`.

Import `VitalsTiles` from `pages/vitalsTiles.js` and `homeReadings` from `vitalsTileRules.js`. In `HomePage._vitalsCard`, build `VitalsTiles` lazily only for tiles and call `update(homeReadings(vitals, unit), this._large)`, where `unit` comes from `vitals-temperature-unit`. CPU displays optional converted temperature while thresholds still receive raw Celsius; GPU/memory/disk use their fresh shares. Unavailable or stale readings are omitted and remaining tiles close up. Bars keep current layout and Task 12 freshness. No fan tile.

Add Standard/Large/translucent tile CSS using existing scaling/colors. Run:

```sh
node --test tests/extension/vitalsTiles.test.js tests/extension/vitalsConfig.test.js \
  tests/extension/homeRules.test.js tests/extension/homeIntegration.test.js
glib-compile-schemas --strict --dry-run gnome-extension/schemas
npx eslint gnome-extension/src/vitalsTileRules.js gnome-extension/src/pages/vitalsTiles.js \
  gnome-extension/src/pages/home.js gnome-extension/src/homeRules.js gnome-extension/prefs.js
```

Expected: exit 0. Commit as `feat: add optional Home Vitals tiles`.

## Task 14: Add pure fan parsing and read-only hwmon discovery

- [ ] **Step 1: Add failing Rust tests before implementation.**

In `notchfolk-core`, test `parse_fan_rpm`: `"0\n"`→`Some(0)`, `"1240\n"`→`Some(1240)`, and missing/empty/negative/fractional/malformed text→`None`. Test IDs such as `hwmon0-fan1`, deterministic order, trimmed labels, and readable fallbacks containing device/channel.

In `notchfolk-daemon`, build fake hwmon trees covering multiple devices, missing labels, duplicate IDs, real zero, malformed input, disappeared channel, later reappearance, and discovery failure/recovery. Include `pwm*` fixtures and assert contents/metadata unchanged. Run focused tests; expected red.

- [ ] **Step 2: Add complete pure helpers to `crates/notchfolk-core/src/vitals.rs`.**

```rust
pub fn parse_fan_rpm(text: &str) -> Option<u64> {
    text.trim().parse::<u64>().ok()
}

pub fn fan_id(device: &str, channel: u32) -> String {
    format!("{device}-fan{channel}")
}

pub fn fan_label(device_name: &str, device: &str, channel: u32, label: Option<&str>) -> String {
    label
        .map(str::trim)
        .filter(|label| !label.is_empty())
        .map(str::to_owned)
        .unwrap_or_else(|| {
            let name = device_name.trim();
            if name.is_empty() {
                format!("{device} fan {channel}")
            } else {
                format!("{name} fan {channel}")
            }
        })
}

#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
pub struct FanReading {
    pub id: String,
    pub label: String,
    pub rpm: Option<u64>,
}
```

- [ ] **Step 3: Add a `Fans` sampler in `crates/notchfolk-daemon/src/vitals.rs` with persistent known channels.**

Use `std::fs::read_dir` and `read_to_string` only; no shell or write API. Discover `hwmon*` directories and `fan*_input` files, parse channel numbers, read optional `name` and `fan*_label`, and derive IDs from hwmon directory plus channel (`hwmon0-fan1`). Sort by ID and reject the complete discovery result on duplicate ID; on error, mark known channels unavailable and retry next sample.

Store known channels in `BTreeMap<String, FanChannel>` across samples. Every requested sample re-discovers so new devices appear and failed discovery retries. Merge new channels; disappeared/unreadable channels remain with `rpm:null`, never stale RPM. Reappearance with the same ID resumes fresh readings. No known channels returns an empty vector. Production root is `/sys/class/hwmon`; tests call `sample_in` with fake roots.

Run:

```sh
cargo fmt --all
cargo test -p notchfolk-core vitals::tests::fan
cargo test -p notchfolk-daemon vitals::tests::fan
cargo clippy -p notchfolk-core -p notchfolk-daemon --all-targets -- -D warnings
```

Expected: exit 0. Commit as `feat: discover hwmon fans read only`.

## Task 15: Integrate fan sampling and additive JSON into Vitals1

- [ ] **Step 1: Add failing integration tests for config, freshness, and JSON shape.**

Cover `metrics:["fan"]`, fan combined with other metrics, unknown IDs failing, previous config unchanged after invalid input, `fans` absent when not requested, `fans:[]` when requested with no channels, populated unsigned RPM, and `rpm:null` for known unavailable channels. Assert `sampled_metrics` includes `fan` exactly when its sampler ran and existing field types are unchanged. Run tests; expected red: `Metric::Fan` and `Vitals.fans` absent.

- [ ] **Step 2: Add `Fan` to `Metric` without adding it to `Metric::LEGACY`.**

```rust
pub enum Metric {
    Cpu,
    Memory,
    Swap,
    Temperature,
    Network,
    Disk,
    Uptime,
    Load,
    Processes,
    CpuFrequency,
    Gpu,
    Fan,
}
```

Serde `snake_case` accepts `fan`; absent metrics still means only eleven legacy IDs.

- [ ] **Step 3: Thread `Fans` through the selective sampler and run loop.**

Add to `Vitals`:

```rust
#[serde(skip_serializing_if = "Option::is_none")]
pub fans: Option<Vec<FanReading>>,
```

Add `fans: &mut Fans` and selected set to `Vitals::sample`. Only when `Metric::Fan` is selected, call `fans.sample_in(Path::new("/sys/class/hwmon"))`, assign `Some(readings)`, and insert `Metric::Fan` into `sampled_metrics`. Otherwise leave `fans=None` and do no fan discovery. Reset `Fans` on accepted config change alongside other baselines; known channels persist between samples within one config. Preserve cancellation and legacy absent-metrics behavior.

Run:

```sh
cargo fmt --all
cargo test -p notchfolk-daemon vitals::tests
cargo test -p notchfolk-core vitals::tests
cargo clippy --workspace --all-targets -- -D warnings
```

Expected: exit 0. Commit as `feat: publish per-fan RPM through Vitals1`.

## Task 16: Add Fan settings, full-page UI, and independent histories

- [ ] **Step 1: Add failing tests in `vitalsScale.test.js`, `vitalsConfig.test.js`, and a focused Fan UI contract test.**

Cover capacities 60/30/12/6 at 1/2/5/10 seconds, gap over 60000 ms, invalid omission, valid zero, independent IDs, recent-peak scale with 1000 RPM floor, `0 RPM` versus `Not available`, no section for absent/empty fans, multiple known fans with null RPM, older-daemon absence, history only while active/visible/mapped, and no Home fan request/tile. Run them; expected red.

- [ ] **Step 2: Add complete pure fan helpers to `gnome-extension/src/vitalsScale.js`.**

```js
export const FAN_SCALE_FLOOR = 1000;

export function fanScale(samples) {
    return Math.max(FAN_SCALE_FLOOR, networkPeak(samples));
}

export function fanLevel(rpm, peak) {
    return networkLevel(rpm, peak);
}

export function formatFanRpm(rpm) {
    return Number.isInteger(rpm) && rpm >= 0 ? `${rpm} RPM` : 'Not available';
}

export function fanGraphLines(history, newest, span = 60000) {
    const peak = fanScale(history.map(point => point.value));
    return history.map(point => [
        1 - (newest - point.at) / span,
        fanLevel(point.value, peak),
    ]);
}
```

Reuse `pushHistory` unchanged per fan; it already enforces capacities, gap, finite nonnegative values, and valid zero.

- [ ] **Step 3: Share the graph actor without a circular import.**

Move current private `Graph` from `pages/vitals.js` into new `pages/vitalsGraph.js`, exporting `VitalsGraph` with unchanged painting and Notchfolk classes. Import it in both `vitals.js` and new `pages/fan.js`; do not import `vitals.js` from `fan.js`.

- [ ] **Step 4: Create `gnome-extension/src/pages/fan.js` with this complete full-width scrolling implementation.**

```js
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {VERTICAL, px} from '../compat.js';
import {fanGraphLines, formatFanRpm, pushHistory} from '../vitalsScale.js';
import {label} from '../widgets.js';
import {VitalsGraph} from './vitalsGraph.js';

const FanRow = GObject.registerClass(
class FanRow extends St.BoxLayout {
    _init(id) {
        super._init({...VERTICAL, style_class: 'notchfolk-vitals-fan',
            x_expand: true, height: px(58)});
        this.id = id;
        this.history = [];
        const head = new St.BoxLayout({style_class: 'notchfolk-vitals-fan-head', x_expand: true});
        this._label = label(id, 'notchfolk-vitals-fan-label', {x_expand: true});
        this._label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        this._value = label('Not available', 'notchfolk-vitals-fan-value');
        head.add_child(this._label);
        head.add_child(this._value);
        this._graph = new VitalsGraph([0.19, 0.82, 0.35]);
        this._graph.visible = false;
        this.add_child(head);
        this.add_child(this._graph);
    }

    update(fan, {fresh, record, interval, at, graphs}) {
        const rpm = fresh && Number.isInteger(fan.rpm) && fan.rpm >= 0 ? fan.rpm : null;
        const text = typeof fan.label === 'string' && fan.label.trim() ? fan.label.trim() : this.id;
        this._label.text = text;
        this._value.text = formatFanRpm(rpm);
        this.accessible_name = `${text} ${this._value.text}`;
        if (record)
            this.history = pushHistory(this.history, rpm ?? NaN, at, interval);
        const newest = this.history.at(-1)?.at ?? at;
        this._graph.lines = [fanGraphLines(this.history, newest)];
        this._graph.visible = graphs;
    }

    clearHistory() {
        this.history = [];
        this._graph.lines = [[]];
    }
});

export const FanSection = GObject.registerClass(
class FanSection extends St.BoxLayout {
    _init() {
        super._init({...VERTICAL, style_class: 'notchfolk-vitals-fans',
            x_expand: true, height: px(170), visible: false});
        this._rows = new Map();
        this.add_child(label('Fans', 'notchfolk-vitals-fans-title'));
        this._scroll = new St.ScrollView({
            style_class: 'notchfolk-vitals-fans-scroll',
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            x_expand: true,
            height: px(132),
        });
        this._list = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-vitals-fans-list',
            x_expand: true});
        this._scroll.set_child(this._list);
        this.add_child(this._scroll);
    }

    update(fans, {fresh, record, interval, at, graphs}) {
        const seen = new Set();
        const known = (Array.isArray(fans) ? fans : []).filter(fan => {
            if (!fan || typeof fan.id !== 'string' || !fan.id || seen.has(fan.id))
                return false;
            seen.add(fan.id);
            return true;
        });
        const before = [...this._rows.keys()].join('\n');
        for (const [id, row] of this._rows) {
            if (!seen.has(id)) {
                row.destroy();
                this._rows.delete(id);
            }
        }
        known.forEach((fan, index) => {
            let row = this._rows.get(fan.id);
            if (!row) {
                row = new FanRow(fan.id);
                this._rows.set(fan.id, row);
                this._list.add_child(row);
            }
            this._list.set_child_at_index(row, index);
            row.update(fan, {fresh, record, interval, at, graphs});
        });
        const membership = before !== known.map(fan => fan.id).join('\n');
        const visible = known.length > 0;
        const changed = membership || visible !== this.visible;
        this.visible = visible;
        return changed;
    }

    clearHistory() {
        for (const row of this._rows.values())
            row.clearHistory();
    }
});
```

Non-array/absent and empty fans hide the section. Any valid known entry shows it, even with null RPM. Only fresh integer nonnegative RPM is displayed or recorded; real zero remains `0 RPM`. `record=false` neither appends nor prunes. `record=true` passes valid RPM or `NaN` to `pushHistory`, preserving zero, omitting invalid samples, and clearing gaps over 60000 ms. Rows are keyed only by stable ID and reordered to daemon order. The 132 px scroll viewport makes every row reachable; the complete section adds 170 px. Add CSS giving each row graph a 24 px height so the 58 px row is not clipped.

- [ ] **Step 5: Integrate section and setting into `VitalsPage` and controller.**

Add the Settings → Pages → Vitals switch `Fans` with read-only RPM-history wording for the `vitals-fan` schema key created in Task 12. `METRICS` already contains `fan` after `gpu`, while the separate `LEGACY_METRICS` array remains the original eleven; do not merge those arrays. Pass `fan: settings.get_boolean('vitals-fan')` only for a visible full Vitals page; Home/closed island never request it.

In `VitalsPage`, instantiate `FanSection` below the footer. Replace manual height special case with:

```js
get extraHeight() {
    return EXTRA_HEIGHT + (this._fan.visible ? 170 : 0);
}
```

After `_build()`, initialize `this.pageHeight = height + this.extraHeight`; remove old `onPageHeight` special case so `resolvedPageHeight` remains the single base-plus-extra calculation. On refresh, call `fanReadings(current)` and update with `fresh:metricFresh(current, 'fan')`, current interval, `GLib.get_monotonic_time()/1000`, and:

```js
const record = sample && this._graphs && this.active && this.visible && this.mapped;
```

Emit `extra-height-changed` when section visibility/membership changes. Turning `vitals-fan` off hides immediately, clears history, removes `fan` from next config, and emits the signal. Turning graphs off or changing interval clears fan histories as `_forget()` clears card histories. No timer is created in `FanSection`; hidden pages record nothing.

Add full-width Standard/Large/translucent CSS; the scroll viewport, not clipping, makes every row reachable. Run:

```sh
node --test tests/extension/vitalsScale.test.js tests/extension/vitalsConfig.test.js \
  tests/extension/vitalsLifecycleTask13.test.js tests/extension/vitalsUiTask13.test.js \
  tests/extension/vitalsTiles.test.js tests/extension/homeIntegration.test.js
glib-compile-schemas --strict --dry-run gnome-extension/schemas
npx eslint gnome-extension/src/vitalsScale.js gnome-extension/src/vitalsConfig.js \
  gnome-extension/src/pages/vitalsGraph.js gnome-extension/src/pages/fan.js \
  gnome-extension/src/pages/vitals.js gnome-extension/src/controller.js gnome-extension/prefs.js
cargo test -p notchfolk-daemon vitals::tests
```

Expected: exit 0. Commit as `feat: show per-fan RPM history on Vitals`.

## Task 17: Update contracts, run full verification, and deliver PR #188

- [ ] **Step 1: Update public documentation in Notchfolk's own words.**

Update `docs/product-spec.md`, `docs/vitals-spec.md`, `docs/dbus-api.md`, `docs/how-it-works.md`, affected Settings documentation, and `CHANGELOG.md` under `[Unreleased]`. Document twelve exact metric IDs, legacy absent-metrics behavior, `sampled_metrics`, optional/nullable `fans`, read-only hwmon scope, `vitals-card-look` default `bars`, `vitals-fan` default `true`, tile order, and fan history/gap/scale rules. Record ported fixes and exclusions. Do not copy Isle's version/release notes or hand-edit generated website changelog output.

- [ ] **Step 2: Run formatting and complete applicable verification.**

```sh
cargo fmt --all
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
npm ci && npx eslint
node --test tests/extension/*.test.js
gjs -m tests/extension/format.gjs.js
glib-compile-schemas --strict --dry-run gnome-extension/schemas
shellcheck get.sh install.sh uninstall.sh scripts/*.sh scripts/notchfolk-charge-limit scripts/ci/*.sh packaging/aur/update.sh
cargo deny check
```

Expected: every command exits 0. If optional GTK/whisper packages are unavailable, use only `CONTRIBUTING.md`'s documented exclusion, record exact command/missing dependency, and leave full workspace CI required. Never weaken tests or add suppressions to reach green.

- [ ] **Step 3: Inspect final diff and separate verified from pending checks.**

```sh
git status --short
git diff --check main...HEAD
git diff --stat main...HEAD
git diff --name-only main...HEAD | rg '(^|/)(isle|isle-windows)|\bisle-' || true
git diff main...HEAD -- gnome-extension/src gnome-extension/prefs.js \
  gnome-extension/schemas crates/notchfolk-core crates/notchfolk-daemon | \
  rg '^\+.*(\bisle\b|\bIsle\b|ISLE|_isle|isle-)' || true
```

Inspect for credentials, signed URLs, generated artifacts, unrelated changes, new dependencies, and changes to `tasks/plan.md`/`tasks/todo.md`. Expected: no secrets, Windows files, new runtime Isle identifiers, or unintended files. Record actual GNOME rendering, physical fan labels/RPM, GPU, multi-display, screenshots, and GNOME 46/newest Shell as pending unless evidence exists.

- [ ] **Step 4: Commit docs, push the existing branch, and update PR #188 in place.**

```sh
git add -- docs/product-spec.md docs/vitals-spec.md docs/dbus-api.md \
  docs/how-it-works.md CHANGELOG.md
git status --short
git commit -m "docs: document selective Vitals and fan histories"
git push -u origin vibe/isle-1.9.2-gnome-7d78d8
```

Stage any additional affected Settings document separately by its exact path and include it in the same documentation commit before pushing. Fill `.github/PULL_REQUEST_TEMPLATE.md` with implemented behavior, exact commands/results, and pending manual checks. Update the existing draft:

```sh
gh pr edit 188 --repo galyarderlabs/notchfolk \
  --title "$(cat /tmp/pr-title.txt)" --body-file /tmp/pr-body.md
```

Expected: `https://github.com/galyarderlabs/notchfolk/pull/188` remains the only PR. Report it and ask whether the operator wants CI monitored; do not assume approval.

## Spec coverage and self-review

- [x] Every approved capability maps to tasks: standalone fixes, final dock, motion/consumers, multi-display/Settings, OpenCode, polish, selective Vitals, Home tiles, fan backend/UI, docs, and delivery.
- [x] Windows, Isle System Monitor, branding/version/release assets, merge/giant wholesale cherry-picks, duplicate Still-working delay, fan alerts, PWM control, and Large-alert expansion are excluded.
- [x] Twelve eventual metric IDs are covered: eleven in Task 11 and `fan` with a working sampler in Task 15; no intermediate step claims an unimplemented metric.
- [x] Legacy/older-peer shapes, stale freshness, real zero versus unavailable, stable fan identity, re-probing, no-consumer shutdown, and config cancellation have focused tests.
- [x] Home tile order/layout/default and Notchfolk thresholds are consistent; Fan has no Home tile and uses independent 60-second histories with a 1000 RPM floor.
- [x] `VitalsPage.extraHeight` uses verified `resolvedPageHeight`, which adds `page.extraHeight`; Fan uses scrolling rather than a fifth narrow card.
- [x] Types are consistent: `SamplingConfig` is Clone rather than Copy, `BTreeSet<Metric>` has ordering/Serde snake-case IDs, `fans` is optional, `rpm` is `Option<u64>`, and extension null/absent/empty states remain distinct.
- [x] Each code task has exact paths, red test, implementation guidance from immutable upstream code or complete new code, focused commands, expected results, and a small commit.
- [x] Manual/hardware/GNOME-matrix evidence is not claimed. The only handoff decision left is execution mode: Subagent-Driven (recommended) or Inline Execution.
