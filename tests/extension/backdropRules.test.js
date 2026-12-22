// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import {barStrip, isLight, meanLuminance} from '../../gnome-extension/src/backdropRules.js';

const monitor = {width: 1920, height: 1080};
const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');

test('the part of the wallpaper behind the bar, by how GNOME lays it out', () => {
    assert.deepEqual(barStrip({width: 200, height: 200}, monitor, 54, 'zoom'), {x: 0, y: 43.75, width: 200, height: 5.625});
    assert.deepEqual(barStrip({width: 3840, height: 1080}, monitor, 54, 'zoom'), {x: 960, y: 0, width: 1920, height: 54});
    assert.deepEqual(barStrip({width: 192, height: 192}, monitor, 54, 'stretched'), {x: 0, y: 0, width: 192, height: 9.6});
    assert.equal(barStrip({width: 400, height: 100}, monitor, 54, 'scaled'), null);
    assert.deepEqual(barStrip({width: 192, height: 108}, monitor, 54, 'scaled'), {x: 0, y: 0, width: 192, height: 5.4});
    assert.deepEqual(barStrip({width: 3840, height: 2160}, monitor, 54, 'centered'), {x: 960, y: 540, width: 1920, height: 54});
    assert.equal(barStrip({width: 100, height: 100}, monitor, 54, 'centered'), null);
    for (const mode of ['wallpaper', 'none', ''])
        assert.equal(barStrip({width: 200, height: 200}, monitor, 54, mode), null);
    assert.equal(barStrip({width: 0, height: 200}, monitor, 54, 'zoom'), null);
    assert.equal(barStrip({width: 200, height: 200}, monitor, 0, 'zoom'), null);
    assert.equal(barStrip(null, monitor, 54, 'zoom'), null);
});

test('the brightness of that part alone, at least one pixel of it', () => {
    const pixels = Uint8Array.from([255, 255, 255, 255, 255, 255, 0, 0, 0, 0, 0, 0, 0, 0]);
    const image = {width: 2, height: 2, rowstride: 7, channels: 3};
    const near = (value, wanted) => assert.ok(Math.abs(value - wanted) < 1e-9, `${value} is not ${wanted}`);
    near(meanLuminance(pixels, image, {x: 0, y: 0, width: 2, height: 1}), 1);
    near(meanLuminance(pixels, image, {x: 0, y: 1, width: 2, height: 1}), 0);
    near(meanLuminance(pixels, image, {x: 0, y: 0, width: 2, height: 2}), 0.5);
    near(meanLuminance(pixels, image, {x: 0, y: 0, width: 2, height: 0.1}), 1);
    near(meanLuminance(pixels, image, {x: 5, y: 5, width: 1, height: 1}), 0);
    const green = Uint8Array.from([0, 255, 0, 255]);
    assert.ok(Math.abs(meanLuminance(green, {width: 1, height: 1, rowstride: 4, channels: 4}, {x: 0, y: 0, width: 1, height: 1}) - 0.7152) < 1e-9);
});

test('light past a mark, and light until well under it', () => {
    assert.equal(isLight(0.7), true);
    assert.equal(isLight(0.6), false);
    assert.equal(isLight(0.6, true), true);
    assert.equal(isLight(0.5, true), false);
});

test('the light-bar class yields to overview transitions and ineligible looks', () => {
    const source = read('src/shell.js');
    const start = source.indexOf('    _syncLight() {');
    assert.ok(start >= 0);
    const end = source.indexOf('\n    }', start);
    assert.ok(end > start);
    const method = source.slice(start, end + '\n    }'.length);
    const main = {overview: {visible: false, animationInProgress: false}, panel: {}};
    let followedPale = false;
    const sync = runInNewContext(`({${method}})._syncLight`, {
        Main: main,
        Theme: {followedPale: () => followedPale},
        LIGHT_BAR_CLASS: 'notchfolk-light-bar',
        SEE_THROUGH_BELOW: 50,
        setStyleClasses: (panel, classes) => (panel.classes = classes),
    });
    const bar = {_color: 0, _backdrop: {light: true}, _atTop: true, _lightTone: false};
    const light = () => {
        sync.call(bar);
        return main.panel.classes['notchfolk-light-bar'];
    };
    assert.equal(light(), true);
    main.overview.visible = true;
    assert.equal(light(), false);
    main.overview.visible = false;
    main.overview.animationInProgress = true;
    assert.equal(light(), false);
    main.overview.animationInProgress = false;
    bar._color = 50;
    assert.equal(light(), false);
    bar._color = null;
    assert.equal(light(), false);
    followedPale = true;
    assert.equal(light(), true);
    main.overview.animationInProgress = true;
    assert.equal(light(), false);
    main.overview.animationInProgress = false;
    bar._atTop = false;
    assert.equal(light(), false);
});

