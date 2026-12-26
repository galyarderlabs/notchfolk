// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import {leftOf, roundOf} from '../../gnome-extension/src/timerRules.js';

const source = readFileSync(new URL('../../gnome-extension/src/pages/timer.js', import.meta.url), 'utf8');
function method(signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}
function declaration(signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing declaration: ${signature}`);
    const end = source.indexOf('\n}', start);
    assert.notEqual(end, -1, `unclosed declaration: ${signature}`);
    return source.slice(start, end + 2).replace('export function', 'function');
}

test('Timer builds equal front controls and a full More page from the shared rules', () => {
    assert.ok(source.includes('LENGTHS, PRESETS, SWITCHES'));
    assert.ok(source.includes('controls.layout_manager.homogeneous = true'));
    assert.ok(source.includes("this._buildControl('Reset'"));
    assert.ok(source.includes("this._buildControl('Start'"));
    assert.ok(source.includes("this._buildControl('More'"));
    assert.ok(source.includes('PRESETS.forEach'));
    assert.ok(source.includes('LENGTHS.forEach'));
    assert.ok(source.includes('SWITCHES.forEach'));
    assert.ok(source.includes('get extraHeight()'));
});

test('Timer styling covers More, presets, switches, Large, and translucent Start', () => {
    const css = readFileSync(new URL('../../gnome-extension/stylesheet.css', import.meta.url), 'utf8');
    for (const selector of [
        '.notchfolk-timer-front', '.notchfolk-timer-round', '.notchfolk-timer-dot.now',
        '.notchfolk-timer-more-side', '.notchfolk-timer-preset:checked', '.notchfolk-timer-columns',
        '.notchfolk-timer-switch-name', '.notchfolk-switch-knob',
        '.notchfolk-start-pill.notchfolk-timer-go',
    ])
        assert.ok(css.includes(selector), `missing ${selector}`);
    assert.ok(css.includes('.notchfolk-page.notchfolk-large .notchfolk-timer-time { font-size: 27px; }'));
    assert.ok(css.includes('.notchfolk-page.notchfolk-large .notchfolk-timer-round { font-size: 19px; }'));
    assert.ok(css.includes('#notchfolkIsland.notchfolk-translucent .notchfolk-start-pill.notchfolk-timer-go'));
    assert.ok(css.includes('#notchfolkIsland.notchfolk-translucent .notchfolk-timer-switch:checked .notchfolk-switch'));
    assert.equal(css.includes('.notchfolk-start-pill.notchfolk-phase-focus'), false);
});

test('SetConfig batches a preset and counts rapid changes from the last asked config', () => {
    const setConfig = runInNewContext(`({${method('_setConfig(changes) {')}})._setConfig`, {});
    const calls = [];
    const page = {
        _asked: null,
        daemon: {state: {pomodoroConfig: {focus_minutes: 25, short_break_minutes: 5, auto_start_focus: true}}, call: (...args) => calls.push(args)},
        _config() { return this._asked ?? this.daemon.state.pomodoroConfig; },
        _showConfig() {},
    };
    setConfig.call(page, {focus_minutes: 50, short_break_minutes: 10});
    assert.equal(calls.length, 1);
    assert.deepEqual(JSON.parse(calls[0][2]), {focus_minutes: 50, short_break_minutes: 10, auto_start_focus: true});
    setConfig.call(page, {auto_start_focus: false});
    assert.deepEqual(JSON.parse(calls[1][2]), {focus_minutes: 50, short_break_minutes: 10, auto_start_focus: false});
    setConfig.call(page, {auto_start_focus: false});
    assert.equal(calls.length, 2, 'an unchanged value is not sent again');
});

test('only unselected presets dim while a session holds the lengths', () => {
    const enabled = [];
    const context = {setEnabled: (button, value) => {
        button._notchfolkDisabled = !value;
        button.reactive = button.can_focus = value;
        enabled.push([button.name, value]);
    }};
    const sync = runInNewContext(`({${method('_syncPresetLock() {')}})._syncPresetLock`, context);
    const button = (name, picked) => ({name, picked, reactive: true, can_focus: true,
        has_style_pseudo_class: () => picked});
    const page = {_locked: true, _presets: [button('25/5', true), button('50/10', false)], _custom: button('Custom', false)};
    sync.call(page);
    assert.deepEqual(enabled, [['25/5', true], ['50/10', false], ['Custom', false]]);
    assert.equal(page._presets[0].reactive, false, 'the selected preset reads on but cannot be clicked');
    assert.equal(page._presets[0]._notchfolkDisabled, false);
    page._locked = false;
    sync.call(page);
    assert.equal(page._presets[0].reactive, true);
    assert.equal(page._presets[1].reactive, true);
});

test('More takes the whole page, emits its height change, and restores the front', () => {
    const context = {MORE_EXTRA: 16};
    const api = runInNewContext(`({${method('_showMore(more) {')}, ${method('get extraHeight() {')}})`, context);
    const emitted = [];
    const page = {
        _more: false,
        _moreButton: {has_key_focus: () => false},
        _back: {has_key_focus: () => false},
        _done: {has_key_focus: () => false},
        _ring: {visible: true}, _front: {visible: true}, _moreSide: {visible: false},
        _settleTyping() {}, emit: name => emitted.push(name),
    };
    api._showMore.call(page, true);
    assert.equal(page._ring.visible, false);
    assert.equal(page._front.visible, false);
    assert.equal(page._moreSide.visible, true);
    assert.equal(Object.getOwnPropertyDescriptor(api, 'extraHeight').get.call(page), 16);
    api._showMore.call(page, false);
    assert.equal(page._ring.visible, true);
    assert.equal(page._front.visible, true);
    assert.equal(page._moreSide.visible, false);
    assert.equal(Object.getOwnPropertyDescriptor(api, 'extraHeight').get.call(page), 0);
    assert.deepEqual(emitted, ['extra-height-changed', 'extra-height-changed']);
});

test('round dots show finished and current sessions and are not rebuilt on every tick', () => {
    class Widget {
        constructor(params) { Object.assign(this, params); this.children = []; }
        set(params) { Object.assign(this, params); }
    }
    const context = {St: {Widget}, Clutter: {ActorAlign: {CENTER: 2}}, roundOf, timerColor: () => [1, 0.5, 0]};
    const sync = runInNewContext(`({${method('_syncRound(state) {')}})._syncRound`, context);
    const page = {
        _dotsKey: null,
        _round: {text: ''},
        _dots: {children: [], destroy_all_children() { this.children = []; }, add_child(child) { this.children.push(child); }},
    };
    const state = {phase: 'focus', completed_sessions: 1, sessions_before_long_break: 4};
    sync.call(page, state);
    assert.equal(page._round.text, 'Round 2 of 4');
    assert.equal(page._dots.children.length, 4);
    assert.match(page._dots.children[0].style, /background-color: rgb\(255, 128, 0\)/);
    assert.equal(page._dots.children[1].style_class, 'notchfolk-timer-dot now');
    const dots = page._dots;
    sync.call(page, state);
    assert.equal(page._dots, dots);
    assert.equal(page._dots.children.length, 4);
});

test('Timer update drains the ring and gives Start the break colour', () => {
    const remainingMs = runInNewContext(`(${declaration('export function remainingMs(state) {')})`, {Format: {nowMs: () => 30_000}});
    const enabled = [];
    const context = {
        remainingMs,
        leftOf,
        Format: {duration: value => `time:${value}`, nowMs: () => 30_000},
        DEFAULT_STATE: {phase: 'idle', running: false, remaining_ms: 1, duration_ms: 1},
        PHASES: {focus: 'Focus', short_break: 'Break'},
        timerColor: () => [0, 1, 0],
        icon: name => name,
        swapIcon: (sign, gicon) => { sign.gicon = gicon; },
        setEnabled: (button, value) => enabled.push(value),
    };
    const update = runInNewContext(`({${method('_update() {')}})._update`, context);
    const classes = new Set();
    const page = {
        daemon: {state: {pomodoro: {phase: 'short_break', running: true, ends_at_ms: 60_000, remaining_ms: 60_000, duration_ms: 120_000}}},
        _ring: {}, _time: {}, _phase: {},
        _play: {sign: {}, text: {}, button: {add_style_class_name: name => classes.add(name), remove_style_class_name: name => classes.delete(name)}},
        _reset: {button: {}}, _syncLock() {}, _syncRound() {}, _syncNote() {}, _scheduleTick() {},
    };
    update.call(page);
    assert.equal(page._ring.progress, 0.25);
    assert.equal(page._time.text, 'time:30000');
    assert.equal(page._phase.text, 'Break');
    assert.equal(page._play.text.text, 'Pause');
    assert.equal(classes.has('break'), true);
    assert.deepEqual(enabled, [true]);
});
