// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

import {clipBoxes, pickBoxes} from '../../gnome-extension/src/shapeRules.js';

/** Whether the pixel at `x`, `y` is in one of `boxes`. */
const inside = (boxes, x, y) => boxes.some(b => x >= b.x1 && x < b.x2 && y >= b.y1 && y < b.y2);
/** Whether two boxes have a non-empty intersection. */
const intersects = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;

// The closed notch hanging from the top of the screen (a bar that is not black): 172 px wide with its shoulders, its
// body 152 from 10, 62 tall, shoulders flaring 10 px from the top.
const hanging = {height: 62, left: 10, right: 162, top: 0, radius: 14, shoulder: 10};

test('beside a hanging notch\'s body, below its shoulders, is not the island', () => {
    const {shape} = pickBoxes(hanging);
    // QA's click "beside its body, left" (558, 31) on an island from x 554: 4 px in.
    assert.equal(inside(shape, 4, 31), false);
    assert.equal(inside(shape, 166, 31), false);
    // The body and its edge are.
    assert.equal(inside(shape, 10, 31), true);
    assert.equal(inside(shape, 161, 31), true);
});

test('past a rounded bottom corner is not the island; inside it is', () => {
    const {shape, body} = pickBoxes(hanging);
    // QA's click "beside its bottom-left corner" (566, 60): 2 px into the body, 2 px above its bottom.
    assert.equal(inside(shape, 12, 60), false);
    assert.equal(inside(body, 12, 60), false);
    assert.equal(inside(shape, 30, 60), true);
    assert.equal(inside(shape, 86, 61), true);
});

test('the shoulders take the pointer where they are drawn, flaring out towards the top', () => {
    const {shape} = pickBoxes(hanging);
    assert.equal(inside(shape, 4, 0), true);
    assert.equal(inside(shape, 167, 0), true);
    // Halfway down the flare it is narrower.
    assert.equal(inside(shape, 1, 6), false);
    assert.equal(inside(shape, 9, 6), true);
});

test('a notch growing out of a black bar takes the bar\'s band, shoulders and all', () => {
    const inBar = {height: 62, left: 10, right: 162, top: 32, radius: 14, shoulder: 10};
    const {shape, body} = pickBoxes(inBar);
    assert.equal(inside(shape, 0, 20), true);
    assert.equal(inside(shape, 171, 31), true);
    assert.equal(inside(shape, 2, 40), false);
    // The views are only ever in the body.
    assert.equal(inside(body, 2, 20), false);
    assert.equal(inside(body, 10, 20), true);
});

test('a pill keeps the room above it; beside its round bottom is not the island', () => {
    const pill = {height: 40, left: 0, right: 150, top: 0, radius: 15, shoulder: 0, pill: true};
    const {shape} = pickBoxes(pill);
    assert.equal(inside(shape, 0, 2), true);
    assert.equal(inside(shape, 1, 38), false);
    assert.equal(inside(shape, 75, 39), true);
});

test('rows that are the same are one box, so picking stays cheap', () => {
    const {shape, body} = pickBoxes(hanging);
    // The flare and the corner a row each at most, the body's corner four rows a box, the rest one box.
    assert.ok(shape.length <= 1 + 10 + 14, `${shape.length} boxes`);
    assert.ok(body.length <= 1 + Math.ceil(14 / 4), `${body.length} boxes`);
    assert.deepEqual({...body[0], y2: 0}, {x1: 10, y1: 0, x2: 162, y2: 0});
    assert.ok(body[0].y2 >= 48, `the body whole down to its corners (${body[0].y2})`);
});

test('clipBoxes intersects every side with the allocation, drops empty boxes and does not mutate its input', () => {
    const boxes = [
        {x1: -4, y1: -3, x2: 6, y2: 5},
        {x1: 6, y1: 5, x2: 14, y2: 12},
        {x1: -8, y1: 2, x2: -2, y2: 4},
        {x1: 4, y1: 9, x2: 8, y2: 12},
    ];
    const original = boxes.map(box => ({...box}));
    assert.deepEqual(clipBoxes(boxes, 10, 8), [
        {x1: 0, y1: 0, x2: 6, y2: 5},
        {x1: 6, y1: 5, x2: 10, y2: 8},
    ]);
    assert.deepEqual(boxes, original);
    assert.deepEqual(clipBoxes(boxes, 0, 8), []);
});

