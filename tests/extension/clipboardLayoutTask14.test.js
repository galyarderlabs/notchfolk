// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import {pasteForInput} from '../../gnome-extension/src/clipRules.js';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const clips = read('src/pages/clips.js');
const shelf = read('src/pages/shelf.js');

function method(source, signature, from = 0) {
    const start = source.indexOf(signature, from);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

function gridApi() {
    const start = clips.indexOf('class ClipsGrid');
    assert.ok(start >= 0, 'ClipsGrid exists');
    const context = {
        GAP: 8,
        px: value => value,
        Clutter: {ActorBox: {new: (x1, y1, x2, y2) => ({
            x1, y1, x2, y2,
            get_width() { return this.x2 - this.x1; },
        })}},
    };
    return runInNewContext(`({${method(clips, '_visible(container) {', start)},
        ${method(clips, '_cardHeight(cards, cellWidth) {', start)},
        ${method(clips, 'vfunc_get_preferred_width(container, forHeight) {', start)},
        ${method(clips, 'vfunc_get_preferred_height(container, forWidth) {', start)},
        ${method(clips, 'vfunc_allocate(container, box) {', start)}})`, context);
}

function cards(count, width = 136, height = 103) {
    return Array.from({length: count}, () => ({
        visible: true,
        get_preferred_width: () => [width, width],
        get_preferred_height: () => [height, height],
        allocate(box) { this.box = box; },
    }));
}

function grid(api, vertical, columns, shown) {
    return {
        _vertical: vertical,
        _columns: columns,
        _visible: api._visible,
        _cardHeight: api._cardHeight,
        container: {get_children: () => shown},
    };
}

test('ClipsGrid preserves horizontal measurements and allocates a vertical grid', () => {
    const api = gridApi();
    const horizontalCards = cards(3);
    const horizontal = grid(api, false, 1, horizontalCards);
    assert.deepEqual([...api.vfunc_get_preferred_width.call(horizontal, horizontal.container, -1)], [0, 424]);
    assert.deepEqual([...api.vfunc_get_preferred_height.call(horizontal, horizontal.container, -1)], [103, 103]);
    api.vfunc_allocate.call(horizontal, horizontal.container, {x1: 0, y1: 0, get_width: () => 424});
    assert.deepEqual(horizontalCards.map(card => [card.box.x1, card.box.x2, card.box.y2]), [
        [0, 136, 103], [144, 280, 103], [288, 424, 103],
    ]);

    const verticalCards = cards(5, 296, 68);
    const vertical = grid(api, true, 2, verticalCards);
    assert.deepEqual([...api.vfunc_get_preferred_width.call(vertical, vertical.container, -1)], [0, 0]);
    assert.deepEqual([...api.vfunc_get_preferred_height.call(vertical, vertical.container, 600)], [220, 220]);
    api.vfunc_allocate.call(vertical, vertical.container, {x1: 0, y1: 0, x2: 600, y2: 220, get_width: () => 600});
    assert.deepEqual(verticalCards.map(card => [card.box.x1, card.box.y1, card.box.x2, card.box.y2]), [
        [0, 0, 296, 68], [304, 0, 600, 68],
        [0, 76, 296, 144], [304, 76, 600, 144],
        [0, 152, 296, 220],
    ]);
});

test('vertical cards keep app metadata, Large thumbnails, privacy, and proportional image previews', () => {
    assert.match(clips, /set vertical\(vertical\)/);
    assert.match(clips, /set columns\(columns\)/);
    assert.match(clips, /this\._scroll\.vadjustment/);
    assert.match(clips, /stepSelection\(this\._selected, this\._shown\.length, delta/);
    assert.match(clips, /item\.kind !== 'image' \|\| this\._vertical/);
    assert.match(clips, /item\.large_thumb/);
    assert.match(clips, /this\._vertical \? 300 : 160/);
    assert.match(clips, /notchfolk-clip-thumb-box/);
    const body = method(clips, '_body(item) {');
    assert.match(body, /case 'files':[\s\S]*if \(this\._vertical\)[\s\S]*notchfolk-clip-files-row/);
    assert.match(body, /case 'link':[\s\S]*hostOf\(link\)/);
    assert.match(body, /code \? 'notchfolk-clip-text notchfolk-clip-code'/);
    assert.match(shelf, /hideWhileSharing: this\._settings\.get_boolean\(HIDE_WHILE_SHARING\)/);
    const css = read('stylesheet.css');
    assert.match(css, /\.notchfolk-clip-horizontal \{[^}]*width: 136px;[^}]*height: 103px;/);
    assert.match(css, /\.notchfolk-clip-vertical \{[^}]*height: 68px;/);
    assert.match(css, /\.notchfolk-clip-thumb-box \{[^}]*width: 76px;[^}]*height: 54px;[^}]*background-size: contain;/);
    assert.match(css, /\.notchfolk-shelf-large \.notchfolk-clip \{ width: 166px; height: 162px; \}/);
    assert.match(css, /\.notchfolk-shelf-large \.notchfolk-clip\.notchfolk-clip-vertical \{ width: auto; height: 68px; \}/);
    assert.match(css, /notchfolk-translucent \.notchfolk-clip-thumb-box/);
    assert.match(css, /notchfolk-glass-dark \.notchfolk-clip-thumb-box/);
});

