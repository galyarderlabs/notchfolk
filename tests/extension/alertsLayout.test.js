// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import {goesOut} from '../../gnome-extension/src/alertSwipeRules.js';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const alerts = read('src/alerts.js');
const peek = read('src/peek.js');
const controller = read('src/controller.js');

function exportedFunction(source, name) {
    const start = source.indexOf(`export function ${name}(`);
    assert.notEqual(start, -1, `missing ${name}`);
    const end = source.indexOf('\n}\n', start);
    assert.notEqual(end, -1, `unclosed ${name}`);
    return source.slice(start, end + 3).replace('export function', 'function');
}

function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed ${signature}`);
    return source.slice(start, end + 6);
}

const systemContext = {
    LOW_BATTERY: 20,
    STATUS_DURATION: 2600,
    REMINDER_DURATION: 8000,
    batteryIcon: percent => percent <= 20 ? 'battery-low' : 'battery',
    percentText: value => `${Math.round(value)}%`,
    deviceIcon: icon => icon,
};
const system = runInNewContext(`${exportedFunction(alerts, 'system')}; system`, systemContext);

test('charging and device-battery alerts are plain cards without rings, pulses, or count-up inputs', () => {
    const cases = [
        system({kind: 'power', plugged: true, percent: 80}),
        system({kind: 'power', plugged: false, percent: 10}),
        system({kind: 'battery_low', percent: 10}),
        system({kind: 'battery_full', percent: 100}),
        system({kind: 'bluetooth', connected: true, device: {path: '/phone', icon: 'phone', battery: 55}}),
        system({kind: 'bluetooth_low', device: {path: '/phone', icon: 'phone', battery: 10}}),
        system({kind: 'device_battery', name: 'Phone', low: true, percent: 10}),
        system({kind: 'device_battery', name: 'Phone', low: false, percent: 100}),
    ];
    for (const alert of cases) {
        assert.ok(alert);
        assert.equal('ring' in alert, false);
        assert.equal('ringIconSize' in alert, false);
        assert.equal('motion' in alert, false);
    }
    assert.equal(cases[1].tone, 'bad');
    assert.equal(cases[2].tone, 'bad');
    assert.equal(cases[5].tone, 'bad');
    assert.equal(cases[6].tone, 'bad');
});

test('AI-limit alerts keep their provider and warning tone but no ring', () => {
    const usage = runInNewContext(`${exportedFunction(alerts, 'usage')}; usage`, {
        GLib: {DateTime: {new_from_unix_local: () => ({format: () => 'Mon'})}},
        Format: {timeOfDay: () => '10:00'},
        usageProvider: provider => provider,
        limitName: window => window,
        percentText: value => `${Math.round(value)}%`,
        REMINDER_DURATION: 8000,
        Date,
    });
    const alert = usage('claude', 'Week', 90, 0, 80);
    assert.equal(alert.icon, 'notchfolk-claude');
    assert.equal(alert.value, '90%');
    assert.equal(alert.tone, 'bad');
    assert.equal('ring' in alert, false);
});

test('Peek uses plain badges, a 290 px notification minimum, 400 px maximum, and red warning values', () => {
    assert.ok(peek.includes('const MAX_WIDTH = 400;'));
    assert.ok(peek.includes('const NOTIFICATION_WIDTH = 290;'));
    assert.ok(peek.includes('const SONG_WIDTH = 300;'));
    assert.ok(peek.includes("alert.wide ? SONG_WIDTH : alert.kind === 'notification' ? NOTIFICATION_WIDTH : 0"));
    assert.ok(peek.includes('Math.max(px(this._least), natural)'));
    assert.ok(peek.includes("alert.tone === 'bad' ? `color: ${color};` : null"));
    assert.equal(peek.includes('this._ring'), false);
    assert.equal(peek.includes('_syncCount'), false);
    assert.equal(peek.includes('Art, LevelBar, Ring,'), false);
});

test('a transient notification is destroyed only after its alert goes', () => {
    assert.ok(alerts.includes('onGone: () => {'));
    assert.ok(alerts.includes('if (item.isTransient && !withdrawn.has(item))'));
    assert.ok(alerts.includes('item.destroy(MessageTray.NotificationDestroyedReason.EXPIRED)'));
    assert.ok(controller.includes('alert?.onGone?.();'));
    const dismiss = method(controller, '_dismissAlert(showNext) {');
    assert.ok(dismiss.indexOf('alert?.onGone?.();') > dismiss.indexOf('this._alert = null;'));
});

test('volume-island-only is additive, off by default, and changes only whole-display volume routing', () => {
    const schema = read('schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
    assert.match(schema, /<key name="volume-island-only" type="b">\s*<default>false<\/default>/);
    const prefs = read('prefs.js');
    assert.ok(prefs.includes("switchRow(settings, 'volume-island-only'"));
    assert.ok(prefs.includes("settings.bind('replace-osd', islandOnly, 'sensitive'"));

    const showOsd = runInNewContext(`({${method(controller, '_showOsd(icon, label, level, maxLevel, displays = null) {')}})._showOsd`, {
        Main: {layoutManager: {monitors: [{}, {}]}},
        global: {display: {get_current_monitor: () => 1}},
    });
    const page = {
        _monitor: {index: 0}, _mirrors: [], _expandWanted: false, _voiceOpen: false, _alertsAllowed: true,
        _settings: {get_boolean: key => key === 'replace-osd' ? true : key === 'volume-island-only' ? page.islandOnly : false},
        islandOnly: false, posted: [],
        _postOsd(...args) { this.posted.push(args); },
    };
    assert.deepEqual([...showOsd.call(page, {}, 'Volume', 50, 100)], [0]);
    assert.equal(page.posted.length, 1);
    page.islandOnly = true;
    assert.equal(showOsd.call(page, {}, 'Volume', 50, 100), true);
    assert.equal(page.posted.length, 2);
    assert.deepEqual([...showOsd.call(page, {}, 'Brightness', 50, 100, {0: {level: 50, maxLevel: 100}})], [0]);
    assert.equal(page.posted.length, 3);
});

test('alert dragging is wired to dismiss only closable peeks and always resets on dismissal or destroy', () => {
    assert.ok(controller.includes("import {AlertSwipe} from './alertSwipe.js';"));
    assert.ok(controller.includes('this._alertSwipe = new AlertSwipe(island, {'));
    assert.ok(controller.includes('Boolean(this._alert?.closable) && !this._alert.onDismissed'));
    assert.ok(controller.includes('onOut: () => this._alert && !this._expandWanted && this._dismissAlert(true)'));
    assert.ok(controller.includes('if (this._alertHoldsHover || this._alertSwipe.busy)'));
    assert.ok(controller.includes('if (this._alertSwipe.busy) {'));
    assert.ok(controller.includes('this._alertSwipe.reset();'));
    assert.ok(controller.includes('this._alertSwipe.destroy();'));
});

test('a released alert drag has one deterministic outcome in either direction', () => {
    const source = read('src/alertSwipe.js');
    const letGo = runInNewContext(`({${method(source, '_letGo(drag) {')}})._letGo`, {
        goesOut,
        St: {Settings: {get: () => ({enable_animations: false})}},
        Clutter: {AnimationMode: {EASE_OUT_QUAD: 1, EASE_OUT_BACK: 2}},
    });
    for (const [x, out] of [[116, true], [-116, true], [115, false], [-115, false]]) {
        const calls = [];
        const page = {
            _island: {translation_x: x, opacity: 100}, _epoch: 0, _sliding: false,
            _onOut: () => calls.push('out'), _onBack: () => calls.push('back'),
        };
        letGo.call(page, {x, width: 290});
        assert.deepEqual(calls, [out ? 'out' : 'back']);
        assert.equal(page._island.translation_x, 0);
        assert.equal(page._island.opacity, 255);
        assert.equal(page._sliding, false);
    }
    assert.ok(source.includes("drag.grab.connect('notify::revoked'"));
    assert.ok(source.includes('this.reset();\n                    this._onBack();'));
});

test('notification and song minimum widths grow to the content, then stop at 400 px', () => {
    const descriptor = runInNewContext(`({${method(peek, 'get preferredWidth() {')}})`, {
        px: value => value, MAX_WIDTH: 400, DECISION_WIDTH: 440, ACTIONS_WIDTH: 560,
    });
    const get = Object.getOwnPropertyDescriptor(descriptor, 'preferredWidth').get;
    const width = (natural, least, lines = 1) => get.call({
        _fit() {}, _row: {get_preferred_width: () => [0, natural]}, _asks: false,
        _code: {visible: false}, _titleLines: lines, _subtitleLines: 1, _least: least,
    });
    assert.equal(width(100, 290), 290);
    assert.equal(width(350, 290), 350);
    assert.equal(width(500, 290), 400);
    assert.equal(width(100, 300), 300);
    assert.equal(width(350, 290, 2), 400);
});

test('alert subtitles use final readable values without Large-alert scaling', () => {
    const css = read('stylesheet.css');
    assert.match(css, /\.notchfolk-peek-subtitle \{ font-size: 13px; color: rgba\(255, 255, 255, 0\.75\); \}/);
    assert.match(css, /#notchfolkIsland\.notchfolk-translucent \.notchfolk-peek-subtitle \{ color: rgba\(255, 255, 255, 0\.83\); \}/);
    assert.doesNotMatch(css, /notchfolk-peek-large/);
});
