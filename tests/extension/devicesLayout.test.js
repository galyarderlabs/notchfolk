// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const source = read('src/pages/devices.js');
function method(signature, from = 0) {
    const start = source.indexOf(signature, from);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

test('devices layout is additive, list by default, sensitive to the page switch, and wired to the page', () => {
    const schema = read('schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
    const key = schema.match(/<key name="devices-layout" type="s">([\s\S]*?)<\/key>/);
    assert.ok(key, 'devices-layout exists');
    assert.match(key[1], /<choice value="list"\/>/);
    assert.match(key[1], /<choice value="tiles"\/>/);
    assert.match(key[1], /<default>'list'<\/default>/);
    const prefs = read('prefs.js');
    assert.ok(prefs.includes("choiceRow(settings, 'devices-layout'"));
    assert.ok(prefs.includes("settings.bind('devices-page', devicesLayout, 'sensitive'"));
    assert.ok(read('src/controller.js').includes("'DevicesPage', [this._daemon, this._settings, size]"));
    const css = read('stylesheet.css');
    for (const selector of ['.notchfolk-devices-bar', '.notchfolk-device-tile-card', '.notchfolk-device-level',
        '.notchfolk-devices-scroll-tiles', '.notchfolk-devices-bluetooth'])
        assert.ok(css.includes(selector), `missing ${selector}`);
});

test('five tiles share the width and the sixth keeps its width for horizontal scrolling', () => {
    const start = source.indexOf('class DeviceRow');
    assert.ok(start >= 0, 'DeviceRow exists');
    const context = {TILES_SHOWN: Number(source.match(/const TILES_SHOWN = (\d+);/)[1]), GAP: 8, px: value => value};
    const api = runInNewContext(`({${method('_cell(count) {', start)}, ${method('vfunc_get_preferred_width(container, _forHeight) {', start)}})`, context);
    const row = {_width: 500, _cell: api._cell};
    assert.equal(api._cell.call(row, 1), 500);
    assert.equal(api._cell.call(row, 5), 93);
    assert.equal(api._cell.call(row, 6), 93);
    const width = api.vfunc_get_preferred_width.call(row, {get_n_children: () => 6});
    assert.deepEqual([...width], [598, 598]);
});

test('tile rings show no info, red at 20, green above it, and keep the USB icon fallback', () => {
    const start = source.indexOf('class DeviceTile');
    assert.ok(start >= 0, 'DeviceTile exists');
    const context = {
        LOW_BATTERY: 20,
        Palette: {WHITE: 'white', RED: 'red', GREEN: 'green'},
        Theme: {semantic: value => value},
        shownPercent: value => value === null || value === undefined ? null : Math.round(value),
        deviceIcon: value => `bt:${value}`,
        icon: value => value,
        USB_ICONS: {drive: 'usb:drive'},
    };
    const api = runInNewContext(`({${method('_paint() {', start)}, ${method('update(device) {', start)}})`, context);
    const classes = new Set();
    const tile = {
        _percent: undefined, _ring: {}, _icon: {}, _name: {}, _level: {},
        add_style_class_name: name => classes.add(name), remove_style_class_name: name => classes.delete(name),
        _paint: api._paint,
    };
    api._paint.call(tile);
    assert.equal(tile._ring.color, 'white');
    assert.equal(tile._ring.progress, 0);
    tile._percent = 20;
    api._paint.call(tile);
    assert.equal(tile._ring.color, 'red');
    assert.equal(tile._ring.progress, 0.2);
    assert.equal(classes.has('low'), true);
    tile._percent = 21;
    api._paint.call(tile);
    assert.equal(tile._ring.color, 'green');
    assert.equal(classes.has('low'), false);
    tile._percent = 100;
    api._paint.call(tile);
    assert.equal(tile._ring.progress, 1);
    api.update.call(tile, {kind: 'drive', name: 'USB disk'});
    assert.equal(tile._icon.gicon, 'usb:drive');
    assert.equal(tile._name.text, 'USB disk');
    assert.equal(tile._level.text, 'No info');
    assert.equal(tile._ring.progress, 0);
});

test('changing layout rebuilds the grid and switches vertical list to horizontal tiles', () => {
    const start = source.indexOf('class DevicesPage');
    assert.ok(start >= 0);
    class DeviceGrid { constructor(height) { this.height = height; } }
    class DeviceRow {}
    class Viewport {
        constructor(params) { Object.assign(this, params); }
        destroy() { destroyed++; }
    }
    const context = {
        DeviceGrid, DeviceRow, TITLE_HEIGHT: 32, PAGE_TOP: 6,
        St: {Viewport, PolicyType: {NEVER: 0, EXTERNAL: 1}},
    };
    const api = runInNewContext(`({${method('_buildGrid() {', start)}, ${method('_fitTiles() {', start)}, ${method('get extraHeight() {', start)}})`, context);
    const classes = new Set();
    let destroyed = 0;
    let child = null;
    const page = {
        _settings: {get_string: () => 'list'},
        _cards: new Map([['old', {}]]), _grid: {destroy: () => destroyed++}, _dense: true,
        _scroll: {
            allocation: {get_width: () => 500}, hscrollbar_policy: null, vscrollbar_policy: null,
            add_style_class_name: name => classes.add(name), remove_style_class_name: name => classes.delete(name),
            set_child: value => { child = value; },
        },
        pageHeight: 150, daemon: {state: {system: null}},
        _fitTiles: api._fitTiles,
    };
    api._buildGrid.call(page);
    assert.equal(page._sideBySide, false);
    assert.equal(page._layout.height, 112);
    assert.equal(page._scroll.hscrollbar_policy, 0);
    assert.equal(page._scroll.vscrollbar_policy, 1);
    assert.equal(page._cards.size, 0);
    assert.equal(destroyed, 1);
    assert.equal(child, page._grid);
    assert.equal(Object.getOwnPropertyDescriptor(api, 'extraHeight').get.call(page), 32);
    page._settings.get_string = () => 'tiles';
    api._buildGrid.call(page);
    assert.equal(page._sideBySide, true);
    assert.equal(page._layout.width, 500);
    assert.equal(page._scroll.hscrollbar_policy, 1);
    assert.equal(page._scroll.vscrollbar_policy, 0);
    assert.equal(classes.has('notchfolk-devices-scroll-tiles'), true);
    assert.equal(destroyed, 2);
});

test('the Devices title opens Bluetooth Settings and closes the island', () => {
    assert.ok(source.includes("lookup_app('gnome-bluetooth-panel.desktop')?.activate()"));
    assert.ok(source.includes("accessibleName: 'Bluetooth settings'"));
    assert.ok(source.includes("this.emit('request-close')"));
});
