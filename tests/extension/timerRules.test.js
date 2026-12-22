// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian

// The timer's typed lengths: `node --experimental-default-type=module --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import * as Palette from '../../gnome-extension/src/palette.js';
import {leftOf, timerColor, typedMinutes} from '../../gnome-extension/src/timerRules.js';

test('a typed length is kept within its stepper', () => {
    assert.equal(typedMinutes('45', 1, 180), 45);
    assert.equal(typedMinutes(' 7 ', 1, 60), 7);
    assert.equal(typedMinutes('0', 1, 180), 1);
    assert.equal(typedMinutes('240', 1, 180), 180);
});

test('anything but digits is no length', () => {
    assert.equal(typedMinutes('', 1, 180), null);
    assert.equal(typedMinutes('4m', 1, 180), null);
    assert.equal(typedMinutes('+5', 1, 180), null);
    assert.equal(typedMinutes('–', 1, 180), null);
});

test('the ring holds the share of the phase still to run, clamped to 0..1', () => {
    const running = {phase: 'focus', running: true, ends_at_ms: 70_000, duration_ms: 100_000, remaining_ms: 100_000};
    assert.equal(leftOf(running, 10_000), 0.6);
    assert.equal(leftOf(running, 0), 0.7);
    assert.equal(leftOf(running, 200_000), 0);
    const paused = {phase: 'short_break', running: false, ends_at_ms: null, duration_ms: 300_000, remaining_ms: 30_000};
    assert.equal(leftOf(paused, 999_999), 0.1);
    assert.equal(leftOf({running: false, remaining_ms: 5, duration_ms: 0}, 0), 0);
    assert.equal(leftOf(null, 0), 0);
});

test('focus is orange on Black and white on glass; every break is green', () => {
    assert.deepEqual(timerColor('focus', false), Palette.ORANGE);
    assert.deepEqual(timerColor('idle', false), Palette.ORANGE);
    assert.deepEqual(timerColor('focus', true), Palette.WHITE);
    assert.deepEqual(timerColor('idle', true), Palette.WHITE);
    for (const phase of ['short_break', 'long_break']) {
        assert.deepEqual(timerColor(phase, false), Palette.GREEN);
        assert.deepEqual(timerColor(phase, true), Palette.GREEN);
    }
});

test('a break ending in running focus says Break is over and the focus length', () => {
    const source = readFileSync(new URL('../../gnome-extension/src/alerts.js', import.meta.url), 'utf8');
    const start = source.indexOf('export function pomodoroFinished(');
    const end = source.indexOf('\n}', start);
    assert.ok(start >= 0 && end > start);
    const context = {Format: {phaseName: phase => phase}, REMINDER_DURATION: 8000};
    const finished = runInNewContext(`(${source.slice(start, end + 2).replace('export function', 'function')})`, context);
    const alert = finished('short_break', 'focus', {running: true, duration_ms: 25 * 60000}, {});
    assert.equal(alert.title, 'Break is over');
    assert.equal(alert.subtitle, '25 minutes of focus');
    assert.equal(alert.action, null);
    const waiting = finished('long_break', 'focus', {running: false, duration_ms: 25 * 60000}, {});
    assert.equal(waiting.subtitle, 'Ready for another focus session?');
    assert.equal(waiting.action.label, 'Start focus');
});
