// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import * as rules from '../../gnome-extension/src/barRules.js';
import {LIFT_SCALE, LIFT_UP} from '../../gnome-extension/src/dockRules.js';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const shell = read('src/shell.js');
const barItems = read('src/barItems.js');
const dock = read('src/dock.js');
const black = {red: 0, green: 0, blue: 0, alpha: 255};

function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

test('only a black island blends into Notchfolk’s opaque dark bar', () => {
    assert.equal(rules.blendsWithBar({theme: 'black', colors: true, opacity: 100}), true);
    assert.equal(rules.blendsWithBar({theme: 'black', colors: true, opacity: 80}), false);
    assert.equal(rules.blendsWithBar({theme: 'black', colors: true, opacity: 100, light: true}), false);
    for (const theme of ['glass', 'clear', 'crystal', 'followed'])
        assert.equal(rules.blendsWithBar({theme, colors: true, opacity: 100}), false);
});

test('an externally styled bar blends only while its actual background is solid RGB black', () => {
    assert.equal(rules.blendsWithBar({theme: 'black', colors: false, background: black}), true);
    assert.equal(rules.blendsWithBar({theme: 'black', colors: false, background: {...black, alpha: 0}}), false);
    assert.equal(rules.blendsWithBar({theme: 'black', colors: false,
        background: {red: 250, green: 250, blue: 251, alpha: 255}}), false);
    assert.equal(rules.blendsWithBar({theme: 'black', colors: false,
        background: {red: 48, green: 48, blue: 48, alpha: 255}}), false);
    assert.equal(rules.blendsWithBar({theme: 'black', colors: false, background: null}), false);
    assert.equal(rules.blendsWithBar({theme: 'glass', colors: false, background: black}), false);
});

test('TopBar reads the panel theme node when Notchfolk does not colour the bar', () => {
    let theme = 'black';
    let background = black;
    let colors = false;
    const bar = runInNewContext(`({${method(shell, 'get blendsIn() {')}})`, {
        blendsWithBar: rules.blendsWithBar,
        Theme: {name: () => theme},
        Main: {panel: {peek_theme_node: () => ({get_background_color: () => background})}},
    });
    Object.defineProperty(bar, 'colors', {get: () => colors});
    bar.opacity = 0;
    bar._lightTone = false;
    assert.equal(bar.blendsIn, true);
    background = {...black, alpha: 120};
    assert.equal(bar.blendsIn, false);
    colors = true;
    bar.opacity = 100;
    assert.equal(bar.blendsIn, true, 'Notchfolk’s own opaque black setting needs no theme-node read');
    bar.opacity = 99;
    assert.equal(bar.blendsIn, false);
    theme = 'glass';
    bar.opacity = 100;
    assert.equal(bar.blendsIn, false);
});

test('TopBar emits only an actual blend change and cleans up its panel-style later', () => {
    const sync = runInNewContext(`({${method(shell, '_syncBlend() {')}})._syncBlend`, {});
    const emitted = [];
    const bar = {
        _blended: false,
        blendsIn: false,
        emit: signal => emitted.push(signal),
    };
    sync.call(bar);
    assert.deepEqual(emitted, []);
    bar.blendsIn = true;
    sync.call(bar);
    sync.call(bar);
    assert.deepEqual(emitted, ['style-changed']);
    assert.equal(bar._blended, true);

    assert.ok(shell.includes("import {alongTop, blendsWithBar, centreRoom} from './barRules.js';"));
    assert.ok(shell.includes("Main.panel.connect('style-changed'"));
    assert.ok(shell.includes('Meta.LaterType.BEFORE_REDRAW'));
    assert.ok(shell.includes('Main.panel.disconnect(this._barRestyled)'));
    assert.ok(shell.includes('global.compositor.get_laters().remove(this._blendLater)'));
    assert.ok(shell.includes('this._blended = this.blendsIn;'));
});

test('panel destruction cancels BarItems idle work and prevents every later run', () => {
    const idle = new Map();
    const removed = [];
    let nextId = 1;
    const GLib = {
        PRIORITY_DEFAULT_IDLE: 0,
        SOURCE_REMOVE: false,
        idle_add(_priority, callback) {
            const id = nextId++;
            idle.set(id, callback);
            return id;
        },
        source_remove(id) {
            removed.push(id);
            idle.delete(id);
        },
    };
    const methods = runInNewContext(`({${method(barItems, '_later(name, run) {')}, ${method(barItems, '_dropLaters() {')}, ${method(barItems, '_endLaters() {')}})`, {GLib});
    const runs = [];
    const bar = {_laters: {}, _ended: false, ...methods};
    bar._later('fit', () => runs.push('fit'));
    bar._later('fit', () => runs.push('duplicate'));
    assert.equal(idle.size, 1);
    bar._endLaters();
    assert.equal(bar._ended, true);
    assert.equal(idle.size, 0);
    assert.deepEqual(removed, [1]);
    bar._later('place', () => runs.push('place'));
    assert.equal(idle.size, 0);
    assert.deepEqual(runs, []);
    assert.ok(barItems.includes("listen(Main.panel, 'destroy', () => this._endLaters())"));
    assert.ok(barItems.includes('this._laters = {};'));
});

test('running dots are placed again after style, allocation, and visibility changes without duplicate watchers', () => {
    const watch = runInNewContext(`({${method(dock, '_watchDot(dot) {')}})._watchDot`, {});
    const listeners = new Map();
    let nextId = 1;
    const dot = {
        connect(signal, callback) {
            const id = nextId++;
            listeners.set(id, {signal, callback});
            return id;
        },
    };
    let applied = 0;
    const page = {
        _dots: new WeakSet(),
        _actor: {},
        _applyLater: () => applied++,
    };
    watch.call(page, dot);
    watch.call(page, dot);
    assert.equal(listeners.size, 3);
    assert.deepEqual([...listeners.values()].map(entry => entry.signal).sort(),
        ['notify::allocation', 'notify::visible', 'style-changed']);
    for (const {callback} of listeners.values())
        callback();
    assert.equal(applied, 3);
    page._actor = null;
    for (const {callback} of listeners.values())
        callback();
    assert.equal(applied, 3, 'teardown leaves no late dock work');
    assert.ok(dock.includes('this._dots = new WeakSet();'));
    assert.ok(dock.includes('this._watchDot(dot);'));
});

test('dock background corners clamp to its current size at every UI scale', () => {
    const round = runInNewContext(`({${method(dock, '_roundBack() {')}})._roundBack`, {
        RADIUS: 20,
        uiScale: () => 2,
    });
    const styles = [];
    const page = {
        _backSkin: 'background-color: #000000;',
        _back: {
            width: 200,
            height: 30,
            set_style: style => styles.push(style),
        },
    };
    round.call(page);
    assert.equal(styles.at(-1), 'background-color: #000000; border-radius: 7px;');
    page._back.height = 100;
    round.call(page);
    assert.equal(styles.at(-1), 'background-color: #000000; border-radius: 20px;');
    page._back.width = 12;
    round.call(page);
    assert.equal(styles.at(-1), 'background-color: #000000; border-radius: 3px;');
    assert.ok(dock.includes('this._roundBack();'));
    assert.ok(dock.includes('this._backSkin = skin;'));
});

test('existing v1.9.1 bar colour and dock magnification defaults stay unchanged', () => {
    const schema = read('schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
    assert.match(schema, /<key name="top-bar-color" type="b">\s*<default>true<\/default>/);
    assert.equal(LIFT_UP, 4);
    assert.equal(LIFT_SCALE, 1.3);
});
