// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// Regression guards for the presentation polish ported from final upstream 920330e: the notch alert radius
// (PEEK_NOTCH_RADIUS, upstream 829f294), the mirror alert rule (upstream d0dfbd9), the minute-aligned timer
// ring refresh (upstream 3f459e2), and the Large clipboard card (upstream 99959b5). Those modules register
// GObject classes at module scope and import gi://, so node cannot import them; as layoutFixGuards.test.js
// does, the source is read as text and the fixed shape of each guard is asserted. A guard removed or
// reverted fails here.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = name => readFileSync(resolve(root, 'gnome-extension', name), 'utf8');

/** A class method's source, from its signature to its closing brace at class-body indent (4 spaces). */
function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end);
}

test('a notch-hung alert keeps crisp corners: PEEK_NOTCH_RADIUS 18, a floating pill alert PEEK_RADIUS', () => {
    const controller = read('src/controller.js');
    assert.match(controller, /const PEEK_NOTCH_RADIUS = 18;/, 'the notch radius constant is declared');
    const shape = method(controller, '_peekShape(peek, onBar) {');
    assert.match(shape, /\(gap === null \? PEEK_NOTCH_RADIUS : PEEK_RADIUS\) \* scale/,
        'the notch alert-radius ternary is in _peekShape');
});

test('a copy shows the alert only where a full-screen app does not take its display', () => {
    const controller = read('src/controller.js');
    const shows = method(controller, '_mirrorShowsAlert(mirror) {');
    assert.match(shows, /this\._presentation === 'peek'/, 'only while the island shows an alert');
    assert.match(shows, /alerts-over-fullscreen/, 'Settings may show alerts over full-screen apps');
    assert.match(shows, /this\._fullscreenOn\(mirror\.monitor\)/,
        'the copy’s own display is checked through the final fullscreen predicate, including a bar over it');
    assert.match(method(controller, '_renderMirror(mirror) {'), /const alert = this\._mirrorShowsAlert\(mirror\);/,
        'the copy is rendered by the rule');
    assert.match(method(controller, '_autoHideState(mirror = null) {'),
        /presentation: !mirror \? this\._presentation : this\._mirrorShowsAlert\(mirror\) \? 'peek' : 'compact',/,
        'auto-hide reads the same rule for a copy');
});

test('a fullscreen change re-renders the copies, so a mid-alert display taken or let go follows', () => {
    const controller = read('src/controller.js');
    const handler = controller.match(/in-fullscreen-changed', \(\) => \{([\s\S]*?)\}\);/);
    assert.ok(handler, 'the fullscreen-changed handler exists');
    assert.match(handler[1], /this\._syncMonitor\(\);/);
    assert.match(handler[1], /this\._syncFullscreen\(\);/);
    assert.match(handler[1], /this\._renderMirrors\(\);/, 'the copies are re-rendered on the change');
});

test('the timer ring refreshes on the minute’s turn too, not only every few seconds', () => {
    const ring = method(read('src/compact.js'), '_refreshRing() {');
    assert.match(ring, /Math\.min\(RING_REFRESH_S \* 1000, remaining % 60000 \+ 50\)/,
        'the ring refresh keeps upstream’s minute-aligned schedule');
});

test('the song title is measured as St draws it, in the same stage px as the px() clamp', () => {
    // Upstream d0dfbd9 divides a raw Pango layout's pixel width by the resource scale before clamping to
    // SONG_MAX. NotchFolk's _songText measures through St's own get_preferred_width, already in stage px like
    // px(SONG_TITLE_MAX), so the comparison holds at every display scale; pinned so a switch to a raw layout
    // measurement has to reintroduce the scale division deliberately.
    const song = method(read('src/compact.js'), '_songText(label, text) {');
    assert.match(song, /label\.get_preferred_width\(-1\)\[1\] > px\(SONG_TITLE_MAX\)/);
    assert.match(song, /label\.width = px\(SONG_TITLE_MAX\);/);
    assert.doesNotMatch(song, /get_layout\(\)/, 'no raw Pango layout measurement without its scale division');
});

test('the chat header buttons sit 8 px apart', () => {
    assert.match(read('stylesheet.css'), /\.notchfolk-chat-header \{ spacing: 8px; \}/);
});

test('Large draws taller, wider clipboard cards', () => {
    assert.match(read('stylesheet.css'),
        /\.notchfolk-shelf-large \.notchfolk-clip \{ width: 166px; height: 162px; \}/);
});

test('clipboard cards are drawn for the size the page is at', () => {
    const clips = read('src/pages/clips.js');
    assert.ok(clips.includes('CARD_PICTURE') && clips.includes('LARGE_PICTURE') && clips.includes('thumbSize'),
        'clips.js keeps both pictures and their sizing rule');
    assert.ok(clips.includes('set large(large) {'), 'clips.js has the large setter');
    assert.ok(clips.includes("this._large ? 'large' : 'standard'"),
        'the card key includes the size, so a toggle redraws every card');
    assert.ok(clips.includes('item.large_thumb'), 'Large keeps its own thumbnail path');
    assert.ok(clips.includes('thumbSize(thumbWidth, thumbHeight, density, this._large ? LARGE_PICTURE : CARD_PICTURE)'),
        'the horizontal thumbnail is sized for the card’s own picture');
    const shelf = method(read('src/pages/shelf.js'), 'onPageHeight(_height) {');
    assert.match(shelf, /const large = this\.has_style_class_name\('notchfolk-large'\);/,
        'custom clipboard height does not impersonate the Large setting');
    assert.match(shelf, /this\._clips\.large = large;/, 'the actual Large class tells the cards its size');
    assert.match(shelf, /notchfolk-shelf-large/, 'the page carries the stylesheet’s Large class');
});
