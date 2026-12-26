// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

import {MOTION_MAX_MS, MOTION_MIN_MS, MOTION_MS, TOUCH, setMotionTime} from '../../gnome-extension/src/motion.js';
import {PREVIEWS, previewTarget} from '../../gnome-extension/src/previewMap.js';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');

test('island-motion-ms is an additive 250–1000 ms setting with the legacy 550 ms default', () => {
    const schema = read('schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
    const key = /<key name="island-motion-ms" type="i">([\s\S]*?)<\/key>/.exec(schema);
    assert.ok(key, 'island-motion-ms is missing');
    assert.match(key[1], /<range min="250" max="1000"\/>/);
    assert.match(key[1], /<default>550<\/default>/);
});

test('the extension applies the saved speed at enable and whenever it changes', () => {
    const extension = read('extension.js');
    assert.match(extension, /import \{setMotionTime\} from '\.\/src\/motion\.js';/);
    assert.match(extension, /const motion = \(\) => setMotionTime\(this\._settings\.get_int\('island-motion-ms'\)\);/);
    assert.match(extension, /motion\(\);/);
    assert.match(extension, /changed::island-motion-ms', motion/);
});

test('Settings offers the schema range in 50 ms steps and marks the default', () => {
    const prefs = read('prefs.js');
    assert.match(prefs, /behaviour\.add\(motionRow\(settings\)\);/);
    assert.match(prefs, /function motionRow\(settings\)/);
    assert.match(prefs, /step_increment: 50/);
    assert.match(prefs, /get_default_value\(key\)\.unpack\(\)/);
    assert.match(prefs, /value === usual/);
});

test('motion speed has an explicit no-preview decision', () => {
    assert.ok(Object.hasOwn(PREVIEWS, 'island-motion-ms'));
    assert.equal(previewTarget('island-motion-ms'), null);
});

test('touch and choice timing stay fixed at every island speed', () => {
    const usual = structuredClone(TOUCH);
    for (const ms of [MOTION_MIN_MS, MOTION_MAX_MS, MOTION_MS]) {
        setMotionTime(ms);
        assert.deepEqual(TOUCH, usual);
    }
    const choices = read('src/choices.js');
    assert.match(choices, /import \{TOUCH, boxBetween\} from '\.\/motion\.js';/);
    assert.match(choices, /duration: TOUCH\.move\.ms/);
    assert.match(choices, /easeTo\(this\._lit, \{opacity\}, TOUCH\.appear\.ms\)/);
    assert.doesNotMatch(choices, /_isle/);
});
