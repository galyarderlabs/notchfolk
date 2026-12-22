// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';

import {GENTLE as MOTION_GENTLE} from '../../gnome-extension/src/motion.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = name => readFileSync(resolve(root, 'gnome-extension', name), 'utf8');

function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end);
}

async function loadSpring() {
    const source = read('src/spring.js').replace(/^import .*;$/gm, '').replaceAll('export ', '');
    const {Spring} = runInNewContext(`${source}\n({Spring})`, {GENTLE: MOTION_GENTLE, Clutter: {}, GLib: {}});
    return {GENTLE: MOTION_GENTLE, Spring};
}

test('motion.js owns the single non-overshooting island config', () => {
    const motion = read('src/motion.js');
    const spring = read('src/spring.js');
    assert.match(motion, /export const GENTLE = \{stiffness: STIFFNESS, damping: DAMPING, pace: 1\};/);
    assert.match(spring, /import \{GENTLE\} from '\.\/motion\.js';/);
    assert.ok(!spring.includes('export const GENTLE'));
    assert.ok(!spring.includes('export const ISLAND'));
    assert.match(spring, /constructor\(value, config = GENTLE\)/);
});

test('morph and _aim use GENTLE for width and height while preserving local island behavior', () => {
    const island = read('src/island.js');
    assert.ok(island.includes("import {GENTLE, paced} from './motion.js';"));
    assert.ok(island.includes("import {Spring, SpringDriver} from './spring.js';"));
    const morph = method(island, 'morph(size, view) {');
    assert.match(morph, /this\._width\.setTarget\(size\.width, GENTLE\);/);
    assert.match(morph, /this\._height\.setTarget\(size\.height, GENTLE\);/);
    assert.match(morph, /if \(this\._tabbed && view === this\._view\) \{/, 'the tab early-return is kept');
    assert.match(morph, /const split = size\.split \?\? 0;/, 'split pills are kept');
    const aim = method(island, '_aim(size) {');
    assert.match(aim, /this\._width\.setTarget\(size\.width, GENTLE\);/);
    assert.match(aim, /this\._height\.setTarget\(size\.height, GENTLE\);/);
    assert.ok(!island.includes('gentle ? GENTLE : ISLAND'));
    assert.match(island, /get view\(\) \{\n        return this\._view;\n    \}/);
});

test('controller morphs need no answer option and retain Notchfolk views', () => {
    const controller = read('src/controller.js');
    const render = method(controller, '_render() {');
    assert.match(render, /this\._island\.morph\(size, view\);/);
    assert.ok(!controller.includes('{gentle:'));
    const onAssistant = method(controller, '_onAssistant() {');
    assert.equal(onAssistant.match(/this\._render\(\);/g).length, 2);
    assert.ok(controller.includes('mirror.island.morph(size, view);'));
    assert.ok(controller.includes('this._island.morph(hello, this._hello);'));
    assert.ok(controller.includes('this._island.morph(size, this._compact);'));
});

test('the production Spring settles without overshoot and keeps a named config on retarget', async () => {
    const {GENTLE, ISLAND, Spring} = await loadSpring();
    assert.equal(ISLAND, undefined);
    assert.deepEqual(GENTLE, {stiffness: 155, damping: 25, pace: 1});
    const spring = new Spring(0);
    assert.equal(spring.config, GENTLE);
    spring.setTarget(100);
    let peak = 0;
    for (let frame = 0; frame < 600 && !spring.settled; frame++) {
        spring.step(1 / 60);
        peak = Math.max(peak, spring.value);
    }
    assert.ok(peak <= 100.001);
    assert.equal(spring.settled, true);
    assert.equal(spring.value, 100);
    const custom = {stiffness: 100, damping: 20};
    spring.setTarget(50, custom);
    assert.equal(spring.config, custom);
    spring.setTarget(25);
    assert.equal(spring.config, custom);
    for (let frame = 0; frame < 600 && !spring.settled; frame++)
        spring.step(1 / 60);
    assert.ok(Number.isFinite(spring.value));
    assert.equal(spring.settled, true);
    assert.equal(spring.value, 25);
});
