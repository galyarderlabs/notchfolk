// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian

// The timer's typed lengths: `node --experimental-default-type=module --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import * as Palette from '../../gnome-extension/src/palette.js';
import {LENGTHS, PRESETS, SWITCHES, canStep, heldNow, leftOf, presetName, presetOf, roundNote, roundOf, stepped, timerColor, typedMinutes} from '../../gnome-extension/src/timerRules.js';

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

test('timer presets name and identify 25/5, 50/10, 90/15, and Custom', () => {
    assert.deepEqual(PRESETS.map(presetName), ['25 / 5', '50 / 10', '90 / 15']);
    assert.equal(presetOf({focus_minutes: 25, short_break_minutes: 5}), 0);
    assert.equal(presetOf({focus_minutes: 50, short_break_minutes: 10}), 1);
    assert.equal(presetOf({focus_minutes: 90, short_break_minutes: 15}), 2);
    assert.equal(presetOf({focus_minutes: 30, short_break_minutes: 5}), -1);
    assert.equal(presetOf(null), -1);
    assert.deepEqual(LENGTHS.map(length => length.key), [
        'focus_minutes', 'short_break_minutes', 'long_break_minutes', 'sessions_before_long_break',
    ]);
    assert.deepEqual(SWITCHES.map(one => one.key), ['auto_start_breaks', 'auto_start_focus']);
});

test('round and note rules cover idle, focus, breaks, clamping, and end time', () => {
    assert.deepEqual(roundOf(null), {total: 4, done: 0, working: true, now: 1});
    assert.deepEqual(roundOf({phase: 'focus', completed_sessions: 1, sessions_before_long_break: 4}),
        {total: 4, done: 1, working: true, now: 2});
    assert.deepEqual(roundOf({phase: 'short_break', completed_sessions: 1, sessions_before_long_break: 4}),
        {total: 4, done: 1, working: false, now: 1});
    assert.deepEqual(roundOf({phase: 'focus', completed_sessions: 99, sessions_before_long_break: 0}),
        {total: 1, done: 1, working: true, now: 1});
    const config = {focus_minutes: 25, short_break_minutes: 5};
    assert.equal(roundNote(null, config, null), '25 min focus · 5 min break');
    assert.equal(roundNote(null, null, null), '');
    assert.equal(roundNote({phase: 'focus', running: true}, config, '20:53'), '5 min break next · ends 20:53');
    assert.equal(roundNote({phase: 'short_break', running: false}, config, null), 'Break · paused');
    assert.equal(roundNote({phase: 'long_break', running: true}, config, '21:10'), 'Long break · ends 21:10');
});

test('steps and held lengths respect limits and a running phase', () => {
    const work = LENGTHS[0];
    assert.equal(stepped(work, 25, -1), 24);
    assert.equal(stepped(work, 1, -1), 1);
    assert.equal(stepped(work, 180, 1), 180);
    assert.equal(stepped(work, undefined, -1), 1);
    assert.equal(canStep(work, 1, -1), false);
    assert.equal(canStep(work, 1, 1), true);
    assert.equal(canStep(work, undefined, 1), false);
    assert.equal(heldNow(work, 'focus'), true);
    assert.equal(heldNow(work, 'idle'), false);
    assert.equal(heldNow(LENGTHS[3], 'focus'), false);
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
