// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// Notification list and tall-page rules: `node --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

import {ABOVE_CARDS, CARD_STEP, LARGE_ABOVE_CARDS, LARGE_CARD_STEP, MORE_CARDS, ROWS_AT_ONCE, SHOWN_TEXT,
    groupCaptions, listChanges, listOrder, resolvedPageHeight, shownText, tallPageHeight, urgencyClass, urgencyRank}
    from '../../gnome-extension/src/notificationRules.js';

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

test('the taller Notifications page holds three cards more: 276 px on Standard, 342 on Large', () => {
    assert.equal(tallPageHeight(150, 1000, false), 150 + MORE_CARDS * CARD_STEP);
    assert.equal(tallPageHeight(150, 1000, false), 276);
    assert.equal(CARD_STEP, 42);
    assert.equal(LARGE_CARD_STEP, 44);
    assert.equal(ABOVE_CARDS, 38);
    assert.equal(LARGE_ABOVE_CARDS, 40);
    assert.equal(tallPageHeight(210, 1000, true), 210 + MORE_CARDS * LARGE_CARD_STEP);
    assert.equal(tallPageHeight(210, 1000, true), 342);
});

test('on a small display it grows by the whole cards that fit above the middle', () => {
    // 1280×720 with the notch in a 32 px bar: 360 − 32 − 20 below the page leaves 308, three cards.
    assert.equal(tallPageHeight(150, 308, false), 276);
    // A pill below the bar (a 78 px header): 262, two cards.
    assert.equal(tallPageHeight(150, 262, false), 234);
    // 1366×768, Large in a 32 px bar: 332, two cards.
    assert.equal(tallPageHeight(210, 332, true), 298);
    // Exactly three cards' room is room enough.
    assert.equal(tallPageHeight(150, 276, false), 276);
    assert.equal(tallPageHeight(150, 275.9, false), 234);
});

test('the taller page grows only by the cards its notifications need', () => {
    // None, or up to two: as tall as the others.
    assert.equal(tallPageHeight(150, 1000, false, 0), 150);
    assert.equal(tallPageHeight(150, 1000, false, 2), 150);
    // The third card ends past the usual page: one card more shows it whole.
    assert.equal(tallPageHeight(150, 1000, false, 3), 192);
    assert.equal(tallPageHeight(150, 1000, false, 4), 234);
    assert.equal(tallPageHeight(150, 1000, false, 5), 276);
    assert.equal(tallPageHeight(150, 1000, false, 40), 276);
    // Large's page already holds three.
    assert.equal(tallPageHeight(210, 1000, true, 3), 210);
    assert.equal(tallPageHeight(210, 1000, true, 4), 254);
    assert.equal(tallPageHeight(210, 1000, true, 9), 342);
    // Never past the room there is.
    assert.equal(tallPageHeight(150, 200, false, 9), 192);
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
    assert.equal(resolvedPageHeight(page, 150, 1000), 276 + 12);
    assert.equal(resolvedPageHeight(page, 150, 1000, false, 2), 150 + 12);
    assert.equal(resolvedPageHeight(page, 210, 1000, true), 342 + 12);
    assert.equal(resolvedPageHeight({name: 'calendar', extraHeight: 12, cards: 9}, 150, 1000), 162,
        'another page never uses the Notifications room');
});

test('with no room for a whole card more the page is as tall as the others, never shorter', () => {
    assert.equal(tallPageHeight(150, 191, false), 150);
    assert.equal(tallPageHeight(210, 253, true), 210);
    assert.equal(tallPageHeight(150, 120, false), 150);
    assert.equal(tallPageHeight(210, -40, true), 210);
});

test('critical notifications lead the list, low ones end it, newest first within each', () => {
    const n = (id, urgency) => ({id, urgency});
    const order = listOrder([n('a', 1), n('b', 0), n('c', 3), n('d', 2), n('e', 3), n('f', 0)]);
    assert.deepEqual(order.map(each => each.id), ['c', 'e', 'a', 'd', 'b', 'f']);
    assert.deepEqual(listOrder([]), []);
    assert.equal(urgencyRank(undefined), 1);
});

test('a list of more than one kind names them: Now over the ordinary ones, Earlier over the low ones', () => {
    assert.deepEqual(groupCaptions([0, 1, 1, 2]), [null, 'Now', null, 'Earlier']);
    assert.deepEqual(groupCaptions([1, 2, 2]), ['Now', 'Earlier', null]);
    assert.deepEqual(groupCaptions([0, 0, 2]), [null, null, 'Earlier']);
    assert.deepEqual(groupCaptions([1, 1, 1]), [null, null, null]);
    assert.deepEqual(groupCaptions([0]), [null]);
    assert.deepEqual(groupCaptions([]), []);
});

test('a card says a low or a critical urgency, and nothing of any other', () => {
    assert.deepEqual([0, 1, 2, 3, undefined, null].map(urgencyClass), ['low', '', '', 'critical', '', '']);
});
