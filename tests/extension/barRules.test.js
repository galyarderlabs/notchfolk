// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The top bar beside other extensions and signs in a short bar: `node --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {alongTop, centreRoom, SIGN_CLEAR, fitSigns} from '../../gnome-extension/src/barRules.js';
import * as rules from '../../gnome-extension/src/barRules.js';

const monitor = {x: 0, y: 0, width: 1280, height: 720};

test('the bar where GNOME puts it, or floating a little lower, runs along the top', () => {
    assert.equal(alongTop({monitor, x: 0, y: 0}), true);
    // Dash to Panel's margins.
    assert.equal(alongTop({monitor, x: 8, y: 8}), true);
});

test('a bar slid above the display for a moment is still the top bar', () => {
    // Hide Top Bar slides it up by its height: the island keeps its place, the bar comes back to it.
    assert.equal(alongTop({monitor, x: 0, y: -34}), true);
});

test('a bar at the bottom, or on another display, is not along the top', () => {
    // Just Perfection's and Dash to Panel's bottom bar.
    assert.equal(alongTop({monitor, x: 0, y: 686}), false);
    assert.equal(alongTop({monitor, x: 0, y: 672}), false);
    assert.equal(alongTop({monitor: {x: 1280, y: 0, width: 1920, height: 1080}, x: 0, y: 0}), false);
});

test('a bar kept for the overview alone leaves the desktop without one', () => {
    // Just Perfection's Panel off: GNOME's bar shows in the overview only.
    assert.equal(alongTop({monitor, x: 0, y: 0, overviewOnly: true}), false);
});

test('with no display yet, the bar is taken as along the top', () => {
    assert.equal(alongTop({monitor: null, x: 0, y: 0}), true);
});

test('shell bars are recognized by geometry and only a centred clock sits under the island', () => {
    const display = {x: 0, y: 0, width: 1920, height: 1080};
    assert.equal(rules.isTopBar?.({x: 0, y: 0, width: 1920, height: 32}, display), true);
    assert.equal(rules.isTopBar?.({x: 0, y: 200, width: 1920, height: 32}, display), false);
    assert.equal(rules.clockUnderIsland?.({centre: 960, monitor: {x: 0, width: 1920}, island: 300}), true);
    assert.equal(rules.clockUnderIsland?.({centre: 1100, monitor: {x: 0, width: 1920}, island: 300}), true);
    assert.equal(rules.clockUnderIsland?.({centre: 1120, monitor: {x: 0, width: 1920}, island: 300}), false);
    assert.equal(rules.clockUnderIsland?.({centre: 800, monitor: {x: 0, width: 1920}, island: 300}), false);
    assert.equal(rules.clockUnderIsland?.({centre: 100, monitor: {x: 0, width: 1920}, island: 300}), false);
});

test('alone in the centre, the island keeps its own width', () => {
    assert.equal(centreRoom(154, 0, 0), 154);
});

test('items on one side of the island widen its room on the other, so it stays all of the island\'s', () => {
    // GNOME centres the whole box: [room][items] round the bar's middle. The room grows by the items' width, and its
    // right edge lands on the island's right edge.
    const island = 154, items = 228;
    const room = centreRoom(island, 0, items);
    assert.equal(room, island + items);
    const boxLeft = -(room + items) / 2;
    assert.equal(boxLeft + room, island / 2);
    assert.ok(boxLeft <= -island / 2);
    // Mirrored for items before it.
    assert.equal(centreRoom(island, items, 0), island + items);
});

test('items on both sides widen the room by what one side has more', () => {
    assert.equal(centreRoom(154, 40, 100), 214);
    assert.equal(centreRoom(154, 100, 100), 154);
});

test('a sign in a short bar keeps clear of the island, and keeps its size when the body allows it', () => {
    const sizes = {clock: 140, art: 24, artRadius: 6, moon: 14, call: 16, bot: 19};
    // A 34 px bar with the space below the island: a 30 px body, the cover as it is, ring and bars as wide.
    assert.deepEqual(fitSigns(sizes, 30), {...sizes, ring: 24, bars: 20});
    // A 28 px bar with the space: a 24 px island, the cover 20 px and everything with it.
    assert.deepEqual(fitSigns(sizes, 24), {...sizes, art: 20, artRadius: 5, ring: 20, bars: 16, bot: 16});
    assert.equal(fitSigns(sizes, 24).art, 24 - 2 * SIGN_CLEAR);
    // Never smaller than can be made out.
    assert.equal(fitSigns(sizes, 4).art, 12);
});

