// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// Home's pure card and display rules; no GNOME is needed.

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {CARD_PAGES, DEFAULT_HOME_CARDS, EDGE, GAP, SIDE_ROOM, SIZES, balancedRows, cardWidths, homeLayout,
    homeLeast, islandRoom, placeCards, rowWidth} from '../../gnome-extension/src/homeRules.js';

const ALL = CARD_PAGES;
// The first nine have the same width mix as upstream's nine: Music, Calendar and seven regular cards.
const NINE = ALL.slice(0, 9);
const DISPLAYS = [[1280, 800], [1366, 768], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160]];
const SHOULDER = 22;

test('NotchFolk has a card for every eligible custom page, in fixed tab order', () => {
    assert.deepEqual(CARD_PAGES, ['music', 'notifications', 'focus', 'reminders', 'calendar', 'calories', 'water',
        'prayer', 'weather', 'usage', 'router', 'apps', 'phone', 'devices', 'vitals']);
    assert.deepEqual(DEFAULT_HOME_CARDS, ['notifications', 'focus', 'reminders', 'calendar']);
    assert.deepEqual(homeLayout({pages: ['notifications'], monitor: 1280}).cards, ['notifications']);
    assert.deepEqual(homeLayout({pages: ['music', 'notifications', 'focus'], monitor: 1920}).cards,
        ['music', 'notifications', 'focus']);
});

test('pages without a Home card keep their tabs but are excluded whole', () => {
    for (const name of ['call', 'home', 'shelf', 'terminal', 'camera'])
        assert.deepEqual(homeLayout({pages: [name], monitor: 1920}).cards, []);
    assert.deepEqual(homeLayout({pages: ['focus', 'shelf', 'terminal', 'calendar', 'camera'], monitor: 1920}).cards,
        ['focus', 'calendar']);
});

test('eligible cards follow tab order; Music and Calendar are wider', () => {
    assert.deepEqual(cardWidths('music'), [224, 256]);
    assert.deepEqual(cardWidths('calendar'), [164, 176]);
    assert.deepEqual(cardWidths('focus'), [152, 168]);
    assert.deepEqual(cardWidths('music', true), [248, 288]);
    assert.deepEqual(cardWidths('calendar', true), [180, 196]);
    assert.deepEqual(cardWidths('vitals', true), [168, 188]);
    assert.equal(rowWidth(['music', 'focus', 'calendar']), 20 + 224 + 8 + 152 + 8 + 164 + 20);
});

test('on every display, scale and zoom with room for a whole card, it fits even and in order', () => {
    for (const [width, height] of DISPLAYS) {
        for (const scale of [1, 2]) {
            const logical = [width / scale, height / scale];
            for (const zoom of [1, 1.25, 1.5, 1.75, 2]) {
                for (const large of [false, true]) {
                    const size = large ? SIZES.large : SIZES.standard;
                    for (const count of [1, 3, 6, ALL.length]) {
                        const pages = ALL.slice(0, count);
                        const what = `${width}x${height}@${scale} zoom ${zoom} ${large ? 'large' : 'standard'} ${count} pages`;
                        // NotchFolk currently has zoom 1; at an artificial zoom where even the first card cannot
                        // fit whole, homeLayout correctly has no card to place and this matrix has nothing to assert.
                        if (islandRoom({monitor: logical[0], zoom, shoulder: SHOULDER}) < rowWidth([pages[0]], large))
                            continue;
                        const room = logical[1] / zoom / 2 - 48 - 20;
                        const layout = homeLayout({pages, monitor: logical[0], large, zoom, shoulder: SHOULDER, height: room});
                        assert.equal(layout.width % 2, 0, `${what}: even`);
                        assert.ok((layout.width + 2 * SHOULDER) * zoom + 2 * SIDE_ROOM <= logical[0] + 1e-9,
                            `${what}: ${layout.width} at ${zoom} passes the display`);
                        assert.deepEqual(layout.cards, pages.slice(0, layout.cards.length), `${what}: in order`);
                        assert.deepEqual(layout.rows.flat(), layout.cards, `${what}: rows in order`);
                        for (const row of layout.rows)
                            assert.ok(rowWidth(row, large) <= layout.width, `${what}: cards within`);
                        assert.ok(layout.height <= Math.max(size.page, room), `${what}: no lower than the middle`);
                        const counts = layout.rows.map(row => row.length);
                        assert.ok(Math.max(...counts) - Math.min(...counts) <= 1 && counts.every((n, at) => !at || n <= counts[at - 1]),
                            `${what}: balanced ${counts}`);
                        if (layout.cards.length < pages.length)
                            assert.ok(layout.height + size.page - 6 + 8 > room, `${what}: dropped one with room for a row`);
                        assert.ok(layout.cards.length >= 1, `${what}: at least one card`);
                    }
                }
            }
        }
    }
});

