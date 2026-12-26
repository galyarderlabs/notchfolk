// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const compact = read('src/compact.js');

function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

test('the same lyrics publication keeps its held width and shown line', () => {
    const start = compact.indexOf('        const lyrics = this._daemon.state.lyrics;');
    assert.notEqual(start, -1);
    const ends = ['        this._karaokeActive =', '        this._karaokeWanted =']
        .map(marker => compact.indexOf(marker, start)).filter(end => end >= 0);
    const end = Math.min(...ends);
    assert.ok(Number.isFinite(end));
    const measure = runInNewContext(`({measure() {${compact.slice(start, end)}}})`).measure;
    const lyrics = {track: 'one', status: 'synced', lines: [{text: 'line'}]};
    const view = {_daemon: {state: {lyrics}}, _karaokeHeld: 120, _karaokeShown: 'line'};

    measure.call(view);
    assert.equal(view._karaokeHeld, 0);
    assert.equal(view._karaokeShown, undefined);
    view._karaokeHeld = 240;
    view._karaokeShown = 'line';
    measure.call(view);
    assert.equal(view._karaokeHeld, 240);
    assert.equal(view._karaokeShown, 'line');

    view._daemon.state.lyrics = {...lyrics};
    measure.call(view);
    assert.equal(view._karaokeHeld, 0);
    assert.equal(view._karaokeShown, undefined);
});

test('an empty current line leaves karaoke and a nonempty line reactivates it', () => {
    let index = 0;
    const Playback = {
        lineIndexAt: () => index,
        positionMs: () => 0,
        msUntilLine: () => null,
    };
    const GLib = {
        PRIORITY_DEFAULT: 0,
        SOURCE_REMOVE: false,
        timeout_add: () => 1,
        source_remove: () => {},
    };
    const tick = runInNewContext(`({${method(compact, '_tickKaraoke() {')}})._tickKaraoke`, {
        Playback,
        GLib,
        KARAOKE_IDLE_MS: 1000,
    });
    const active = [];
    const view = {
        _daemon: {state: {nowPlaying: {}}},
        _karaokeWanted: true,
        _karaokeActive: true,
        _karaokeLines: [{text: ''}, {text: 'hello'}],
        _karaokeShown: 'old',
        _karaokeDimmed: false,
        _karaokeText: {text: 'old', opacity: 0, style_class: '', remove_all_transitions() {}},
        _karaokeTick: 0,
        mapped: false,
        _cancelKaraokeTick() { this._karaokeTick = 0; },
        _setKaraokeActive(value) {
            active.push(value);
            this._karaokeActive = value;
        },
        _queueWidthChanged() {},
    };

    tick.call(view);
    assert.deepEqual(active, [false]);
    assert.equal(view._karaokeText.text, '');
    index = 1;
    tick.call(view);
    assert.deepEqual(active, [false, true]);
    assert.equal(view._karaokeText.text, 'hello');
});

test('leaving karaoke restores the normal clock, assistant, and song-title layout', () => {
    const setActive = runInNewContext(`({${method(compact, '_setKaraokeActive(active) {')}})._setKaraokeActive`, {
        Playback: {isPlaying: () => true, showsClosed: () => true},
    });
    const calls = [];
    const nowPlaying = {};
    const view = {
        _karaokeActive: true,
        _isServiceDown: false,
        _daemon: {state: {nowPlaying}},
        _settings: {get_strv: () => [], get_boolean: key => key === 'compact-song-title'},
        _karaokeButton: {visible: true},
        _assistantButton: {visible: false},
        _clockBox: {visible: false},
        _privacy: {recording: false},
        _showsSong: false,
        _syncDateVisibility: recording => calls.push(['date', recording]),
        _syncSongTexts: value => calls.push(['song', value]),
        queue_relayout: () => calls.push(['relayout']),
        mapped: false,
    };

    setActive.call(view, false);
    assert.equal(view._karaokeButton.visible, false);
    assert.equal(view._assistantButton.visible, true);
    assert.equal(view._clockBox.visible, true);
    assert.equal(view._showsSong, true);
    assert.deepEqual(calls, [['date', false], ['song', nowPlaying], ['relayout']]);

    setActive.call(view, true);
    assert.equal(view._karaokeButton.visible, true);
    assert.equal(view._assistantButton.visible, false);
    assert.equal(view._clockBox.visible, false);
    assert.equal(view._showsSong, false);
});
