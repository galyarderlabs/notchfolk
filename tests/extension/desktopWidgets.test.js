// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

import {bounds, dropPosition, firstFree, fits, gridFor, parseLayout, placeCards} from '../../gnome-extension/src/desktopWidgets/layout.js';

const display = (id, width, height) => ({id, grid: gridFor({width, height})});
const clock = (id, monitor, column = 0, row = 0, size = 'small') =>
    ({id, monitor, column, row, size, type: 'clock'});

test('widgets reflow away from a dock that does not reserve GNOME work area', () => {
    const monitor = display('primary', 1366, 728);
    for (const [dock, column, row] of [
        [{x: 580, y: 651, width: 206, height: 77}, 3, 3],
        [{x: 0, y: 261, width: 77, height: 206}, 0, 2],
        [{x: 1289, y: 261, width: 77, height: 206}, 6, 2],
    ]) {
        const card = clock('calendar', 'primary', column, row);
        const withDock = {...monitor, grid: {...monitor.grid, obstacle: dock}};
        assert.equal(fits(card, withDock.grid, []), false);
        const {placed, unplaced} = placeCards([card], [withDock]);
        assert.equal(unplaced.length, 0);
        assert.equal(fits(placed[0], withDock.grid, []), true);
        assert.deepEqual(placeCards([card], [monitor]).placed, [card]);
    }
});

test('desktop widget geometry fits exact work areas and respects shared gaps', () => {
    const small = clock('small', 'primary');
    const medium = clock('medium', 'primary', 0, 0, 'medium');
    assert.deepEqual(gridFor({width: 368, height: 192}), {columns: 2, columnStep: 176, rows: 1});
    assert.deepEqual(bounds(medium), {x: 16, y: 16, width: 336, height: 160});
    assert.equal(fits(medium, gridFor({width: 367, height: 192}), []), false);
    assert.equal(fits(medium, gridFor({width: 368, height: 192}), [small]), false);
    assert.equal(firstFree(small, gridFor({width: 191, height: 191}), []), null);
    const next = firstFree(clock('next', 'primary'), gridFor({width: 368, height: 192}), [small]);
    assert.equal(next.column, 1);
    assert.deepEqual(bounds(next), {x: 192, y: 16, width: 160, height: 160});
});

test('desktop widgets can snap to the right work-area edge with the same margin as the left', () => {
    for (const width of [1280, 1440, 1920]) {
        const monitor = display('external', width, 900);
        for (const size of ['small', 'medium', 'large']) {
            const card = clock('card', monitor.id, 0, 0, size);
            const dropped = dropPosition(card, monitor, width - 1, 96, null, []);
            const right = bounds(dropped, monitor.grid);
            assert.equal(bounds(card, monitor.grid).x, 16);
            assert.equal(right.x + right.width, width - 16);
            assert.equal(dropPosition(card, monitor, width - 1, 96, null,
                [{...dropped, id: 'occupied'}]), null);
        }
    }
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

test('Photos cards keep independent sources across layout reload and monitor reflow', () => {
    const displays = [display('primary', 720, 720)];
    const types = {photos: {sizes: ['small']}};
    const items = [
        {...clock('one', 'external'), type: 'photos', photoSource: '/tmp/one.png'},
        {...clock('two', 'primary', 1), type: 'photos', photoSource: '/tmp/two.jpg'},
        {...clock('empty', 'primary', 2), type: 'photos', photoSource: ''},
        {...clock('legacy', 'primary', 3), type: 'photos'},
    ];
    const {cards} = parseLayout(JSON.stringify({version: 1, cards: items}), types);
    const {placed} = placeCards(cards, displays);
    const restored = parseLayout(JSON.stringify({version: 1, cards: placed}), types).cards;
    assert.deepEqual(Object.fromEntries(restored.map(card => [card.id, card.photoSource])),
        {one: '/tmp/one.png', two: '/tmp/two.jpg', empty: '', legacy: undefined});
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

test('restored essentials keep their positions and normalize unsupported legacy sizes', () => {
    const types = {calendar: {sizes: ['small']}, clock: {sizes: ['small']},
        battery: {sizes: ['small']}, media: {sizes: ['medium']}, focus: {sizes: ['small']}};
    const clockCard = clock('clock', 'primary', 0, 1, 'medium');
    const battery = {...clock('battery', 'primary', 3, 0, 'medium'), type: 'battery'};
    const calendar = {...clock('calendar', 'external', 2, 0, 'large'), type: 'calendar'};
    const media = {...clock('music', 'primary', 0, 2, 'large'), type: 'media'};
    const focus = {...clock('focus', 'primary', 3, 2, 'medium'), type: 'focus'};
    const saved = [clockCard, battery, calendar, media, focus, {...calendar, id: 'invalid', size: 'typo'}];
    const {cards, unknown} = parseLayout(JSON.stringify({version: 1, cards: saved}), types);
    assert.deepEqual(cards, [{...clockCard, size: 'small'}, {...battery, size: 'small'},
        {...calendar, size: 'small'}, {...media, size: 'medium'}, {...focus, size: 'small'}]);
    assert.deepEqual(unknown, []);
});

test('desktop drops center new cards and preserve the grab point of a moved card', () => {
    const monitor = display('external', 750, 720);
    const medium = {...clock('sample', 'primary', 0, 0, 'medium'), type: 'media'};
    assert.deepEqual(dropPosition(medium, monitor, 360, 272, null, []),
        {...medium, monitor: 'external', column: 1, row: 1});
    assert.deepEqual(dropPosition(medium, monitor, 42, 435, [26, 67], []),
        {...medium, monitor: 'external', column: 0, row: 2});
    assert.equal(dropPosition(medium, monitor, 360, 272, null, [clock('other', 'external', 1, 1)]), null);
    assert.deepEqual(dropPosition(medium, monitor, 748, 700, null, []),
        {...medium, monitor: 'external', column: 2, row: 3});
});


test('default Crystal widgets place four Small cards above a wide note on the primary display', () => {
    const schema = readFileSync(new URL('../../gnome-extension/schemas/org.gnome.shell.extensions.notchfolk.gschema.xml',
        import.meta.url), 'utf8');
    assert.match(schema, /<key name="desktop-widgets" type="b">\s*<default>true<\/default>/);
    assert.match(schema, /<key name="desktop-widgets-material" type="s">[\s\S]*?<default>'crystal'<\/default>/);
    const raw = schema.match(/<key name="desktop-widgets-layout" type="s">\s*<default>'([^']+)'<\/default>/)[1];
    const types = Object.fromEntries(['calendar', 'weather', 'clock', 'battery'].map(type => [type, {sizes: ['small']}]));
    types.notes = {sizes: ['small', 'medium', 'large']};
    const {cards} = parseLayout(raw, types);
    const monitors = [display('built-in', 1280, 720), display('external', 1920, 1080)];
    assert.deepEqual(placeCards(cards, monitors).placed.map(({type, size, monitor, column, row}) =>
        [type, size, monitor, column, row]), [
        ['calendar', 'small', 'built-in', 0, 0], ['weather', 'small', 'built-in', 1, 0],
        ['clock', 'small', 'built-in', 0, 1], ['battery', 'small', 'built-in', 1, 1],
        ['notes', 'medium', 'built-in', 0, 2],
    ]);
    const narrow = display('portrait', 192, 720);
    assert.deepEqual(placeCards(cards, [narrow]).placed.map(({column, row}) => [column, row]),
        [[0, 0], [0, 1], [0, 2], [0, 3]]);
    assert.deepEqual(placeCards(parseLayout('{"version":1,"cards":[]}', types).cards, monitors).placed, []);
});
