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