test('allocation clipping never intersects the native terminal client rect', () => {
    // The springs still describe a 240 px shape, but native terminal mode cuts the actor to inputHeight = 48. The
    // native client starts at that bottom edge in actor coordinates. A naive spring-height port intersects it.
    const spring = {height: 240, left: 10, right: 162, top: 0, radius: 14, shoulder: 10};
    const allocation = {x1: 0, y1: 0, x2: 172, y2: 48};
    const client = {x1: 10, y1: 48, x2: 162, y2: 240};
    const naive = pickBoxes(spring);
    for (const list of [naive.shape, naive.body])
        assert.ok(list.some(box => intersects(box, client)), 'the naive spring-height boxes must exercise the regression');
    for (const list of [naive.shape, naive.body]) {
        const clipped = clipBoxes(list, allocation.x2, allocation.y2);
        assert.ok(clipped.length > 0, 'the header above the native client remains pickable');
        assert.ok(clipped.length <= list.length, 'clipping never adds pick boxes');
        for (const box of clipped) {
            assert.ok(box.x1 >= allocation.x1 && box.y1 >= allocation.y1 &&
                box.x2 <= allocation.x2 && box.y2 <= allocation.y2, 'box escapes the actual allocation');
            assert.equal(intersects(box, client), false, 'pick box intersects the native client rect');
        }
    }
});

test('clipped boxes retain the upstream notch box-count bounds', () => {
    const {shape, body} = pickBoxes(hanging);
    const clippedShape = clipBoxes(shape, 172, 31);
    const clippedBody = clipBoxes(body, 172, 31);
    assert.ok(clippedShape.length <= 1 + 10 + 14, `${clippedShape.length} shape boxes`);
    assert.ok(clippedBody.length <= 1 + Math.ceil(14 / 4), `${clippedBody.length} body boxes`);
});

test('split capsules are covered and the inter-capsule gap remains over-covered for upstream parity', () => {
    // Final upstream pickBoxes has no split/separation inputs: it picks one continuous outer pill. In this zero-gap
    // example NotchFolk's split shader (split = 84, separation = 4) draws 40 px capsules at [162, 202] and [206, 246].
    // Both capsule centers are covered; the four-pixel gap at x = 202..206 is deliberately over-covered too. This
    // documents upstream 920330e parity, not pixel-perfect split picking; allocation clipping does not change it.
    const split = {height: 40, left: 0, right: 246, top: 0, radius: 20, shoulder: 0, pill: true};
    const {shape, body} = pickBoxes(split);
    for (const boxes of [shape, body]) {
        for (const x of [182, 226])
            for (const y of [2, 20, 38])
                assert.equal(inside(boxes, x, y), true, `capsule center ${x},${y} is not picked`);
        assert.equal(inside(boxes, 204, 20), true, 'the documented upstream inter-capsule gap over-coverage changed');
    }
    assert.equal(inside(shape, 246, 20), false);
});

test('island clips both pick lists and keeps native guards outside the views clip', () => {
    // Source wiring only: these tests do not claim a live Clutter pick or native terminal input behavior.
    const island = readFileSync(new URL('../../gnome-extension/src/island.js', import.meta.url), 'utf8');
    assert.match(island, /import \{[^}]*clipBoxes, pickBoxes\} from '\.\/shapeRules\.js';/);
    assert.match(island, /_sync\(\) \{\n        this\._pickShape = null;\n        const width/);
    assert.match(island, /const boxes = list => clipBoxes\(list, this\.width, this\.height\)\n                \.map/);
    assert.match(island, /if \(child !== this\._viewsLayer\)\n                child\.pick\(context\);/);
    assert.match(island, /for \(const box of this\._pickShape\.body\) \{\n            context\.push_clip\(box\);\n            this\._viewsLayer\.pick\(context\);\n            context\.pop_clip\(\);/);
    assert.match(island, /const depth = this\._tabbed \? Math\.max\(this\._band, Math\.ceil\(this\._height\.value\)\) : this\._band;/);
});