test('dark top-bar text follows wallpaper and overview changes and is removed on destroy', () => {
    const shell = read('src/shell.js');
    assert.ok(shell.includes("settings.connect('changed::top-bar-dark-text', () => this._syncBackdrop())"));
    assert.ok(shell.includes('new BarBackdrop(() => this._syncLight())'));
    assert.ok(shell.includes("['showing', 'hidden'].map(signal => Main.overview.connect(signal, () => this._syncLight()))"));
    assert.ok(shell.includes('this._backdrop?.destroy();'));
    assert.ok(shell.includes('[LIGHT_BAR_CLASS]: false'));
    assert.ok(read('src/barBackdrop.js').includes('file.is_native()'));
    const css = read('stylesheet.css');
    assert.ok(css.includes('#panel.notchfolk-light-bar .panel-button { color: #1d1d1f; }'));
    assert.ok(!css.includes('#panel.notchfolk-glass-bar .panel-button'));
});

test('a light top-bar tone uses white and dark text from 35 percent, without changing the island look', () => {
    const source = read('src/shell.js');
    const method = signature => {
        const start = source.indexOf(`    ${signature} {`);
        assert.ok(start >= 0, `${signature} is missing`);
        const end = source.indexOf('\n    }', start);
        assert.ok(end > start);
        return source.slice(start, end + '\n    }'.length);
    };
    const rule = runInNewContext(`({${method('_barRule(opacity)')}})._barRule`, {});
    const bar = {_lightTone: false};
    assert.equal(rule.call(bar, 100), 'background-color: #000000');
    bar._lightTone = true;
    assert.equal(rule.call(bar, 100), 'background-color: rgba(255, 255, 255, 1)');
    assert.equal(rule.call(bar, 35), 'background-color: rgba(255, 255, 255, 0.35)');
    assert.equal(rule.call(bar, 0), 'background-color: transparent');

    const main = {overview: {visible: false, animationInProgress: false}, panel: {}};
    const sync = runInNewContext(`({${method('_syncLight()')}})._syncLight`, {
        Main: main,
        Theme: {followedPale: () => false},
        LIGHT_BAR_CLASS: 'notchfolk-light-bar',
        SEE_THROUGH_BELOW: 50,
        LIGHT_TEXT_FROM: 35,
        setStyleClasses: (panel, classes) => (panel.classes = classes),
    });
    const tone = {_color: 35, _backdrop: null, _atTop: true, _lightTone: true};
    sync.call(tone);
    assert.equal(main.panel.classes['notchfolk-light-bar'], true);
    tone._color = 34;
    sync.call(tone);
    assert.equal(main.panel.classes['notchfolk-light-bar'], false);
    tone._color = 100;
    tone._lightTone = false;
    sync.call(tone);
    assert.equal(main.panel.classes['notchfolk-light-bar'], false);
});

test('light tone below 35 percent reads the wallpaper without requiring the separate dark-text switch', () => {
    const source = read('src/shell.js');
    const start = source.indexOf('    _syncBackdrop() {');
    assert.ok(start >= 0);
    const end = source.indexOf('\n    }', start);
    assert.ok(end > start);
    const method = source.slice(start, end + '\n    }'.length);
    let readers = 0;
    let destroyed = 0;
    class Backdrop {
        constructor() { readers++; }
        destroy() { destroyed++; }
    }
    const values = {'top-bar-dark-text': false, 'top-bar-tone': 'light'};
    const settings = {
        get_boolean: key => values[key],
        get_string: key => values[key],
    };
    const main = {overview: {connect: () => 1, disconnect: () => {}}};
    const sync = runInNewContext(`({${method}})._syncBackdrop`, {
        BarBackdrop: Backdrop,
        Main: main,
        LIGHT_TEXT_FROM: 35,
    });
    const bar = {_settings: settings, opacity: 34, _backdrop: null, _overviewIds: null, _syncLight() {}};
    sync.call(bar);
    assert.equal(readers, 1, 'the light tone reads the wallpaper below 35%');
    bar.opacity = 35;
    sync.call(bar);
    assert.equal(destroyed, 1, 'the reader is released when dark text no longer depends on the wallpaper');
});
