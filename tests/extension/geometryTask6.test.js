// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');

function method(source, signature) {
    const start = source.indexOf(`    ${signature} {`);
    assert.ok(start >= 0, `${signature} is missing`);
    const end = source.indexOf('\n    }', start);
    assert.ok(end > start, `${signature} has no end`);
    return source.slice(start, end + '\n    }'.length);
}

test('starting the timer and music does not change the open header width', () => {
    const source = read('src/expanded.js');
    const api = runInNewContext(`({${method(source, '_headerWidth()')}, ${method(source, '_reserved(sign, never = false)')}})`, {
        px: value => value,
        HEADER_GAP: 16,
    });
    const sign = (width, spacing) => ({
        visible: false,
        get_preferred_width: () => [0, width],
        get_parent: () => ({layout_manager: {spacing}}),
    });
    const ring = sign(15, 4);
    const bars = sign(20, 6);
    let musicHidden = false;
    const view = {
        ...api,
        _headerRing: ring,
        _headerBars: bars,
        _header: {get_stage: () => ({}), get_theme_node: () => ({get_horizontal_padding: () => 0})},
        _tabs: [],
        _tabsBox: {get_preferred_width: () => [0, 100]},
        _clock: {get_preferred_width: () => [0, 50 + (ring.visible ? 19 : 0)]},
        _status: {get_preferred_width: () => [0, 60 + (bars.visible ? 26 : 0)]},
        _clockSlot: {},
        _statusSlot: {},
        _iconOnly: true,
        _tabsCompact: true,
        _displayRoom: {},
        _longestName: () => 0,
        _roomWidth: () => 10000,
        _syncTabs: () => {},
        pageNamed: () => ({hidden: musicHidden}),
    };
    musicHidden = true;
    let before = view._headerWidth();
    ring.visible = true;
    assert.equal(view._headerWidth(), before, 'the timer ring is reserved on the dominant clock side');
    ring.visible = false;
    musicHidden = false;
    ring.visible = true;
    before = view._headerWidth();
    bars.visible = true;
    assert.equal(view._headerWidth(), before, 'music bars are reserved independently on the status side');
    bars.visible = false;
    ring.visible = false;
    before = view._headerWidth();
    ring.visible = true;
    bars.visible = true;
    assert.equal(view._headerWidth(), before, 'starting both activities together also keeps the width');
    assert.equal(view._reserved(sign(15, 4)), 19);
    assert.equal(view._reserved(sign(15, 4), true), 0);
});

test('top bar and pill geometry is 32 px, or 34 px on Large, with a 28/30 px island', () => {
    const css = read('stylesheet.css');
    assert.ok(css.includes('#panel.notchfolk-notch-bar { height: 32px; }'));
    assert.ok(css.includes('#panel.notchfolk-notch-bar.notchfolk-pill-bar { height: 32px; }'));
    assert.ok(css.includes('#panel.notchfolk-notch-bar.notchfolk-large-bar { height: 34px; }'));
    assert.ok(!css.includes('#panel.notchfolk-notch-bar.notchfolk-pill-bar { height: 36px; }'));
    const controller = read('src/controller.js');
    assert.ok(controller.includes('const PILL_IN_BAR_GAP = 2;'));
    const shell = read('src/shell.js');
    assert.ok(shell.includes("const LARGE_BAR_CLASS = 'notchfolk-large-bar';"));
    assert.ok(shell.includes("settings.connect('changed::standalone-island', () => this._applyStyle())"));
    assert.ok(shell.includes("settings.connect('changed::open-size', () => this._applyStyle())"));
    assert.ok(shell.includes('[LARGE_BAR_CLASS]: styled && inBar && this._settings.get_string(\'open-size\') === \'large\''));
});

test('Quick Settings has a native anchor and a button for standalone mode or an imported Control Center', () => {
    const expanded = read('src/expanded.js');
    assert.ok(expanded.includes("'quick-settings-requested': {}"));
    assert.ok(expanded.includes('const bottom = this.menuAnchor = new St.Widget();'));
    assert.ok(expanded.includes('this.quickSettingsButton = iconButton('));
    assert.match(expanded, /this\.quickSettingsButton\.visible = this\._settings\.get_boolean\('standalone-island'\) \|\|\s*this\._settings\.get_boolean\('desktop-control-center'\)/);
    assert.ok(expanded.includes("() => this.emit('quick-settings-requested')"));
    assert.ok(expanded.includes("'changed::standalone-island'"));
});
