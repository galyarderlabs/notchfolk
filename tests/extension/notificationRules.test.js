// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// Notification list and tall-page rules: `node --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

import {ABOVE_CARDS, CARD_STEP, LARGE_ABOVE_CARDS, LARGE_CARD_STEP, MORE_CARDS, ROWS_AT_ONCE, SHOWN_TEXT,
    listChanges, resolvedPageHeight, shownText, tallPageHeight} from '../../gnome-extension/src/notificationRules.js';

test('the list builds fifty cards at once and lays out at most 500 UTF-16 units of text', () => {
    assert.equal(ROWS_AT_ONCE, 50);
    assert.equal(SHOWN_TEXT, 500);
    assert.equal(shownText('Ann: see you at 8'), 'Ann: see you at 8');
    assert.equal(shownText(''), '');
    const cut = shownText('word '.repeat(20480));
    assert.equal(cut.length, SHOWN_TEXT);
    assert.ok(cut.startsWith('word word'));
});

test('a cut never splits a surrogate pair', () => {
    const cut = shownText(`${'a'.repeat(SHOWN_TEXT - 1)}🙂🙂`);
    assert.equal(cut, 'a'.repeat(SHOWN_TEXT - 1));
    assert.doesNotThrow(() => encodeURIComponent(cut));
});

test('list changes add and remove only the cards that differ', () => {
    assert.deepEqual(listChanges(['b', 'a'], ['c', 'b', 'a']), {remove: [], add: ['c']});
    assert.deepEqual(listChanges(['c', 'b', 'a'], ['c', 'a']), {remove: ['b'], add: []});
    const built = Array.from({length: ROWS_AT_ONCE}, (_, i) => `n${ROWS_AT_ONCE - 1 - i}`);
    const wanted = [`n${ROWS_AT_ONCE}`, ...built.slice(0, ROWS_AT_ONCE - 1)];
    assert.deepEqual(listChanges(built, wanted), {remove: ['n0'], add: [`n${ROWS_AT_ONCE}`]});
});

test('the taller Notifications page holds three cards more: 327 px on Standard, 387 on Large', () => {
    assert.equal(tallPageHeight(150, 1000, false), 150 + MORE_CARDS * CARD_STEP);
    assert.equal(tallPageHeight(150, 1000, false), 327);
    // Notchfolk's Large keeps the type's size, so a card is as tall on Large as on Standard.
    assert.equal(LARGE_CARD_STEP, CARD_STEP);
    assert.equal(LARGE_ABOVE_CARDS, ABOVE_CARDS);
    assert.equal(tallPageHeight(210, 1000, true), 210 + MORE_CARDS * LARGE_CARD_STEP);
    assert.equal(tallPageHeight(210, 1000, true), 387);
});

test('on a small display it grows by the whole cards that fit above the middle', () => {
    // 1280×720 with the notch in a 32 px bar: 360 − 32 − 20 below the page leaves 308, two cards.
    assert.equal(tallPageHeight(150, 308, false), 268);
    // A pill below the bar (a 78 px header): 262, one card.
    assert.equal(tallPageHeight(150, 262, false), 209);
    // 1366×768, Large in a 32 px bar: 332, two cards.
    assert.equal(tallPageHeight(210, 332, true), 328);
    // Exactly three cards' room is room enough.
    assert.equal(tallPageHeight(150, 327, false), 327);
    assert.equal(tallPageHeight(150, 326.9, false), 268);
});

test('the taller page grows only by the cards its notifications need', () => {
    // None, or one: as tall as the others.
    assert.equal(tallPageHeight(150, 1000, false, 0), 150);
    assert.equal(tallPageHeight(150, 1000, false, 1), 150);
    // The second card ends 6 px past the usual page: one card more shows it whole.
    assert.equal(tallPageHeight(150, 1000, false, 2), 209);
    assert.equal(tallPageHeight(150, 1000, false, 3), 268);
    assert.equal(tallPageHeight(150, 1000, false, 4), 327);
    assert.equal(tallPageHeight(150, 1000, false, 40), 327);
    // Large's page already holds two.
    assert.equal(tallPageHeight(210, 1000, true, 2), 210);
    assert.equal(tallPageHeight(210, 1000, true, 3), 269);
    assert.equal(tallPageHeight(210, 1000, true, 9), 387);
    // Never past the room there is.
    assert.equal(tallPageHeight(150, 262, false, 9), 209);
});

test('a page keeps its own extra height on top of Size base', () => {
    assert.equal(resolvedPageHeight({name: 'calendar', extraHeight: 24}, 150), 174);
    assert.equal(resolvedPageHeight({name: 'calendar', extraHeight: 24}, 210, null, true), 234);
    assert.equal(resolvedPageHeight({name: 'apps'}, 150), 150);
});

test('Router extra height keeps Standard and Large distinct without recursive growth', () => {
    const page = {name: 'router', extraHeight: 60};
    assert.equal(resolvedPageHeight(page, 150), 210);
    assert.equal(resolvedPageHeight(page, 210, null, true), 270);
    const source = readFileSync(new URL('../../gnome-extension/src/pages/router.js', import.meta.url), 'utf8');
    assert.match(source, /get extraHeight\(\) \{\s*return EXTRA_HEIGHT;\s*\}/);
    assert.ok(source.includes('this.pageHeight = height + this.extraHeight;'));
    assert.ok(!source.includes('this.pageHeight = height + 60;'),
        'the old recursive assignment collided with Large base 210');
});

test('Notifications tall and fit rules compose with extra height', () => {
    const page = {name: 'notifications', extraHeight: 12, cards: 9};
    assert.equal(resolvedPageHeight(page, 150), 162);
    assert.equal(resolvedPageHeight(page, 150, 1000), 327 + 12);
    assert.equal(resolvedPageHeight(page, 150, 1000, false, 2), 209 + 12);
    assert.equal(resolvedPageHeight(page, 210, 1000, true), 387 + 12);
    assert.equal(resolvedPageHeight({name: 'calendar', extraHeight: 12, cards: 9}, 150, 1000), 162,
        'another page never uses the Notifications room');
});

test('with no room for a whole card more the page is as tall as the others, never shorter', () => {
    assert.equal(tallPageHeight(150, 208, false), 150);
    assert.equal(tallPageHeight(210, 258, true), 210);
    assert.equal(tallPageHeight(150, 120, false), 150);
    assert.equal(tallPageHeight(210, -40, true), 210);
});
