// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../gnome-extension');
const controller = readFileSync(resolve(root, 'src/controller.js'), 'utf8');
const media = readFileSync(resolve(root, 'src/pages/media.js'), 'utf8');
const mapUrl = new URL('../../gnome-extension/src/previewMap.js', import.meta.url);

function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

async function api() {
    assert.ok(existsSync(mapUrl), 'previewMap.js is missing');
    const {previewTarget} = await import(mapUrl.href);
    return runInNewContext(`({${method(controller, '_previewSetting(key) {')},
        ${method(controller, '_endPreview() {')}})`, {previewTarget, PREVIEW_MS: 4500, PREVIEW_RESTORE_MS: 700});
}

async function harness() {
    const methods = await api();
    const calls = [], timers = new Map(), available = new Set(['shelf', 'music']);
    const music = {available: true, mode: 'player', showMode(mode) { this.mode = mode; calls.push(['mode', mode]); }};
    const page = {
        _destroying: false,
        _settings: {get_boolean: key => key === 'preview-settings' ? page.enabled : true},
        enabled: true,
        _expandWanted: false,
        _preview: null,
        _endPreview: methods._endPreview,
        _expanded: {pageNamed: name => name === 'music' ? music : {available: available.has(name)}},
        _island: {hovered: false},
        _pinned: false,
        _cancel(name) { calls.push(['cancel', name]); timers.delete(name); },
        _later(name, ms, callback) {
            this._cancel(name);
            calls.push(['later', name, ms]);
            timers.set(name, () => {
                timers.delete(name);
                callback();
            });
        },
        expand(name) { calls.push(['expand', name]); },
        collapse() { calls.push(['collapse']); },
    };
    return {methods, page, music, calls, timers, available};
}

test('rapid changes coalesce and closing restores the earlier music mode', async () => {
    const {methods, page, music, calls, timers} = await harness();
    methods._previewSetting.call(page, 'clipboard-layout');
    methods._previewSetting.call(page, 'lyrics-online');
    assert.deepEqual(calls.filter(([name]) => name === 'expand'), [['expand', 'shelf'], ['expand', 'music']]);
    assert.equal(music.mode, 'lyrics');
    assert.equal(page._preview.mode, 'player');
    assert.equal(timers.has('preview'), true);
    assert.ok(calls.some(([name, , ms]) => name === 'later' && ms === 4500));
    timers.get('preview')();
    assert.equal(calls.filter(([name]) => name === 'collapse').length, 1);
    assert.equal(page._preview, null);
    assert.equal(timers.has('preview'), false);
    assert.ok(calls.some(([name, , ms]) => name === 'later' && ms === 700));
    timers.get('preview-restore')();
    assert.equal(music.mode, 'player');
    assert.equal(timers.size, 0);
});

test('disabled, already-open, unknown, and unavailable targets do not start a preview', async () => {
    const {methods, page, calls, available} = await harness();
    page.enabled = false;
    methods._previewSetting.call(page, 'clipboard-layout');
    page.enabled = true;
    page._expandWanted = true;
    methods._previewSetting.call(page, 'clipboard-layout');
    page._expandWanted = false;
    methods._previewSetting.call(page, 'no-such-setting');
    methods._previewSetting.call(page, 'phone-page');
    assert.equal(available.has('phone'), false);
    assert.deepEqual(calls.filter(([name]) => ['expand', 'later'].includes(name)), []);
});

test('pointer or pin holds the island and cancels pending preview work', async () => {
    const {methods, page, calls, timers} = await harness();
    methods._previewSetting.call(page, 'lyrics-online');
    page._island.hovered = true;
    timers.get('preview')();
    assert.equal(calls.filter(([name]) => name === 'collapse').length, 0);
    assert.equal(page._preview, null);
    assert.equal(timers.has('preview-restore'), false);
    page._island.hovered = false;
    page._pinned = true;
    methods._previewSetting.call(page, 'lyrics-online');
    timers.get('preview')();
    assert.equal(calls.filter(([name]) => name === 'collapse').length, 0);
    assert.equal(page._preview, null);
    assert.equal(timers.size, 0);
    const hover = method(controller, '_onHoverChanged(moved = false) {');
    assert.match(hover, /this\._cancel\('preview'\)/);
    assert.match(hover, /this\._cancel\('preview-restore'\)/);
    assert.match(controller, /for \(const key of PREVIEWED_KEYS\)/);
    for (const source of [method(controller, 'destroy() {'), method(controller, '_destroyPartial() {')])
        assert.match(source, /for \(const name of \[\.\.\.this\._timeouts\.keys\(\)\]\)\s*this\._cancel\(name\)/);
});

test('Media exposes an explicit mode setter without changing toggle behavior', () => {
    const methods = runInNewContext(`({${method(media, '_toggleMode(mode) {')},
        ${method(media, 'showMode(mode) {')}})`);
    const page = {_mode: 'player', showMode: methods.showMode, _syncWatching() {}, _update() {}, emit() {}};
    methods.showMode.call(page, 'lyrics');
    assert.equal(page._mode, 'lyrics');
    methods._toggleMode.call(page, 'lyrics');
    assert.equal(page._mode, 'player');
    assert.match(media, /get mode\(\) \{\s*return this\._mode;\s*\}/);
});