test('a pill has no shoulders: the same room less them', () => {
    assert.equal(islandRoom({monitor: 1366}), 1334);
    assert.equal(islandRoom({monitor: 1366, shoulder: SHOULDER}), 1290);
    assert.equal(islandRoom({monitor: 1366, zoom: 1.5, shoulder: SHOULDER}), 844);
});

test('beside top-bar items the island keeps 8 px clear of the wider side, never less than 16', () => {
    assert.equal(islandRoom({monitor: 1366, shoulder: SHOULDER, side: 43}), 1236);
    const layout = homeLayout({pages: NINE, monitor: 1366, shoulder: SHOULDER, side: 43, height: 768 / 2 - 68});
    assert.deepEqual(layout.rows.map(row => row.length), [5, 4]);
    assert.ok(layout.width + 2 * SHOULDER + 2 * 43 <= 1366);
    assert.equal(islandRoom({monitor: 1366, shoulder: SHOULDER, side: 16}), islandRoom({monitor: 1366, shoulder: SHOULDER}));
});

const margins = (cards, width) => [cards[0].x, width - (cards[cards.length - 1].x + cards[cards.length - 1].width)];

test('one and two cards fill Home on Standard and Large, keeping only the page padding', () => {
    const two = placeCards([[184, 232], [184, 232]], {width: 600});
    assert.deepEqual(two.map(card => card.width), [276, 276]);
    assert.deepEqual(margins(two, 600), [20, 20]);
    const large = cardWidths('focus', true);
    assert.deepEqual(placeCards([large], {width: 720}), [{x: 20, width: 680}]);
    assert.deepEqual(placeCards([large, large], {width: 720}), [{x: 20, width: 336}, {x: 364, width: 336}]);
    assert.deepEqual(placeCards([[224, 256], [152, 168], [152, 168]], {width: 604}),
        [{x: 20, width: 231}, {x: 259, width: 159}, {x: 426, width: 158}]);
    assert.deepEqual(placeCards([[184, 232]], {width: 600}), [{x: 20, width: 560}]);
    assert.deepEqual(placeCards([[184, 232], [184, 232]], {width: 416}), [{x: 20, width: 184}, {x: 212, width: 184}]);
    assert.equal(GAP, 8);
});

test('any number of cards in any room: whole pixels, within their sizes, equal margins, never narrower', () => {
    const kinds = [[224, 256], [164, 176], [152, 168]];
    for (let count = 1; count <= 10; count++) {
        const cards = Array.from({length: count}, (_, at) => kinds[at % 3]);
        const natural = 40 + cards.reduce((sum, [ideal]) => sum + ideal, 0) + 8 * (count - 1);
        for (let width = natural; width <= natural + 900; width++) {
            const placed = placeCards(cards, {width});
            const [left, right] = margins(placed, width);
            assert.ok(left === EDGE && right === EDGE, `${count} cards in ${width}: margins ${left} / ${right}`);
            placed.forEach(({x, width: size}, at) => {
                assert.ok(Number.isInteger(x) && Number.isInteger(size), `${count} in ${width}: whole pixels`);
                assert.ok(size >= cards[at][0], `${count} in ${width}: card ${at} ${size}`);
                if (at)
                    assert.equal(x - (placed[at - 1].x + placed[at - 1].width), GAP);
            });
        }
    }
});

test('Home needs no more room than lyrics, so it never makes the display scale smaller', () => {
    assert.equal(homeLeast(), 600);
    assert.equal(homeLeast(true), 720);
});

