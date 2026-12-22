// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import * as rules from '../../gnome-extension/src/glassRules.js';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const glass = read('src/glass.js');

function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

test('blur shrink steps at 12 and 24 px', () => {
    assert.equal(rules.blurShrink(0), 1);
    assert.equal(rules.blurShrink(11.99), 1);
    assert.equal(rules.blurShrink(12), 2);
    assert.equal(rules.blurShrink(23.99), 2);
    assert.equal(rules.blurShrink(24), 4);
    assert.equal(rules.blurShrink(40), 4);
});

test('shrunk frames round outwards on positive and negative coordinates', () => {
    assert.deepEqual(rules.shrunkFrame({x: -3.2, y: 5.1, width: 10.2, height: 8.2}, 4),
        {x: -4, y: 4, width: 12, height: 12});
    assert.deepEqual(rules.shrunkFrame({x: 5, y: 15, width: 110, height: 60}, 4),
        {x: 4, y: 12, width: 112, height: 64});
    assert.deepEqual(rules.shrunkFrame({x: 4, y: 8, width: 12, height: 16}, 4),
        {x: 4, y: 8, width: 12, height: 16});
});

test('overlap includes negative coordinates but excludes edges that only touch', () => {
    const frame = {x: -10, y: -10, width: 20, height: 20};
    assert.equal(rules.overlaps(frame, {x: -5, y: -5, width: 2, height: 2}), true);
    assert.equal(rules.overlaps(frame, {x: 10, y: -10, width: 5, height: 20}), false);
    assert.equal(rules.overlaps(frame, {x: -10, y: 10, width: 20, height: 5}), false);
    assert.equal(rules.overlaps(frame, {x: -30, y: -30, width: 5, height: 5}), false);
});

test('Glass look scales the blur radius and replaces the frame when padding changes', () => {
    const setter = runInNewContext(`({${method(glass, 'set look(blur) {')}})`, {
        blurShrink: rules.blurShrink,
    });
    const calls = [];
    const page = {
        _blur: {},
        _pad: 0,
        _shrink: 1,
        _start: () => calls.push('start'),
        _stop: () => calls.push('stop'),
        _placeFrame: () => calls.push('frame'),
        _placeCopies: () => calls.push('copies'),
        _syncVisible: () => calls.push('visible'),
    };
    Object.getOwnPropertyDescriptor(setter, 'look').set.call(page, {radius: 24, brightness: 0.8});
    assert.equal(page._blur.radius, 6);
    assert.equal(page._blur.brightness, 0.8);
    assert.equal(page._shrink, 4);
    assert.deepEqual(calls, ['start', 'frame', 'copies', 'visible']);

    calls.length = 0;
    Object.getOwnPropertyDescriptor(setter, 'look').set.call(page, {radius: 24, brightness: 0.8});
    assert.deepEqual(calls, ['start', 'visible']);
    calls.length = 0;
    Object.getOwnPropertyDescriptor(setter, 'look').set.call(page, {radius: 12, brightness: 0.8});
    assert.equal(page._blur.radius, 6);
    assert.equal(page._shrink, 2);
    assert.deepEqual(calls, ['start', 'frame', 'copies', 'visible']);
    calls.length = 0;
    Object.getOwnPropertyDescriptor(setter, 'look').set.call(page, null);
    assert.deepEqual(calls, ['stop', 'visible']);
});

test('Glass frame rectangles use outward shrink steps and drive the small frame transform', () => {
    const frameRect = runInNewContext(`({${method(glass, '_frameRect() {')}})._frameRect`, {
        shrunkFrame: rules.shrunkFrame,
    });
    const page = {
        _rect: {stageX: 10, stageY: 20, width: 100, height: 50},
        _pad: 5,
        _shrink: 4,
    };
    assert.deepEqual(frameRect.call(page), {x: 4, y: 12, width: 112, height: 64});

    const placeFrame = runInNewContext(`({${method(glass, '_placeFrame() {')}})._placeFrame`, {});
    const calls = [];
    const transformed = {
        _rect: {stageX: 100, stageY: 50},
        _shrink: 4,
        _frameRect: () => ({x: 96, y: 46, width: 108, height: 64}),
        _frame: {
            set_position: (x, y) => calls.push(['frame-position', x, y]),
            set_size: (width, height) => calls.push(['frame-size', width, height]),
            set_scale: (x, y) => calls.push(['frame-scale', x, y]),
        },
        _layers: {
            set_scale: (x, y) => calls.push(['layers-scale', x, y]),
            set_position: (x, y) => calls.push(['layers-position', x, y]),
        },
    };
    placeFrame.call(transformed);
    assert.deepEqual(calls, [
        ['frame-position', -4, -4],
        ['frame-size', 27, 16],
        ['frame-scale', 4, 4],
        ['layers-scale', 0.25, 0.25],
        ['layers-position', -24, -11.5],
    ]);
});

