// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import {GENTLE} from '../../gnome-extension/src/motion.js';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');

test('the default island spring approaches its target without crossing it', () => {
    const source = read('src/spring.js').replace(/^import .*;\n/gm, '').replaceAll('export ', '');
    const {Spring} = runInNewContext(source + '\n({Spring})', {GENTLE, Clutter: {}, GLib: {}});
    const spring = new Spring(0);
    spring.setTarget(100);
    for (let frame = 0; frame < 600 && !spring.settled; frame++) {
        spring.step(1 / 60);
        assert.ok(spring.value <= 100 + 1e-9, `overshot to ${spring.value} at frame ${frame}`);
    }
    assert.equal(spring.settled, true);
    assert.equal(spring.value, 100);
    assert.equal(spring.velocity, 0);
});

test('width, height, radius, shoulder, and gap all use the non-overshooting island spring', () => {
    const island = read('src/island.js');
    assert.ok(island.includes("import {GENTLE, paced} from './motion.js';"));
    assert.ok(island.includes("import {Spring, SpringDriver} from './spring.js';"));
    assert.ok(!island.includes("import {GENTLE, ISLAND, Spring, SpringDriver} from './spring.js';"));
    assert.ok(island.includes('this._width.setTarget(size.width, GENTLE);'));
    assert.ok(island.includes('this._height.setTarget(size.height, GENTLE);'));
    assert.ok(!island.includes('gentle ? GENTLE : ISLAND'));
    const controller = read('src/controller.js');
    assert.ok(!controller.includes('_render({answer = false} = {})'));
    assert.ok(!controller.includes('this._island.morph(size, view, {gentle:'));
});
