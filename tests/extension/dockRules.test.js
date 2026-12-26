// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {test} from 'node:test';

const load = async () => {
    assert.ok(existsSync(new URL('../../gnome-extension/src/dockRules.js', import.meta.url)), 'dockRules.js exists');
    return import('../../gnome-extension/src/dockRules.js');
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const row = n => Array.from({length: n}, (_v, i) => ({x: i * 60, width: 60}));

test('an icon lifts fully under the pointer, half beside it, and not from the second on, on a smooth curve', async () => {
    const {lift} = await load();
    [[0, 1], [1, 0.5], [2, 0], [3, 0], [9, 0]].forEach(([d, up]) => near(lift(d), up));
    near(lift(-1), 0.5);
    near(lift(0.5), (1 + Math.SQRT1_2) / 2);
    assert.equal(lift(NaN), 0);
    assert.ok(1 - lift(0.01) < 1e-3 && lift(1.99) < 1e-3);
});

test('at rest nothing is lifted', async () => {
    const {lifted} = await load();
    assert.ok(lifted(row(7), 200, 60, 0).every(({scale, up}) => scale === 1 && up === 0));
});

test('over the fourth icon it and its neighbours lift, the same on both sides, and grow no wider than their room', async () => {
    const {lift, lifted, LIFT_SCALE, LIFT_UP} = await load();
    const items = lifted(row(7), 210, 60, 1);
    [0, 0, 0.5, 1, 0.5, 0, 0].forEach((up, i) => near(items[i].up, up));
    near(items[3].scale, LIFT_SCALE);
    assert.ok(40 * (LIFT_SCALE + 1 + (LIFT_SCALE - 1) * lift(1)) / 2 <= 50);
    assert.ok(40 * (1 + (LIFT_SCALE - 1) * lift(0.5)) <= 50.5);
    assert.ok(LIFT_UP > 0);
});

test('the lift moves without a jump as the pointer crosses from one icon to the next', async () => {
    const {lifted} = await load();
    const a = lifted(row(7), 180 - 1e-7, 60, 1), b = lifted(row(7), 180 + 1e-7, 60, 1);
    a.forEach(({scale, up}, i) => {
        assert.ok(Math.abs(scale - b[i].scale) < 1e-6);
        assert.ok(Math.abs(up - b[i].up) < 1e-6);
    });
});

test('a separator stays as it is; an empty dock has nothing to lift', async () => {
    const {lifted} = await load();
    const items = [{x: 0, width: 60}, {x: 60, width: 10, fixed: true}, {x: 70, width: 60}];
    const result = lifted(items, 30, 60, 1);
    assert.deepEqual(result[1], {scale: 1, up: 0});
    assert.deepEqual(lifted([], 0, 60, 1), []);
    assert.ok(lifted(items, 30, 0, 1).every(({scale}) => scale === 1));
});

test('half lifted is half the way', async () => {
    const {lifted} = await load();
    near(lifted(row(3), 90, 60, 0.5)[1].up, 0.5);
});

test('a dock in a colour of the user\'s: solid at 100%, blurred glass under it below that', async () => {
    const {colouredLook} = await load();
    const glass = {name: 'glass', fill: [0, 0, 0, 0.2], blur: {radius: 30}, edge: {top: 0.1}};
    const solid = colouredLook(glass, '#ff8000', 100);
    assert.deepEqual(solid.fill.map(v => Math.round(v * 255)), [255, 128, 0, 255]);
    assert.equal(solid.blur, null);
    assert.equal(solid.name, 'color');
    assert.deepEqual(solid.edge, glass.edge);
    const half = colouredLook(glass, '#ff8000', 50);
    assert.equal(half.fill[3], 0.5);
    assert.equal(half.blur, glass.blur);
    assert.equal(colouredLook(glass, '#000000', 0).fill[3], 0);
});

test('a light colour laid on thickly has dark signs; a dark or a thin one keeps them white', async () => {
    const {colouredLook} = await load();
    const glass = {fill: [0, 0, 0, 0], blur: {}};
    assert.equal(colouredLook(glass, '#ffffff', 100).pale, true);
    assert.equal(colouredLook(glass, '#ffffff', 30).pale, false);
    assert.equal(colouredLook(glass, '#1c1c1e', 100).pale, false);
});

test('a colour that is not #rrggbb reads as black, an opacity out of range is held to 0..100', async () => {
    const {colouredLook} = await load();
    const glass = {fill: [0, 0, 0, 0], blur: {}};
    assert.deepEqual(colouredLook(glass, 'red', 100).fill, [0, 0, 0, 1]);
    assert.deepEqual(colouredLook(glass, undefined, 250).fill, [0, 0, 0, 1]);
    assert.equal(colouredLook(glass, '#ffffff', -5).fill[3], 0);
    assert.equal(colouredLook(glass, '#ffffff', NaN).fill[3], 1);
});

test('dockStep keeps off, overview, and held docks shown', async () => {
    const {DOCK_SHOWN, dockStep} = await load();
    const input = {mode: 'always', overview: false, held: false, fullscreen: false, busy: false,
        pressed: false, dragging: false, at: null, used: false, gap: Infinity};
    assert.equal(dockStep({...DOCK_SHOWN}, 0, input).shown, false);
    assert.equal(dockStep({...DOCK_SHOWN}, 0, {...input, mode: 'off'}).shown, true);
    assert.equal(dockStep({...DOCK_SHOWN}, 0, {...input, overview: true}).shown, true);
    assert.equal(dockStep({...DOCK_SHOWN}, 0, {...input, held: true}).shown, true);
});

test('dockStep waits 300 ms after leaving, or 100 ms after use', async () => {
    const {DOCK_SHOWN, dockStep} = await load();
    const input = {mode: 'always', overview: false, held: false, fullscreen: false, busy: false,
        pressed: false, dragging: false, at: null, used: false, gap: Infinity};
    const over = {...DOCK_SHOWN, over: true};
    const left = dockStep(over, 0, input);
    assert.equal(left.shown, true);
    assert.equal(left.next, 300);
    assert.equal(dockStep(left, 299, input).shown, true);
    assert.equal(dockStep(left, 300, input).shown, false);
    const used = dockStep(over, 0, {...input, used: true});
    assert.equal(used.next, 100);
    assert.equal(dockStep(used, 99, input).shown, true);
    assert.equal(dockStep(used, 100, input).shown, false);
});

test('dockStep requires a stationary pointer, or 300 ms for a drag', async () => {
    const {DOCK_SHOWN, dockStep} = await load();
    const input = {mode: 'always', overview: false, held: false, fullscreen: false, busy: false,
        pressed: false, dragging: false, at: null, used: false, gap: Infinity};
    const hidden = dockStep({...DOCK_SHOWN}, 0, input);
    let mind = dockStep(hidden, 0, {...input, at: 100});
    assert.equal(mind.next, 120);
    mind = dockStep(mind, 50, {...input, at: 50});
    assert.equal(mind.next, 170);
    assert.equal(dockStep(mind, 169, {...input, at: 50}).shown, false);
    assert.equal(dockStep(mind, 170, {...input, at: 50}).shown, true);
    const drag = dockStep(hidden, 0, {...input, at: 100, dragging: true});
    assert.equal(drag.next, 300);
    assert.equal(dockStep(drag, 299, {...input, at: 100, dragging: true}).shown, false);
    assert.equal(dockStep(drag, 300, {...input, at: 100, dragging: true}).shown, true);
    assert.equal(dockStep(hidden, 120, {...input, at: 100, pressed: true}).shown, false);
    assert.equal(dockStep(hidden, 120, {...input, at: 100, busy: true}).shown, false);
});

test('dockStep waits 250 ms before accepting a clear gap', async () => {
    const {DOCK_SHOWN, dockStep} = await load();
    const input = {mode: 'overlap', overview: false, held: false, fullscreen: false, busy: false,
        pressed: false, dragging: false, at: null, used: false, gap: 20};
    const covered = {...DOCK_SHOWN, shown: false, covered: true};
    const clearing = dockStep(covered, 0, input);
    assert.equal(clearing.covered, true);
    assert.equal(clearing.next, 250);
    assert.equal(dockStep(clearing, 249, input).covered, true);
    assert.equal(dockStep(clearing, 250, input).covered, false);
});

test('dockStep debounces overlap, honors overrides, and schedules decisions', async () => {
    const {DOCK_SHOWN, dockStep, gapBetween} = await load();
    let mind = {...DOCK_SHOWN};
    const input = {mode: 'overlap', overview: false, held: false, fullscreen: false, busy: false,
        pressed: false, dragging: false, at: null, used: false, gap: -1};
    mind = dockStep(mind, 0, input);
    assert.equal(mind.covered, false);
    mind = dockStep(mind, 50, input);
    assert.equal(mind.covered, false);
    mind = dockStep(mind, 100, input);
    assert.equal(mind.covered, true);
    assert.equal(dockStep(mind, 100, {...input, overview: true}).shown, true);
    assert.equal(dockStep(mind, 100, {...input, fullscreen: true, at: 100}).over, false);
    assert.equal(gapBetween({x: 0, y: 0, width: 10, height: 10}, {x: 15, y: 0, width: 5, height: 5}), 5);
    assert.equal(gapBetween({x: 0, y: 0, width: 10, height: 10}, {x: 5, y: 0, width: 5, height: 5}), -5);
});