test('custom clipboard height does not activate Large without the actual Large class', () => {
    const api = runInNewContext(`({${method(shelf, 'onPageHeight(_height) {')}})`, {PAGE_HEIGHT: 150});
    const classes = new Set();
    const page = {
        _clips: {},
        _refresh() {},
        has_style_class_name: () => false,
        add_style_class_name: name => classes.add(name),
        remove_style_class_name: name => classes.delete(name),
    };
    api.onPageHeight.call(page, 360);
    assert.equal(page._clips.large, false);
    assert.equal(classes.has('notchfolk-shelf-large'), false);
    page.has_style_class_name = () => true;
    api.onPageHeight.call(page, 210);
    assert.equal(page._clips.large, true);
    assert.equal(classes.has('notchfolk-shelf-large'), true);
});

test('Shelf wires dimensions, arrows, and independent keyboard and mouse paste', async () => {
    assert.match(shelf, /clipboardHeight\(\{/);
    assert.match(shelf, /get_user_value\('clipboard-height'\)/);
    assert.match(shelf, /px\(this\._settings\.get_int\('clipboard-width'\)\)/);
    assert.match(shelf, /moveSelection\(\{dx: -1\}\)/);
    assert.match(shelf, /moveSelection\(\{dx: 1\}\)/);
    assert.match(shelf, /moveSelection\(\{dy: -1\}\)/);
    assert.match(shelf, /moveSelection\(\{dy: 1\}\)/);
    assert.match(read('src/pages/page.js'), /this\.height = this\.pageHeight \* scale/);
    const expanded = read('src/expanded.js');
    const widthChanged = expanded.slice(
        expanded.indexOf("page.connect('width-changed'"),
        expanded.indexOf("page.connect('tint-changed'"),
    );
    assert.match(widthChanged, /this\._syncWidth\(\);\s*this\.syncHeight\(\);/);

    const api = runInNewContext(`({${method(shelf, 'async _onActivated(item, byKeyboard) {')}})`, {pasteForInput});
    const values = {'clipboard-paste-keyboard': false, 'clipboard-paste-mouse': true};
    const calls = [];
    const page = {
        _settings: {get_boolean: key => values[key]},
        _history: {
            copy: async (_item, options) => { calls.push(['copy', options.touch]); return true; },
            paste: () => calls.push(['paste']),
        },
        _destroyed: false,
        _clips: {flash: (_item, _icon, text) => calls.push(['flash', text])},
        _copied: [],
        emit: signal => calls.push([signal]),
    };
    await api._onActivated.call(page, {id: 1}, true);
    assert.deepEqual(calls, [['copy', false], ['flash', 'Copied']]);
    assert.deepEqual([...page._copied], [1]);
    calls.length = 0;
    await api._onActivated.call(page, {id: 2}, false);
    assert.deepEqual(calls, [['copy', true], ['request-close'], ['paste']]);
});

test('vertical selection never changes either auto-paste option', () => {
    const activated = method(shelf, 'async _onActivated(item, byKeyboard) {');
    assert.doesNotMatch(activated, /clipboard-layout|clipboard-columns/);
    assert.match(activated, /clipboard-paste-keyboard/);
    assert.match(activated, /clipboard-paste-mouse/);
});
