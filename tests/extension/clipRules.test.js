// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// How clipboard cards show thumbnails, and when the history shows while the screen is shared or recorded:
// `node --experimental-default-type=module --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

import {
    CARD_PICTURE, HIDE_WHILE_SHARING, LARGE_PICTURE,
    clipsVisibility, clipboardHeight, pasteForInput, stepSelection, thumbSize,
} from '../../gnome-extension/src/clipRules.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const schema = readFileSync(resolve(root, 'gnome-extension/schemas/org.gnome.shell.extensions.notchfolk.gschema.xml'), 'utf8');
const prefs = readFileSync(resolve(root, 'gnome-extension/prefs.js'), 'utf8');
const shelf = readFileSync(resolve(root, 'gnome-extension/src/pages/shelf.js'), 'utf8');

test('a full thumbnail covers the card at 1× and 2×', () => {
    assert.equal(thumbSize(272, 216, 1), 'cover');
    assert.equal(thumbSize(272, 216, 2), 'cover');
    // Past 2× it still fills the card, a little soft.
    assert.equal(thumbSize(272, 216, 3), 'cover');
});

test('a thin strip is shown at its own pixels, not blown up', () => {
    // 1913×56 becomes 272×56: 56 rows never stretched to the card's height.
    assert.equal(thumbSize(272, 56, 1), '272px');
    assert.equal(thumbSize(272, 56, 2), '136px');
});

test('a short screenshot covers at 1× and keeps its pixels at 2×', () => {
    // 417×137 becomes 272×137.
    assert.equal(thumbSize(272, 137, 1), 'cover');
    assert.equal(thumbSize(272, 137, 2), '136px');
    assert.equal(thumbSize(272, 137, 1.5), '181px');
});

test('a tall image is sized by its height', () => {
    assert.equal(thumbSize(100, 216, 1), 'auto 216px');
    assert.equal(thumbSize(100, 216, 2), 'auto 108px');
});

test('a small icon stays its own size', () => {
    assert.equal(thumbSize(32, 32, 1), '32px');
    assert.equal(thumbSize(32, 32, 2), '16px');
});

test("an older notchfolkd's thumbnail covers, as before", () => {
    assert.equal(thumbSize(undefined, undefined, 2), 'cover');
    assert.equal(thumbSize(null, null, 1), 'cover');
});

test('the picture defaults to the standard card, so existing calls are unchanged', () => {
    assert.deepEqual(CARD_PICTURE, [136, 108]);
    assert.deepEqual(LARGE_PICTURE, [166, 162]);
    for (const [w, h, d] of [[272, 216, 1], [272, 216, 2], [272, 56, 2], [100, 216, 2], [32, 32, 1]])
        assert.equal(thumbSize(w, h, d), thumbSize(w, h, d, CARD_PICTURE));
});

test("a card's own thumbnail covers Large at 1× and keeps its pixels at 2×, never blown up", () => {
    // 272×216 on Large's 166×162 picture: enough to cover at 1×, short of it at 2×.
    assert.equal(thumbSize(272, 216, 1, LARGE_PICTURE), 'cover');
    assert.equal(thumbSize(272, 216, 2, LARGE_PICTURE), '136px');
    assert.equal(thumbSize(272, 216, 3, LARGE_PICTURE), '136px');
});

test("a thumbnail made for Large's picture covers it at 1× and 2×", () => {
    // 332×324 is 166×162 at 2×.
    assert.equal(thumbSize(332, 324, 1, LARGE_PICTURE), 'cover');
    assert.equal(thumbSize(332, 324, 2, LARGE_PICTURE), 'cover');
});

test("a tall image on Large's card is sized by its height", () => {
    assert.equal(thumbSize(100, 324, 2, LARGE_PICTURE), 'auto 162px');
});

test("an older notchfolkd's thumbnail covers on Large too", () => {
    assert.equal(thumbSize(undefined, undefined, 2, LARGE_PICTURE), 'cover');
});

test('while sharing, the history stays hidden by default, as before the option existed', () => {
    assert.deepEqual(clipsVisibility({history: true, sharing: true, hideWhileSharing: true}),
        {off: false, hidden: true});
});

test('with hiding while sharing off, the cards stay visible to whoever is watching', () => {
    assert.deepEqual(clipsVisibility({history: true, sharing: true, hideWhileSharing: false}),
        {off: false, hidden: false});
});

test('not sharing, nothing is hidden whatever the option says', () => {
    for (const hideWhileSharing of [true, false])
        assert.deepEqual(clipsVisibility({history: true, sharing: false, hideWhileSharing}),
            {off: false, hidden: false});
});

