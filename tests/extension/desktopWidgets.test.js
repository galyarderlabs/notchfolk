// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {bounds, firstFree, fits, gridFor, parseLayout, placeCards} from '../../gnome-extension/src/desktopWidgets/layout.js';

const display = (id, width, height) => ({id, grid: gridFor({width, height})});
const clock = (id, monitor, column = 0, row = 0, size = 'small') =>
    ({id, monitor, column, row, size, type: 'clock'});

test('desktop widget geometry fits exact work areas and respects shared gaps', () => {
    const small = clock('small', 'primary');
    const medium = clock('medium', 'primary', 0, 0, 'medium');
    assert.deepEqual(gridFor({width: 368, height: 192}), {columns: 2, rows: 1});
    assert.deepEqual(bounds(medium), {x: 16, y: 16, width: 336, height: 160});
    assert.equal(fits(medium, gridFor({width: 367, height: 192}), []), false);
    assert.equal(fits(medium, gridFor({width: 368, height: 192}), [small]), false);
    assert.equal(firstFree(small, gridFor({width: 191, height: 191}), []), null);
    const next = firstFree(clock('next', 'primary'), gridFor({width: 368, height: 192}), [small]);
    assert.equal(next.column, 1);
    assert.deepEqual(bounds(next), {x: 192, y: 16, width: 160, height: 160});
});

test('hotplug reflow preserves saved positions and reports overflow', () => {
    const primary = display('primary', 368, 192);
    const external = display('external', 368, 192);
    const original = [clock('travel', 'external', 1), clock('home', 'primary', 1),
        clock('overflow', 'external', 0)];
    const {placed, unplaced} = placeCards(original, [primary]);
    assert.deepEqual(placed, [original[1], clock('travel', 'primary')]);
    assert.deepEqual(unplaced, [original[2]]);
    assert.deepEqual(placeCards(original, [primary, external]).placed, original);
});

test('invalid and newer layouts cannot be overwritten by the editor', () => {
    const types = {clock: {sizes: ['small', 'medium']}};
    assert.equal(parseLayout('invalid JSON', types).writable, false);
    assert.equal(parseLayout('{"version":2,"cards":[]}', types).writable, false);
    const clockCard = clock('known', 'primary');
    const future = {id: 'future', type: 'weather', options: {location: 'local'}};
    const layout = parseLayout(JSON.stringify({version: 1, cards: [
        clockCard, {...clockCard, column: 1}, clock('bad', 'primary', -1), future,
    ]}), types);
    assert.deepEqual(layout, {cards: [clockCard], unknown: [future], writable: true});
});

test('larger saved cards for small-only widgets keep their positions at the new size', () => {
    const singleSize = {sizes: ['small']};
    const types = {clock: singleSize, calendar: singleSize, battery: singleSize, media: {sizes: ['small', 'medium', 'large']}};
    const previous = [
        clock('clock', 'primary', 0, 1, 'medium'),
        {...clock('calendar', 'external', 2, 0, 'large'), type: 'calendar'},
        {...clock('battery', 'primary', 3, 0, 'medium'), type: 'battery'},
        {...clock('music', 'primary', 0, 2, 'large'), type: 'media'},
    ];
    const saved = [...previous, clock('invalid', 'primary', 0, 0, 'typo')];
    const {cards} = parseLayout(JSON.stringify({version: 1, cards: saved}), types);
    assert.deepEqual(cards, previous.map(card => card.type === 'media' ? card : {...card, size: 'small'}));
});
