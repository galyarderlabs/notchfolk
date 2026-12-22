// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import {barLevels} from '../../gnome-extension/src/cavaCore.js';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}
function barsMethod(widgets, signature) {
    const start = widgets.indexOf('export const Bars');
    const end = widgets.indexOf('/** Lets go of the icon theme', start);
    assert.ok(start >= 0 && end > start, 'Bars class boundaries exist');
    return method(widgets.slice(start, end), signature);
}

test('Bars levels ease toward cava heights and null restores dancing', () => {
    const widgets = read('src/widgets.js');
    const api = runInNewContext('({' + barsMethod(widgets, 'set levels(levels) {') + '})', {
        barLevels,
        BARS_EASE: 0.4,
    });
    const setLevels = Object.getOwnPropertyDescriptor(api, 'levels').set;
    let stops = 0;
    let bounces = 0;
    const view = {
        _following: false,
        _playing: true,
        mapped: true,
        _bars: Array.from({length: 4}, () => ({scale_y: 0.2})),
        _stop() {
            stops++;
        },
        _bounce() {
            bounces++;
        },
    };
    const bass = Array.from({length: 16}, (_, i) => i < 4 ? 1 : 0);
    setLevels.call(view, bass);
    assert.equal(view._following, true);
    assert.equal(stops, 1);
    assert.ok(view._bars[0].scale_y > view._bars[1].scale_y);
    assert.ok(Math.abs(view._bars[0].scale_y - 0.52) < 1e-9);
    setLevels.call(view, null);
    assert.equal(view._following, false);
    assert.equal(bounces, 4);
    const heights = view._bars.map(bar => bar.scale_y);
    view._playing = false;
    setLevels.call(view, bass);
    assert.deepEqual(view._bars.map(bar => bar.scale_y), heights);
});

test('Bars never starts a random bounce while following cava', () => {
    const widgets = read('src/widgets.js');
    const bouncingBars = new Set();
    const api = runInNewContext('({' + barsMethod(widgets, '_bounce(index) {') + '})', {
        St: {Settings: {get: () => ({enable_animations: true, slow_down_factor: 1})}},
        GLib: {get_monotonic_time: () => 1000},
        bouncingBars,
        syncBarsTimer: () => {},
    });
    const view = {
        _playing: true,
        _following: true,
        _bars: [{mapped: true, scale_y: 0.5}],
        _bounces: [{on: false, from: 0, to: 0, start: -1, duration: 0}],
        _stopClock() {},
    };
    api._bounce.call(view, 0);
    assert.equal(view._bounces[0].on, false);
    assert.equal(bouncingBars.size, 0);
    view._following = false;
    api._bounce.call(view, 0);
    assert.equal(view._bounces[0].on, true);
});

test('compact listens only while enabled, playing, mapped, and Music is visible', () => {
    const compact = read('src/compact.js');
    const calls = [];
    let playing = true;
    let enabled = false;
    let hidden = [];
    const Cava = {
        listen: listener => calls.push(['listen', listener]),
        unlisten: listener => calls.push(['unlisten', listener]),
    };
    const api = runInNewContext('({' + method(compact, '_syncBars() {') + '})', {
        Cava,
        Playback: {isPlaying: () => playing},
    });
    const onLevels = () => {};
    const view = {
        mapped: true,
        _idle: false,
        _daemon: {state: {nowPlaying: {}}},
        _settings: {
            get_boolean: () => enabled,
            get_strv: () => hidden,
        },
        _bars: {mapped: true, playing: false},
        _followsMusic: false,
        _onLevels: onLevels,
    };
    api._syncBars.call(view);
    assert.equal(view._bars.playing, true);
    assert.equal(calls.length, 0);
    enabled = true;
    api._syncBars.call(view);
    api._syncBars.call(view);
    assert.deepEqual(calls, [['listen', onLevels]]);
    playing = false;
    api._syncBars.call(view);
    assert.deepEqual(calls.at(-1), ['unlisten', onLevels]);
    assert.equal(view._bars.playing, false);
    playing = true;
    api._syncBars.call(view);
    view.mapped = false;
    api._syncBars.call(view);
    assert.deepEqual(calls.at(-1), ['unlisten', onLevels]);
    view.mapped = true;
    api._syncBars.call(view);
    hidden = ['music'];
    api._syncBars.call(view);
    assert.deepEqual(calls.at(-1), ['unlisten', onLevels]);
    assert.equal(view._bars.playing, false);
    view._bars.mapped = false;
    hidden = [];
    api._syncBars.call(view);
    assert.deepEqual(calls.at(-1), ['unlisten', onLevels]);
});

test('cava bars have an opt-in schema row, real listener wiring, and destroy cleanup', () => {
    const schema = read('schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
    const prefs = read('prefs.js');
    const compact = read('src/compact.js');
    const key = schema.match(/<key name="bars-follow-music" type="b">([\s\S]*?)<\/key>/);
    assert.ok(key, 'bars-follow-music exists');
    assert.match(key[1], /<default>false<\/default>/);
    assert.match(key[1], /low notes on the left/);
    assert.match(key[1], /sends nothing anywhere/);
    assert.ok(prefs.includes("cavaRow(settings, 'bars-follow-music'"));
    assert.ok(compact.includes("import * as Cava from './cava.js';"));
    assert.ok(compact.includes("import {listener} from './cavaCore.js';"));
    assert.ok(compact.includes('const heard = listener();'));
    assert.ok(compact.includes("settings.connect('changed::bars-follow-music'"));
    assert.ok(compact.includes("this._bars.connect('notify::mapped'"));
    const destroy = method(compact, '_onDestroy() {');
    assert.ok(destroy.includes('this._settings.disconnect(this._barsChanged);'));
    assert.ok(destroy.includes('Cava.unlisten(this._onLevels);'));
});

test('spec and security describe cava locality, fallback, restart, and cover retries', () => {
    const spec = readFileSync(new URL('../../docs/product-spec.md', import.meta.url), 'utf8');
    const security = readFileSync(new URL('../../SECURITY.md', import.meta.url), 'utf8');
    assert.match(spec, /Bars move with the music/);
    assert.match(spec, /low notes on the left/);
    assert.match(spec, /1\.5 s/);
    assert.match(spec, /5 s/);
    assert.match(security, /cava.*local only/is);
    assert.match(security, /cava.*sends nothing anywhere/is);
    assert.match(security, /Cover art.*retried with exponential backoff/is);
});