test('only windows that reach the frame invalidate copies or uncover pruned windows', () => {
    const reaches = runInNewContext(`({${method(glass, '_reaches(actor) {')}})._reaches`, {
        overlaps: rules.overlaps,
    });
    const actor = {x: 500, y: 500, width: 20, height: 20};
    const page = {
        _overview: null,
        _windows: new Map(),
        _frameRect: () => ({x: 0, y: 0, width: 100, height: 100}),
    };
    assert.equal(reaches.call(page, actor), false);
    actor.x = 90;
    actor.y = 90;
    assert.equal(reaches.call(page, actor), true);
    actor.x = 500;
    actor.y = 500;
    page._windows.set(actor, {});
    assert.equal(reaches.call(page, actor), true);
    page._windows.clear();
    actor.meta_window = {is_override_redirect: () => true};
    assert.equal(reaches.call(page, actor), true);
    actor.meta_window = null;
    page._frameRect = () => null;
    assert.equal(reaches.call(page, actor), true);
    page._overview = {};
    assert.equal(reaches.call(page, actor), false);
    assert.ok(glass.includes("'notify::allocation', () => this._reaches(actor) ? this._queueSync() : this._places = null"));
    assert.ok(glass.includes('actor.connectObject(signal, () => this._reaches(actor) && this._unprune(), this);'));
});

test('top bar copies are hidden away from the frame and layers keep their shrunk transform', () => {
    const panel = {
        mapped: true,
        width: 200,
        height: 20,
        x: 0,
        y: 200,
        apply_relative_transform_to_point() { return {x: 0, y: this.y}; },
    };
    const placeCopies = runInNewContext(`({${method(glass, '_placeCopies() {')}})._placeCopies`, {
        overlaps: rules.overlaps,
        Graphene: {Point3D: class Point3D {}},
        Main: {
            layoutManager: {
                panelBox: {opacity: 1, x: 0, y: 0, translation_x: 0, translation_y: 0},
                uiGroup: {},
            },
            panel,
        },
    });
    const bar = {set_position(x, y) { this.position = [x, y]; }};
    const page = {
        _frameRect: () => ({x: 0, y: 0, width: 100, height: 100}),
        _layers: {set_position: () => assert.fail('the shrunk layers transform is owned by _placeFrame')},
        _wallpaper: {set_position() {}},
        _overview: null,
        _bar: bar,
        _windows: new Map(),
    };
    placeCopies.call(page);
    assert.equal(bar.visible, false);
    assert.deepEqual(bar.position, [0, 200]);
    panel.y = 50;
    placeCopies.call(page);
    assert.equal(bar.visible, true);
});

test('shader work is guarded outside the shape and shares edge calculations', () => {
    assert.ok(glass.includes('if (max(body, flare) <= 0.0)'));
    assert.ok(glass.includes('float nearest = lens > 0.0 || rim > 0.0 ? isleInner(p) : 0.0;'));
    assert.ok(glass.includes('bool bends = lens > 0.0 && nearest >= 0.0 && nearest < deepest;'));
    assert.ok(glass.includes('bool shines = rim > 0.0 && nearest >= 0.0 && nearest < rimWidth * 8.0;'));
    assert.ok(glass.includes('cogl_color_out *= max(body, flare);'));
});

test('panel ordering uses the BMS sibling below each island when present', () => {
    const controller = read('src/controller.js');
    const Main = {layoutManager: {uiGroup: null}};
    const keepAbove = runInNewContext(`({${method(controller, '_keepAbovePanel() {')}})._keepAbovePanel`, {Main});
    const target = {};
    const islandActor = {};
    const bar = {get_parent: () => group};
    const calls = [];
    const group = {
        get_children: () => [target, islandActor, bar],
        set_child_below_sibling: (...args) => calls.push(args),
    };
    const page = {
        _island: {lowestActor: target},
        _mirrors: [],
    };
    Main.layoutManager.uiGroup = group;
    Main.panel = bar;
    keepAbove.call(page);
    assert.deepEqual(calls, [[bar, target]]);
});