test('history off keeps the tab off, sharing or not', () => {
    assert.deepEqual(clipsVisibility({history: false, sharing: false, hideWhileSharing: true}),
        {off: true, hidden: false});
    assert.deepEqual(clipsVisibility({history: false, sharing: true, hideWhileSharing: true}),
        {off: true, hidden: true});
    assert.deepEqual(clipsVisibility({history: false, sharing: true, hideWhileSharing: false}),
        {off: true, hidden: false});
});

test('the schema declares the key as a boolean, on by default', () => {
    const key = schema.match(new RegExp(`<key name="${HIDE_WHILE_SHARING}"[\\s\\S]*?</key>`))?.[0];
    assert.ok(key, `the schema has no ${HIDE_WHILE_SHARING} key`);
    assert.match(key, /type="b"/);
    assert.match(key, /<default>true<\/default>/);
});

test('Settings offers the switch, greyed out while the Shelf page or the history is off', () => {
    assert.ok(prefs.includes(`switchRow(settings, '${HIDE_WHILE_SHARING}'`),
        'prefs.js has no switch row bound to the key');
    assert.ok(prefs.includes("hiding.sensitive = !off && settings.get_boolean('clipboard-history')"),
        'the switch does not follow the Shelf page and the history switch');
});

test('the Shelf gate goes through clipsVisibility and follows both keys', () => {
    assert.ok(shelf.includes("import {HIDE_WHILE_SHARING, clipboardHeight, clipsVisibility, pasteForInput} from '../clipRules.js';"),
        'shelf.js does not import the clipboard rules from clipRules.js');
    assert.ok(shelf.includes("['clipboard-history', HIDE_WHILE_SHARING]"),
        'shelf.js does not refresh the cards when either key changes');
    assert.ok(shelf.includes('hideWhileSharing: this._settings.get_boolean(HIDE_WHILE_SHARING)'),
        '_updateClips does not read the option');
    assert.ok(!shelf.includes('hidden: Boolean(this._sharing)'),
        'the unconditional hide while sharing is still there');
});

test('other sensitive surfaces keep their automatic protection while sharing', () => {
    // The option scopes to the clipboard history alone: notifications, the call preview and the alert shown
    // never read it, and keep hiding what they hid before.
    for (const file of ['src/pages/notifications.js', 'src/pages/call.js', 'src/alerts.js', 'src/controller.js']) {
        const source = readFileSync(resolve(root, 'gnome-extension', file), 'utf8');
        assert.ok(!source.includes(HIDE_WHILE_SHARING),
            `${file} must not read the clipboard option`);
    }
    const notifications = readFileSync(resolve(root, 'gnome-extension/src/pages/notifications.js'), 'utf8');
    assert.ok(notifications.includes("const text = this._sharing ? '' :"),
        'notifications no longer leave out what a notification says while sharing');
    const call = readFileSync(resolve(root, 'gnome-extension/src/pages/call.js'), 'utf8');
    assert.ok(call.includes("return {hint: 'Hidden while sharing'};"),
        'the call preview no longer hides while sharing');
});

test('stepSelection moves linearly in horizontal and one-column vertical modes', () => {
    assert.equal(stepSelection(0, 5, {dx: -1}, {vertical: false, columns: 3}), 0);
    assert.equal(stepSelection(0, 5, {dx: 1}, {vertical: false, columns: 3}), 1);
    assert.equal(stepSelection(2, 5, {dy: -1}, {vertical: false, columns: 3}), 1);
    assert.equal(stepSelection(2, 5, {dy: 1}, {vertical: false, columns: 3}), 3);
    assert.equal(stepSelection(2, 5, {dy: 1}, {vertical: true, columns: 1}), 3);
    assert.equal(stepSelection(4, 5, {dy: 1}, {vertical: true, columns: 1}), 4);
});

test('stepSelection navigates two and three column grids including incomplete final rows', () => {
    const grid3 = {vertical: true, columns: 3};
    assert.equal(stepSelection(0, 7, {dx: 1}, grid3), 1);
    assert.equal(stepSelection(2, 7, {dx: 1}, grid3), 3);
    assert.equal(stepSelection(3, 7, {dx: -1}, grid3), 2);
    assert.equal(stepSelection(2, 7, {dy: -1}, grid3), 2);
    assert.equal(stepSelection(2, 7, {dy: 1}, grid3), 5);
    assert.equal(stepSelection(5, 7, {dy: 1}, grid3), 6);
    assert.equal(stepSelection(4, 7, {dy: 1}, grid3), 6);
    assert.equal(stepSelection(6, 7, {dy: 1}, grid3), 6);
    assert.equal(stepSelection(6, 7, {dy: -1}, grid3), 3);
    const grid2 = {vertical: true, columns: 2};
    assert.equal(stepSelection(0, 5, {dy: 1}, grid2), 2);
    assert.equal(stepSelection(1, 5, {dy: 1}, grid2), 3);
    assert.equal(stepSelection(3, 5, {dy: 1}, grid2), 4);
    assert.equal(stepSelection(4, 5, {dy: -1}, grid2), 2);
    assert.equal(stepSelection(4, 5, {dy: 1}, grid2), 4);
});