test('one row while the display holds the cards at their least widths, however many', () => {
    const counts = n => homeLayout({pages: NINE.slice(0, n), monitor: 3840}).rows.map(row => row.length);
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map(counts), [[1], [2], [3], [4], [5], [6], [7], [8], [9]]);
});

test('the island is as wide as its row at preferred widths, not the display', () => {
    assert.equal(homeLayout({pages: NINE.slice(0, 4), monitor: 3840}).width, 40 + 256 + 3 * 168 + 3 * 8);
    assert.equal(homeLayout({pages: NINE, monitor: 3840}).width, 40 + 256 + 176 + 7 * 168 + 8 * 8);
    const narrow = homeLayout({pages: NINE, monitor: 1700, shoulder: SHOULDER});
    assert.deepEqual(narrow.rows, [NINE]);
    assert.equal(narrow.width, islandRoom({monitor: 1700, shoulder: SHOULDER}));
});

test('the island is as wide as its widest row wants, at least the usual width and header', () => {
    assert.deepEqual(homeLayout({pages: ['music', 'focus', 'calendar'], monitor: 1920}),
        {cards: ['music', 'focus', 'calendar'], rows: [['music', 'focus', 'calendar']], width: 656, height: 150});
    const own = DEFAULT_HOME_CARDS;
    assert.equal(homeLayout({pages: own, monitor: 1920}).width, 744);
    assert.equal(homeLayout({pages: own, monitor: 1920, large: true}).width, 824);
    assert.equal(homeLayout({pages: ['music', 'focus'], monitor: 1920}).width, 600);
    assert.equal(homeLayout({pages: ['focus'], monitor: 1920}).width, 600);
    assert.equal(homeLayout({pages: ['focus'], monitor: 1920, large: true}).width, 720);
    assert.equal(homeLayout({pages: ['focus'], monitor: 1920, header: 675}).width, 676);
});

test('more rows only when narrow: as few as fit, balanced, the earlier taking one more', () => {
    const rows = (monitor, pages = NINE) => homeLayout({pages, monitor, shoulder: SHOULDER, height: 1080 / 2 - 68}).rows
        .map(row => row.length);
    assert.equal(rowWidth(NINE), 1556);
    assert.deepEqual(rows(2560), [9]);
    assert.deepEqual(rows(1920), [9]);
    assert.deepEqual(rows(1366), [5, 4]);
    assert.deepEqual(rows(1280), [5, 4]);
    assert.deepEqual(rows(1024), [5, 4]);
    assert.deepEqual(rows(800), [3, 3, 3]);
    assert.deepEqual(rows(1366, NINE.slice(0, 4)), [4]);
    assert.equal(homeLayout({pages: NINE, monitor: 800, shoulder: SHOULDER}).height, 150 + 2 * (144 + 8));
    assert.equal(homeLayout({pages: NINE, monitor: 800, shoulder: SHOULDER, large: true}).height, 210 + 2 * (204 + 8));
    assert.deepEqual(balancedRows(['a', 'b', 'c', 'd', 'e', 'f', 'g'], 3), [['a', 'b', 'c'], ['d', 'e'], ['f', 'g']]);
});

test('cards are left out, whole and from the end, only when rows would pass the height', () => {
    assert.deepEqual(homeLayout({pages: NINE, monitor: 1366, shoulder: SHOULDER, height: 150}).rows.map(row => row.length), [7]);
    assert.deepEqual(homeLayout({pages: NINE, monitor: 800, shoulder: SHOULDER, height: 302}).rows.map(row => row.length), [3, 3]);
    assert.equal(homeLayout({pages: NINE, monitor: 800, shoulder: SHOULDER, height: 454}).cards.length, 9);
    assert.equal(homeLayout({pages: NINE, monitor: 800, shoulder: SHOULDER, height: 600 / 2 - 68}).cards.length, 3);
    assert.equal(homeLayout({pages: NINE, monitor: 1024, shoulder: SHOULDER, height: 768 / 2 - 68}).cards.length, 9);
    assert.equal(homeLayout({pages: NINE, monitor: 1280, shoulder: SHOULDER, height: 800 / 2 - 68}).cards.length, 9);
});
