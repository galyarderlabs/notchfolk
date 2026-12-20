// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// Regression guards for the voice-answer gentle height-spring damping ported from final upstream 920330e
// (1ba509d, refined in 3f459e2/b4f42c6): an answer that comes on while the assistant is already showing grows
// to without the island spring's overshoot. island.js and controller.js register GObject classes at module
// scope and import gi://, so node cannot import them; as presentationPolishSync.test.js does, their source is
// read as text and the fixed shape of each guard is asserted. spring.js's two gi:// imports are stubbed and the
// real module is loaded from a data: URL, so the config selection is tested against the production Spring
// itself, not a reimplementation of it.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = name => readFileSync(resolve(root, 'gnome-extension', name), 'utf8');

/** A class method's source, from its signature to its closing brace at class-body indent (4 spaces). */
function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end);
}

/** The production spring.js with its gi:// imports stubbed (Spring and the configs never touch them). */
async function loadSpring() {
    const source = read('src/spring.js')
        .replace("import Clutter from 'gi://Clutter';", 'const Clutter = {};')
        .replace("import GLib from 'gi://GLib';", 'const GLib = {};');
    return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}

test('spring.js exports both configs, the island’s and the gentle one, as the final upstream does', () => {
    const spring = read('src/spring.js');
    assert.match(spring, /export const ISLAND = \{stiffness: 155, damping: 18\};/);
    assert.match(spring, /export const GENTLE = \{stiffness: 155, damping: 25\};/);
});

test('the island picks the height spring config by gentle, in morph and in _aim, and nowhere else', () => {
    const island = read('src/island.js');
    assert.ok(island.includes("import {GENTLE, ISLAND, Spring, SpringDriver} from './spring.js';"),
        'island.js imports both spring configs');
    const morph = method(island, 'morph(size, view, {gentle = false} = {}) {');
    assert.match(morph, /this\._height\.setTarget\(size\.height, gentle \? GENTLE : ISLAND\);/,
        'morph aims the height spring gently only when asked');
    // The local behavior the option was adapted onto is still there.
    assert.match(morph, /if \(this\._tabbed && view === this\._view\) \{/, 'the tab early-return is kept');
    assert.match(morph, /const split = size\.split \?\? 0;/, 'split pills are kept');
    const aim = method(island, '_aim(size, {gentle = false} = {}) {');
    assert.match(aim, /this\._height\.setTarget\(size\.height, gentle \? GENTLE : ISLAND\);/,
        '_aim aims the height spring gently only when asked');
    assert.equal(island.match(/gentle \? GENTLE : ISLAND/g).length, 2,
        'only the two height setTarget paths choose a config; width, radius, shoulder and gap are untouched');
    assert.match(island, /get view\(\) \{\n        return this\._view;\n    \}/,
        'the island exposes the view it shows, as the controller’s gentle rule reads it');
});

test('only an answer coming on to the voice already showing morphs gentle', () => {
    const controller = read('src/controller.js');
    const render = method(controller, '_render({answer = false} = {}) {');
    assert.match(render,
        /this\._island\.morph\(size, view, \{gentle: answer && presentation === 'voice' && this\._island\.view === view\}\);/,
        'the main morph passes gentle exactly as the final upstream does');
    assert.equal(controller.match(/\{gentle:/g).length, 1, 'no other morph call passes gentle');
    // The answer flag arrives with the assistant’s state, at once and again once the new text is measured.
    const onAssistant = method(controller, '_onAssistant() {');
    assert.equal(onAssistant.match(/this\._render\(\{answer: true\}\);/g).length, 2,
        '_onAssistant re-renders with answer both times, as the final upstream does');
    // NotchFolk’s own morph calls stay as they were.
    assert.ok(controller.includes('mirror.island.morph(size, view);'), 'a copy never morphs gentle');
    assert.ok(controller.includes('this._island.morph(hello, this._hello);'), 'the hello morph is unchanged');
    assert.ok(controller.includes('this._island.morph(size, this._compact);'), 'the compact morph is unchanged');
});

test('the production Spring overshoots with ISLAND and settles without overshoot with GENTLE', async () => {
    const {GENTLE, ISLAND, Spring} = await loadSpring();
    assert.deepEqual(ISLAND, {stiffness: 155, damping: 18});
    assert.deepEqual(GENTLE, {stiffness: 155, damping: 25});

    /** Steps a spring from 0 to 100 at 60 fps until it settles: its peak and the frames taken. */
    const run = config => {
        const spring = new Spring(0);
        spring.setTarget(100, config); // the call morph and _aim make
        let peak = 0;
        let frames = 0;
        for (; frames < 600 && !spring.settled; frames++) {
            spring.step(1 / 60);
            peak = Math.max(peak, spring.value);
        }
        assert.ok(spring.settled, 'the spring settles within ten seconds');
        assert.equal(spring.value, 100, 'it settles on the target');
        return {peak, frames};
    };

    const island = run(ISLAND);
    assert.ok(island.peak > 101 && island.peak < 110,
        `the island spring overshoots by a few percent (peaked at ${island.peak.toFixed(2)})`);
    const gentle = run(GENTLE);
    assert.ok(gentle.peak <= 100.001, `the gentle spring never passes its target (peaked at ${gentle.peak.toFixed(2)})`);
    assert.ok(gentle.frames <= island.frames * 2,
        `the gentle spring is the same speed, not a slower one (${gentle.frames} vs ${island.frames} frames)`);
});

test('a spring keeps its config unless setTarget names another, so ungentle morphs are unchanged', async () => {
    const {GENTLE, ISLAND, Spring} = await loadSpring();
    const spring = new Spring(0);
    assert.equal(spring.config, ISLAND, 'the height spring’s default config is still the island spring');
    spring.setTarget(100);
    assert.equal(spring.config, ISLAND, 'a setTarget without a config keeps it');
    spring.setTarget(100, GENTLE);
    assert.equal(spring.config, GENTLE, 'setTarget takes the config gentle morphs pass');
    spring.setTarget(50);
    assert.equal(spring.config, GENTLE, 'the next setTarget without a config keeps the gentle one');
});
