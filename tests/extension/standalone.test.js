// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import * as visibility from '../../gnome-extension/src/visibilityRules.js';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const load = context => runInNewContext(read('src/standalone.js').replace(/^import .*;\n/gm, '').replaceAll('export ', '') +
    '\n({hidePanel, EdgeReveal})', context);

test('hiding the panel releases struts and input, and restoration puts both back', () => {
    const panel = {opacity: 173};
    const chrome = {actor: panel, affectsStruts: true, affectsInputRegion: true};
    let queued = 0;
    const hidden = [];
    const layout = {panelBox: panel, _trackedActors: [chrome], _queueUpdateRegions: () => queued++};
    const {hidePanel} = load({
        Main: {layoutManager: layout},
        Shell: {util_set_hidden_from_pick: (actor, value) => hidden.push([actor, value])},
        Clutter: {ModifierType: {BUTTON1_MASK: 1, BUTTON2_MASK: 2, BUTTON3_MASK: 4}},
        GLib: {},
    });
    const restore = hidePanel();
    assert.equal(panel.opacity, 0);
    assert.equal(chrome.affectsStruts, false);
    assert.equal(chrome.affectsInputRegion, false);
    assert.equal(queued, 1);
    assert.deepEqual(hidden, [[panel, true]]);
    restore();
    assert.equal(panel.opacity, 173);
    assert.equal(chrome.affectsStruts, true);
    assert.equal(chrome.affectsInputRegion, true);
    assert.equal(queued, 2);
    assert.deepEqual(hidden, [[panel, true], [panel, false]]);
});

test('edge reveal uses the settled target width on the hidden display, not the animated value', () => {
    const pointer = [700, 8, 0];
    const island = {mapped: true, _width: {value: 20, target: 140}};
    const monitor = {x: 0, y: 0, width: 1280, index: 0};
    const controller = {
        _autoHidden: true, _mirrors: [], _monitor: monitor, _island: island,
        _fullscreenOn: () => false, _revealsOverFullscreen: () => false,
    };
    const {EdgeReveal} = load({
        Main: {modalCount: 0},
        Shell: {},
        Clutter: {ModifierType: {BUTTON1_MASK: 1, BUTTON2_MASK: 2, BUTTON3_MASK: 4}},
        GLib: {},
        global: {get_pointer: () => pointer},
        cursorTracker: () => ({}),
        displayScale: () => 2,
        atIslandEdge: visibility.atIslandEdge,
    });
    const reveal = Object.create(EdgeReveal.prototype);
    reveal._controller = controller;
    assert.equal(reveal._atEdge()?.island, island);

    const otherIsland = {mapped: true, _width: {value: 30, target: 200}};
    const otherMonitor = {x: -1920, y: 200, width: 1920, index: 1};
    const mirror = {autoHidden: true, monitor: otherMonitor, island: otherIsland};
    controller._autoHidden = false;
    controller._mirrors = [mirror];
    pointer.splice(0, 3, -870, 205, 0);
    const target = reveal._atEdge();
    assert.equal(target?.island, otherIsland);
    assert.equal(target?.mirror, mirror);
});

test('standalone is opt-in and has one reviewed Settings row', () => {
    const schema = read('schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
    assert.match(schema, /<key name="standalone-island" type="b">\s*<default>false<\/default>/);
    const prefs = read('prefs.js');
    assert.equal([...prefs.matchAll(/switchRow\(settings, 'standalone-island'/g)].length, 1);
});

test('the controller restores standalone surfaces and keeps Quick Settings open', () => {
    const controller = read('src/controller.js');
    assert.ok(controller.includes("import {EdgeReveal, hidePanel} from './standalone.js';"));
    assert.ok(controller.includes("import {QuickSettingsLink} from './quickSettings.js';"));
    assert.ok(controller.includes('this._syncStandalone();'));
    assert.ok(controller.includes('this._leaveStandalone();'));
    assert.ok(controller.includes('if (this._quickSettings?.held)'));
    assert.ok(controller.includes('this._quickSettings?.refresh();'));
    assert.ok(controller.includes('!(this._standalone && Main.overview.visible)'));
    assert.ok(controller.includes('get _insideBar()'));
    assert.ok(controller.includes('Main.layoutManager.panelBox.opacity > 0'));
    const mirror = read('src/mirror.js');
    assert.ok(mirror.includes("const inSearch = this._settings.get_boolean('standalone-island') && Main.overview.visible;"));
    const glass = read('src/glass.js');
    assert.ok(glass.includes('this._bar.visible = Main.panel.mapped && bar.opacity > 0 &&'));
    assert.ok(glass.includes('overlaps({x, y, width: Main.panel.width, height: Main.panel.height}, rect);'));
});