test('stepSelection clamps empty, invalid, and out-of-range selections', () => {
    assert.equal(stepSelection(0, 0, {dx: 1}, {vertical: true, columns: 2}), 0);
    assert.equal(stepSelection(4, -2, {dy: 1}, {vertical: true, columns: 2}), 0);
    assert.equal(stepSelection(99, 5, {dx: 1}, {vertical: true, columns: 3}), 4);
    assert.equal(stepSelection(-4, 5, {dx: -1}, {vertical: true, columns: 3}), 0);
    assert.equal(stepSelection(1, 5, {dy: 1}, {vertical: true, columns: 0}), 2);
});

test('clipboardHeight presents 360 vertically without rewriting a saved horizontal choice', () => {
    assert.equal(clipboardHeight({vertical: false, hasSavedValue: false, fallbackHeight: 150}), 150);
    assert.equal(clipboardHeight({vertical: true, hasSavedValue: false, fallbackHeight: 150}), 360);
    assert.equal(clipboardHeight({vertical: true, hasSavedValue: false, fallbackHeight: 210}), 360);
    assert.equal(clipboardHeight({vertical: true, hasSavedValue: true, savedHeight: 150, fallbackHeight: 150}), 150);
    assert.equal(clipboardHeight({vertical: false, hasSavedValue: true, savedHeight: 500, fallbackHeight: 150}), 500);
    assert.equal(clipboardHeight({vertical: true, hasSavedValue: true, savedHeight: 500, fallbackHeight: 150}), 500);
});

test('pasteForInput keeps keyboard and mouse choices independent', () => {
    assert.equal(pasteForInput(true, {keyboard: true, mouse: false}), true);
    assert.equal(pasteForInput(true, {keyboard: false, mouse: true}), false);
    assert.equal(pasteForInput(false, {keyboard: true, mouse: false}), false);
    assert.equal(pasteForInput(false, {keyboard: false, mouse: true}), true);
});

test('clipboard layout schema is additive with the approved defaults and ranges', () => {
    const block = key => schema.match(new RegExp(`<key name="${key}"[\\s\\S]*?</key>`))?.[0];
    const layout = block('clipboard-layout');
    assert.ok(layout);
    assert.match(layout, /type="s"/);
    assert.match(layout, /<choice value="horizontal"\/>/);
    assert.match(layout, /<choice value="vertical"\/>/);
    assert.match(layout, /<default>'horizontal'<\/default>/);
    for (const [key, min, max, fallback] of [
        ['clipboard-columns', 1, 3, 1],
        ['clipboard-width', 400, 1200, 600],
        ['clipboard-height', 150, 800, 150],
    ]) {
        const keyBlock = block(key);
        assert.ok(keyBlock, key);
        assert.match(keyBlock, /type="i"/);
        assert.match(keyBlock, new RegExp(`<range min="${min}" max="${max}"/>`));
        assert.match(keyBlock, new RegExp(`<default>${fallback}</default>`));
    }
    const keyboard = block('clipboard-paste-keyboard');
    assert.ok(keyboard);
    assert.match(keyboard, /type="b"/);
    assert.match(keyboard, /<default>true<\/default>/);
    const mouse = block('clipboard-paste-mouse');
    assert.ok(mouse);
    assert.match(mouse, /type="b"/);
    assert.match(mouse, /<default>false<\/default>/);
});

test('Settings exposes every clipboard option without rewriting the saved height', () => {
    assert.ok(prefs.includes("choiceRow(settings, 'clipboard-layout'"));
    assert.ok(prefs.includes("choiceRow(settings, 'clipboard-columns'"));
    assert.ok(prefs.includes("spinRow(settings, 'clipboard-width'"));
    assert.ok(prefs.includes("spinRow(settings, 'clipboard-height'"));
    assert.ok(prefs.includes("switchRow(settings, 'clipboard-paste-keyboard'"));
    assert.ok(prefs.includes("switchRow(settings, 'clipboard-paste-mouse'"));
    assert.doesNotMatch(prefs, /set_int\('clipboard-height'|reset\('clipboard-height'/);
});
