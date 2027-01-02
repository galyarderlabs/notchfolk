// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const source = readFileSync(new URL('../../gnome-extension/desktop/control-center/controlCenterPanel.js',
    import.meta.url), 'utf8');

test('Control Center restores interactive sizes and keeps older default-sized tiles readable', () => {
    const constants = source.match(/^const (?:CUSTOM_LAYOUT_SIZE_VERSION|BUILTIN_GRID_BASE_ROWS|CUSTOM_COLUMNS|DEFAULT_SPAN_W|DEFAULT_SPAN_H|MAX_CUSTOM_SPAN_H|CUSTOM_LAYOUT_KEY) = .+;$/gm);
    const methods = ['_loadLayout', '_saveLayout'].map(name => {
        const start = source.indexOf(`    ${name}() {`);
        return source.slice(start, source.indexOf('\n    }', start) + 6);
    });
    const layoutMethods = runInNewContext(`${constants.join('\n')}
        Math.clamp = (value, min, max) => Math.min(max, Math.max(min, value));
        ({${methods.join(',')}})`);
    let entries = [JSON.stringify({t: 'Older tile', x: 2, y: 6, w: 3, h: 2, v: 4})];
    const settings = {get_strv: () => entries, set_strv: (_key, value) => entries = value};
    const before = {_settings: settings, _desired: new Set(['Older tile'])};
    const layout = layoutMethods._loadLayout.call(before);
    assert.equal(layout.get('Older tile').w, 2);
    assert.equal(layout.get('Older tile').h, 1);
    layout.set('Older tile', {x: 3, y: 6, w: 1, h: 2});
    layoutMethods._saveLayout.call({...before, _layout: layout});
    const saved = layoutMethods._loadLayout.call(before).get('Older tile');
    assert.equal(saved.x, 3);
    assert.equal(saved.y, 6);
    assert.equal(saved.w, 1);
    assert.equal(saved.h, 2);
});

test('Control Center packs built-in and adopted tiles together after moving or hiding a tile', () => {
    const overlap = source.match(/^function rectsOverlap\(a, b\) \{[^}]+\}/m)[0];
    const methods = ['_builtInOverlayKey', '_customOverlayKey', '_orderedControlKeys',
        '_relayoutGrid', '_firstFreeSlot', '_moveControl', '_endDrag', '_saveLayout'].map(name => {
        const start = source.indexOf(`    ${name}(`);
        return source.slice(start, source.indexOf('\n    }', start) + 6);
    });
    const layoutMethods = runInNewContext(`const CUSTOM_COLUMNS = 4;
        const CONTROL_ORDER_KEY = 'control-order';
        const CUSTOM_LAYOUT_KEY = 'custom-layout';
        const CUSTOM_LAYOUT_SIZE_VERSION = 5;
        const DEFAULT_SPAN_W = 2;
        const DEFAULT_SPAN_H = 1;
        ${overlap}
        ({${methods.join(',')}})`);
    const module = (id, size) => ({id, size, widget: {}, frame: {show() {}, hide() {}}});
    let savedOrder;
    let savedLayout;
    const panel = {
        ...layoutMethods,
        _builtInModules: [module('wifi', 'medium'), module('media', 'large'), module('bluetooth', 'medium')],
        _hiddenBuiltIns: new Set(),
        _adopted: new Map([['Night Light', {item: {visible: true}}]]),
        _desired: new Set(['Night Light']),
        _layout: new Map([['Night Light', {x: 0, y: 6, w: 2, h: 1}]]),
        _controlRects: new Map(),
        _controlOrder: [],
        _overlays: new Map(),
        _customGrid: {},
        _placeChild() {},
        _settings: {
            settings_schema: {has_key: () => true},
            set_strv: (key, value) => {
                if (key === 'control-order')
                    savedOrder = value;
                else
                    savedLayout = value;
            },
        },
    };
    panel._relayoutGrid();
    assert.equal(panel._controlRects.get('custom:Night Light').y, 2);
    panel._moveControl('custom:Night Light', 'builtin:wifi');
    assert.equal(panel._controlRects.get('custom:Night Light').y, 0);
    assert.equal(savedOrder[0], 'custom:Night Light');

    panel._hiddenBuiltIns.add('media');
    panel._relayoutGrid();
    assert.equal(panel._controlRects.has('builtin:media'), false);
    assert.equal(panel._controlRects.get('builtin:wifi').x, 2);
    assert.equal(panel._controlRects.get('builtin:bluetooth').y, 1);

    const previousOrder = [...savedOrder];
    panel._drag = {key: 'custom:Night Light', mode: 'move', target: 'builtin:media'};
    panel._endDrag(true);
    assert.deepEqual([...savedOrder], previousOrder);

    panel._drag = {key: 'custom:Night Light', mode: 'resize', size: {w: 3, h: 2}};
    panel._endDrag(true);
    const saved = JSON.parse(savedLayout[0]);
    assert.equal(saved.w, 3);
    assert.equal(saved.h, 2);
    assert.equal(panel._layout.get('Night Light').w, 3);

    panel._layout.delete('Night Light');
    panel._relayoutGrid();
    assert.equal(panel._controlRects.get('custom:Night Light').w, 2);
});
