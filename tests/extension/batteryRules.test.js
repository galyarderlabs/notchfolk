// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

import {BATTERY_SIZES, LOW_BATTERY, batteryGeometry, batteryName, batteryState, boltPath, boltWidth, drawBolt, shownPercent}
    from '../../gnome-extension/src/batteryRules.js';

const NOTCHFOLK_BOLT = [
    ['M', 9.2, 1],
    ['L', 3.6, 9.1],
    ['L', 7.2, 9.1],
    ['L', 6.6, 15],
    ['L', 12.4, 6.7],
    ['L', 8.7, 6.7],
    ['Z'],
];

function assertStepsClose(actual, expected) {
    assert.deepEqual(actual.map(([op]) => op), expected.map(([op]) => op));
    for (let i = 0; i < expected.length; i++) {
        for (let j = 1; j < expected[i].length; j++)
            assert.ok(Math.abs(actual[i][j] - expected[i][j]) < 1e-9,
                `step ${i}, coordinate ${j}: ${actual[i][j]} != ${expected[i][j]}`);
    }
}

test('the number is the level rounded, kept within 0 to 100; no level shows nothing', () => {
    assert.equal(shownPercent(0), 0);
    assert.equal(shownPercent(5), 5);
    assert.equal(shownPercent(49.5), 50);
    assert.equal(shownPercent(99.4), 99);
    assert.equal(shownPercent(100), 100);
    assert.equal(shownPercent(104), 100);
    assert.equal(shownPercent(-3), 0);
    assert.equal(shownPercent(null), null);
    assert.equal(shownPercent(undefined), null);
    assert.equal(shownPercent(NaN), null);
    assert.equal(shownPercent(Infinity), null);
});

test('green while charging, red at 20 and under, white otherwise', () => {
    assert.equal(LOW_BATTERY, 20);
    for (const percent of [0, 5, 20, 21, 50, 99, 100])
        assert.equal(batteryState(percent, true), 'charging');
    assert.equal(batteryState(0, false), 'low');
    assert.equal(batteryState(20, false), 'low');
    assert.equal(batteryState(21, false), 'normal');
    assert.equal(batteryState(100, false), 'normal');
});

test('a screen reader hears the level, and that it charges', () => {
    assert.equal(batteryName(80, false), 'Battery 80%');
    assert.equal(batteryName(80, true), 'Battery 80%, charging');
});

test('the level fills the inside in proportion, all of the body at 100', () => {
    assert.deepEqual(BATTERY_SIZES.devices, [30, 14]);
    assert.deepEqual(BATTERY_SIZES.home, [26, 12]);
    for (const [width, height] of Object.values(BATTERY_SIZES)) {
        const empty = batteryGeometry(width, height, 0);
        assert.equal(empty.fill, 0);
        assert.equal(empty.full, false);
        for (const percent of [5, 20, 21, 50, 99]) {
            const g = batteryGeometry(width, height, percent);
            assert.ok(Math.abs(g.fill - g.inner.width * percent / 100) < 1e-9);
            assert.equal(g.full, false);
        }
        assert.equal(batteryGeometry(width, height, 100).full, true);
    }
});

test('the body is about 2.2 times as wide as tall, its cap beside it, the number 0.62 of its height', () => {
    for (const [width, height] of Object.values(BATTERY_SIZES)) {
        const g = batteryGeometry(width, height, 50);
        assert.ok(Math.abs(width / height - 2.2) < 0.1, `${width} × ${height}`);
        assert.ok(Math.abs(g.radius - 0.3 * height) < 1e-9);
        assert.equal(g.cap.x, width + 1);
        assert.ok(Math.abs(g.cap.height - 0.38 * height) < 1e-9);
        assert.ok(Math.abs(g.cap.y + g.cap.height / 2 - height / 2) < 1e-9);
        assert.equal(g.total, g.cap.x + g.cap.width);
        assert.ok(Math.abs(g.fontSize - 0.62 * height) < 1e-9);
        assert.equal(g.inner.x, g.line);
        assert.equal(g.inner.width, width - 2 * g.line);
    }
});

test('the bolt is NotchFolk’s absolute six-point polygon, not Isle’s curved path', () => {
    // At the asset's own origin and height, the drawing steps are its absolute SVG coordinates.
    assertStepsClose(boltPath(3.6, 1, 14), NOTCHFOLK_BOLT);
    assert.ok(Math.abs(boltWidth(14) - 8.8) < 1e-9);
});

test('the bolt scales to the requested top-left and bounds', () => {
    const steps = boltPath(10, 4, 8);
    const points = steps.flatMap(([op, ...args]) => op === 'Z' ? [] : [args.slice(-2)]);
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    assert.ok(Math.abs(Math.min(...xs) - 10) < 1e-9);
    assert.ok(Math.abs(Math.max(...xs) - (10 + boltWidth(8))) < 1e-9);
    assert.ok(Math.abs(Math.min(...ys) - 4) < 1e-9);
    assert.ok(Math.abs(Math.max(...ys) - 12) < 1e-9);
    assert.ok(Math.abs(boltWidth(8) - 8 * 8.8 / 14) < 1e-9);
});

test('the charging draw path emits NotchFolk’s polygon as Cairo commands', () => {
    const calls = [];
    const cr = {
        moveTo: (...args) => calls.push(['M', ...args]),
        lineTo: (...args) => calls.push(['L', ...args]),
        curveTo: (...args) => calls.push(['C', ...args]),
        closePath: () => calls.push(['Z']),
    };
    drawBolt(cr, 3.6, 1, 14);
    assertStepsClose(calls, NOTCHFOLK_BOLT);

    // The widget reaches this drawer only for its charging glyph, beside the percentage.
    const widgets = readFileSync(new URL('../../gnome-extension/src/widgets.js', import.meta.url), 'utf8');
    assert.ok(widgets.includes('this._charging ? boltWidth('));
    assert.ok(widgets.includes('drawBolt(cr, left + text.width + gap,'));
});

test('the bolt provenance and geometry name the real NotchFolk asset', () => {
    const svg = readFileSync(new URL('../../gnome-extension/icons/notchfolk-bolt.svg', import.meta.url), 'utf8');
    const rules = readFileSync(new URL('../../gnome-extension/src/batteryRules.js', import.meta.url), 'utf8');
    assert.ok(svg.includes('M9.2 1 3.6 9.1h3.6L6.6 15l5.8-8.3H8.7z'));
    assert.ok(rules.includes('icons/notchfolk-bolt.svg'));
    assert.ok(!rules.includes('icons/isle-bolt.svg'));
});