test('every sign is centred to the pixel: as odd or even as the body it sits in', () => {
    const sizes = {clock: 140, art: 24, artRadius: 6, moon: 14, call: 16, bot: 19};
    for (let body = 16; body <= 48; body++) {
        const fitted = fitSigns(sizes, body);
        for (const sign of ['art', 'ring', 'bars'])
            assert.equal((body - fitted[sign]) % 2, 0, `${sign} in a ${body} px body`);
        assert.equal(fitted.ring, fitted.art);
        assert.ok(fitted.art <= sizes.art);
    }
    // At a display's scale too, in the stage pixels it is drawn in.
    for (const scale of [1.25, 1.5, 1.73, 2, 2.5, 3.46]) {
        for (const body of [28, 30, 32, 34].map(height => Math.round(height * scale))) {
            const fitted = fitSigns(sizes, body, scale);
            const art = Math.round(fitted.art * scale), bars = Math.round(fitted.bars * scale);
            assert.ok(Math.abs(fitted.art * scale - art) < 1e-9, `whole stage px at ${scale}`);
            assert.equal((body - art) % 2, 0, `cover in a ${body} px body at ${scale}`);
            assert.equal((body - bars) % 2, 0, `bars in a ${body} px body at ${scale}`);
            assert.equal((body - Math.round(fitted.moon * scale)) % 2, 0, `the moon in a ${body} px body at ${scale}`);
        }
    }
});

test('items of the bar stay in order for as long as they fit', () => {
    assert.equal(rules.fitCount?.([20, 30, 40], 100), 3);
    assert.equal(rules.fitCount?.([20, 30, 40], 89), 2);
    assert.equal(rules.fitCount?.([20, 30, 40], 50), 2);
    assert.equal(rules.fitCount?.([20, 30, 40], 19), 0);
    assert.equal(rules.fitCount?.([], 0), 0);
    assert.equal(rules.fitCount?.([20, 300, 10], 100), 1);
});

test('other extensions’ items all show while they fit, with no “+n”', () => {
    assert.deepEqual(rules.overflowRange?.([30, 30, 30], 90, 28), {from: 0, to: 3, hidden: 0, pages: 1});
    assert.deepEqual(rules.overflowRange?.([], 0, 28), {from: 0, to: 0, hidden: 0, pages: 1});
});

test('those with no room wait behind “+n”: the ones nearest the system’s stay, each click shows the ones before, round again', () => {
    const widths = [30, 30, 30, 30, 30];
    assert.deepEqual(rules.overflowRange?.(widths, 100, 28), {from: 3, to: 5, hidden: 3, pages: 3});
    assert.deepEqual(rules.overflowRange?.(widths, 100, 28, 1), {from: 1, to: 3, hidden: 3, pages: 3});
    assert.deepEqual(rules.overflowRange?.(widths, 100, 28, 2), {from: 0, to: 1, hidden: 4, pages: 3});
    assert.deepEqual(rules.overflowRange?.(widths, 100, 28, 3), {from: 3, to: 5, hidden: 3, pages: 3});
    const many = Array.from({length: 40}, (_item, i) => 20 + (i % 7) * 9);
    const pages = rules.overflowRange?.(many, 300, 28);
    assert.ok(pages, 'overflowRange is implemented');
    const seen = [];
    for (let page = 0; page < pages.pages; page++) {
        const {from, to} = rules.overflowRange(many, 300, 28, page);
        for (let i = from; i < to; i++)
            seen.push(i);
    }
    assert.deepEqual(seen.sort((a, b) => a - b), many.map((_item, i) => i));
    assert.deepEqual(rules.overflowRange?.(widths, 40, 28), {from: 5, to: 5, hidden: 5, pages: 1});
    assert.deepEqual(rules.overflowRange?.(widths, -10, 28), {from: 5, to: 5, hidden: 5, pages: 1});
    for (let room = 0; room < 200; room += 7) {
        const range = rules.overflowRange?.(widths, room, 28);
        assert.ok(range, 'overflowRange returns a range');
        assert.equal(range.to - range.from + range.hidden, widths.length);
        assert.ok(!range.hidden || (range.to - range.from) * 30 + 28 <= Math.max(room, 28));
    }
});
