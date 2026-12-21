// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// Regression guards for the layout fixes reviewed in island.js, expanded.js and controller.js. Those modules
// register GObject classes at module scope and import gi://, so node cannot import them; as tabIcons.test.js and
// layoutSettings.test.js do, the source is read as text and the fixed shape of each guard is asserted. A guard
// removed or reverted fails here.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = name => readFileSync(resolve(root, 'gnome-extension/src', name), 'utf8');

/** A class method's source, from its signature to its closing brace at class-body indent (4 spaces). */
function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end);
}

test('the pillGap setter stores the rest gap but resets the live gap spring only when not tabbed', () => {
    // Resting as a tab the gap spring is the tab's own, held at 0; resetting it to a new pill gap would drop the
    // tab off the top edge. Only the stored rest gap changes then, and the island aims at it when it comes back.
    const setter = method(read('island.js'), 'set pillGap(gap) {');
    assert.match(setter, /this\._restGap = gap;/, 'the setter always stores the rest gap');
    assert.match(setter, /if \(!this\._tabbed\)\s*this\._gap\.reset\(gap \?\? 0\);/,
        'the gap spring is reset only when the island is not tabbed');
    assert.strictEqual((setter.match(/this\._gap\.reset/g) || []).length, 1,
        'the setter has no unconditional gap-spring reset beside the guarded one');
    assert.match(setter, /this\._sync\(\);/, 'the setter still re-renders');
});

test('coming back from a tab aims the gap at the current rest gap, not the stale tab-time one', () => {
    // Settings → Shape may have changed the gap while the island rested as a tab; the come-back aim uses the
    // current rest gap rather than the gap captured when the tab began.
    const setTab = method(read('island.js'), '_setTab(on) {');
    assert.match(setTab, /this\._aim\(\{\.\.\.this\._untabbed, gap: this\._restGap === null \? undefined : this\._restGap\}\)/,
        'the come-back aim overrides the stored gap with the current rest gap');
});

test('the tab name remeasure keys the measured width by page, not the build-time index', () => {
    // A tab-order change reorders `_pages`; this base keys `_nameWidths` by page name. A numeric-index fallback
    // would read another page's entry after a reorder and could skip the remeasure this scale change needs.
    const expanded = read('expanded.js');
    assert.match(expanded,
        /name\.connect\('resource-scale-changed', \(\) => \{\s*if \(!this\._nameWidths\.has\(page\.name\) \|\| this\._remeasure\)\s*return;/,
        'the scale-changed handler looks the captured page up by name');
    assert.doesNotMatch(expanded, /_nameWidths\.has\(this\._pages\.indexOf\(page\)\)/,
        'a numeric-index fallback can read the wrong page after a reorder');
});

test('the tab-open timer will not expand over an alert, greeting or the assistant that took over', () => {
    // The timer is scheduled from the resting tab (presentation 'compact'); if an alert, a greeting or the
    // assistant took over during the rest, opening now would dismiss it (see `expand`). The guard is asserted as
    // its own condition, not a file-wide search, so a presentation check elsewhere cannot satisfy it.
    const controller = read('controller.js');
    assert.match(controller, /if \(!this\._island\.hovered \|\|\s*this\._expandWanted \|\|\s*this\._presentation !== 'compact'\)/,
        'the tab-open timer bails once the presentation has left compact');
});

test('the island destroy handler stops following focus-window, so no actor is read after the Shell takes it', () => {
    // GNOME Shell shutting down takes the island with the stage while the display outlives it, its windows still
    // going (Xwayland's as it ends): the focus handler would read the gone island. Disconnected here, a later
    // `destroy()` must not disconnect the same id again.
    const controller = read('controller.js');
    const start = controller.indexOf("this._island.connect('destroy', () => {");
    assert.notEqual(start, -1, 'missing the island destroy handler');
    const handler = controller.slice(start, controller.indexOf('});', start));
    assert.match(handler, /if \(this\._focusChanged\)\s*global\.display\.disconnect\(this\._focusChanged\);/,
        'the destroy handler disconnects focus-window only while still connected');
    assert.match(handler, /this\._focusChanged = 0;/,
        'the destroy handler resets the id so a later destroy never disconnects it twice');
});

test('_syncScanout reads the showing monitors lazily, never a destroyed island', () => {
    // Windows still go after the island is gone; an eager `shownOn` array would read `this._island.visible`
    // once the Shell has taken it, where the lazy reader is never called (`_destroying` short-circuits first).
    const scanout = method(read('controller.js'), '_syncScanout() {');
    assert.match(scanout, /const shownOn = \(\) => \[/, 'shownOn is a lazy reader, not an eager array');
    assert.match(scanout, /shownOn\(\)\.some\(/, 'the lazy reader is called only where the monitors are needed');
});

test('the window group visibility re-syncs fullscreen, and both destroy paths let it go', () => {
    // The overview over a full-screen app shows the island and its alerts and takes them back as it closes:
    // window_group's notify::visible is what says so (mirror.js keeps its own connection; the main controller
    // had none). Both destroy paths disconnect it, guarded where the build may not have reached it.
    const controller = read('controller.js');
    assert.match(controller,
        /this\._windowsShown = global\.window_group\.connect\('notify::visible', \(\) => this\._syncFullscreen\(\)\);/,
        'the main controller follows the window group visibility into _syncFullscreen');
    const destroy = method(controller, 'destroy() {');
    assert.match(destroy, /if \(this\._focusChanged\)\s*global\.display\.disconnect\(this\._focusChanged\);\s*this\._focusChanged = 0;/,
        'destroy() disconnects focus-window only while connected, and resets the id');
    assert.match(destroy, /global\.window_group\.disconnect\(this\._windowsShown\);/,
        'destroy() disconnects the window-group watch');
    const partial = method(controller, '_destroyPartial() {');
    assert.match(partial, /if \(this\._windowsShown\)\s*global\.window_group\.disconnect\(this\._windowsShown\);/,
        '_destroyPartial() disconnects the window-group watch only if it was connected');
    assert.match(partial, /this\._focusChanged = 0;/, '_destroyPartial() resets the focus-window id');
});

test('a press dragged off the island re-reads the hover when the button is let go over a window', () => {
    // The press holds the pointer, so its leave never comes and a release over a window goes to the window, past
    // the shell: without the cursor-tracker watch the island would stay hovered forever.
    const island = read('island.js');
    const press = method(island, 'vfunc_button_press_event() {');
    assert.match(press, /tracker\.connect\('position-invalidated', \(\) => \{/,
        'the press watches the cursor tracker');
    assert.match(press, /if \(global\.get_pointer\(\)\[2\] & PRESSED\)\s*return;/,
        'the watch waits until no button is held');
    assert.match(press, /this\._unwatchRelease\(\);\s*this\.syncHover\(\);/,
        'once let go, the watch ends and the hover is read again');
    assert.match(method(island, 'vfunc_button_release_event() {'), /this\._unwatchRelease\(\);/,
        'a release on the island ends the watch');
    assert.match(method(island, '_onDestroy() {'), /this\._unwatchRelease\(\);/,
        'destroying the island ends the watch');
});
