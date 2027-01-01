// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}
const scale = {value: 1};
const compact = read('src/compact.js');
const api = runInNewContext(`({${method(compact, 'get preferredWidth() {')}, ${method(compact, 'get splitOverhang() {')}})`, {
    px: value => value * scale.value,
    SPLIT_PILL_GAP: 4,
    Clutter: {ActorAlign: {START: 'start', FILL: 'fill', CENTER: 'center'}},
});
const preferredWidth = Object.getOwnPropertyDescriptor(api, 'preferredWidth');
const item = (width, visible = true) => ({visible, get_preferred_width: () => [0, width * scale.value]});

function view({date = false, inBar = false, splitWidth = 0, showsSong = false, karaoke = false, combined = false} = {}) {
    const classes = new Set();
    return {
        _sizes: {center: inBar ? 30 : 34},
        _inBar: inBar,
        _clockAway: false,
        _showsSong: showsSong,
        _karaokeActive: karaoke,
        _karaokeButton: item(karaoke ? 100 : 0, karaoke),
        _screenWidth: 0,
        _musicArt: item(24, combined),
        _leftStatuses: item(70, combined),
        _clockBox: item(inBar ? 40 : 42),
        _restDate: item(inBar ? 60 : 64, date),
        _rightStatuses: item(50, combined),
        _privacyDots: item(0, false),
        _vitalLabel: item(0, false),
        _musicStatus: item(16, combined),
        _splitMicOff: item(0, false),
        _left: {},
        _right: {},
        _rowPad: {},
        _rowEndPad: {},
        _row: {
            classes,
            add_style_class_name: name => classes.add(name),
            remove_style_class_name: name => classes.delete(name),
        },
        splitWidth,
    };
}

function widthOf(view, at = 1) {
    scale.value = at;
    Object.defineProperty(view, 'preferredWidth', preferredWidth);
    Object.defineProperty(view, 'splitOverhang', Object.getOwnPropertyDescriptor(api, 'splitOverhang'));
    return view.preferredWidth;
}

test('clock-only tightens only the four outer gaps and keeps the resting assistant', () => {
    const plain = view();
    assert.equal(widthOf(plain), 134);
    assert.equal(plain._row.classes.has('notchfolk-compact-clock-only'), true);
    assert.equal(plain._rowPad.width, 21);
    assert.equal(plain._rowEndPad.width, 21);
    assert.equal(plain._sizes.center, 34);

    const dated = view({date: true});
    assert.equal(widthOf(dated), 178);
    assert.equal(dated._row.classes.has('notchfolk-compact-clock-only'), true);

    const inBar = view({inBar: true});
    assert.equal(widthOf(inBar), 126);
    const inBarDated = view({date: true, inBar: true});
    assert.equal(widthOf(inBarDated), 166);
});

test('the tighter clock-only rule follows display scale', () => {
    assert.equal(widthOf(view(), 1.5), 201);
    assert.equal(widthOf(view({date: true}), 1.5), 267);
    assert.equal(widthOf(view(), 2), 268);
    assert.equal(widthOf(view({date: true}), 2), 356);
});

test('hidden clock and date retain balanced space around the idle assistant', () => {
    const idle = view({inBar: true});
    idle._clockAway = true;
    assert.equal(widthOf(idle), 198);
    assert.equal(idle._rowPad.width, 20);
    assert.equal(idle._rowEndPad.width, 60);
    idle._restDate.visible = true;
    assert.equal(idle.preferredWidth, 198);
    assert.equal(idle._rowEndPad.width, 0);
    assert.equal(idle._row.x_align, 'fill');
});

test('split, song-title, and karaoke layouts keep the normal outer gap', () => {
    const split = view({splitWidth: 32});
    assert.equal(widthOf(split), 210);
    assert.equal(split._row.classes.has('notchfolk-compact-clock-only'), false);

    const song = view({showsSong: true});
    assert.equal(widthOf(song), 166);
    assert.equal(song._row.classes.has('notchfolk-compact-clock-only'), false);

    const karaoke = view({karaoke: true});
    assert.equal(widthOf(karaoke), 232);
    assert.equal(karaoke._row.classes.has('notchfolk-compact-clock-only'), false);
});

test('the karaoke body grows and shrinks with each line while reserving a separate capsule strip', () => {
    assert.match(compact, /this\._splitCapsules = new St\.Widget\(\{[^}]*x_expand: true, x_align: Clutter\.ActorAlign\.END/);
    assert.match(compact, /this\.add_child\(this\._splitCapsules\)/);
    const split = view({karaoke: true, splitWidth: 68});
    split._clockBox.visible = false;
    split._musicArt.visible = true;
    split._musicStatus.visible = true;
    assert.equal(widthOf(split), 276);
    assert.equal(split._row.width, 196);
    assert.equal(split._row.x_align, 'start');
    assert.equal(split._rowPad.width, 0);
    assert.equal(split._rowEndPad.width, 0);
    assert.equal(split._left.margin_right, 0);
    assert.equal(split._right.margin_left, 8);

    split._karaokeButton = item(70);
    assert.equal(split.preferredWidth, 246);
    split._karaokeButton = item(18);
    assert.equal(split.preferredWidth, 194);
    assert.equal(split._row.width, 114);

    split.splitWidth = 0;
    assert.equal(split.preferredWidth, 114);
    assert.equal(split._row.margin_right, 0);
    split._karaokeActive = false;
    void split.preferredWidth;
    assert.equal(split._row.width, -1);
    assert.equal(split._row.x_align, 'fill');
    assert.equal(split._right.margin_left, 0);
    assert.equal(split._rowEndPad.width, 4);
});

test('a long karaoke line budgets the capsule strip within the screen width', () => {
    const split = view({karaoke: true, splitWidth: 68});
    split._screenWidth = 500;
    split._karaokeButton = item(600);
    const width = widthOf(split);
    assert.equal(width, 380);
    assert.equal(split._row.width, 300);
    assert.equal((split._screenWidth + width + split.splitOverhang) / 2, split._screenWidth - 24);
    split._karaokeButton = item(30);
    assert.equal(split.preferredWidth, 242);
});

test('call duration, cover, bars, and a third timer sign all contribute their exact width', () => {
    const combined = view({date: true, combined: true});
    assert.equal(widthOf(combined), 402);
    assert.equal(combined._row.classes.has('notchfolk-compact-clock-only'), false);
    assert.equal(combined._rowPad.width, 3);
    assert.equal(combined._rowEndPad.width, 3);
    assert.equal(widthOf(combined, 1.5), 603);
    assert.equal(widthOf(combined, 2), 804);
});
