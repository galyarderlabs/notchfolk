// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../gnome-extension');
const mapUrl = new URL('../../gnome-extension/src/previewMap.js', import.meta.url);
const schema = readFileSync(resolve(root, 'schemas/org.gnome.shell.extensions.notchfolk.gschema.xml'), 'utf8');
const keys = [...schema.matchAll(/<key name="([^"]+)"/g)].map(match => match[1]);

async function load() {
    assert.ok(existsSync(mapUrl), 'previewMap.js is missing');
    return import(mapUrl.href);
}

function sources(directory) {
    return readdirSync(directory, {withFileTypes: true}).flatMap(entry => {
        const path = resolve(directory, entry.name);
        if (entry.isDirectory())
            return sources(path);
        return path.endsWith('.js') ? [path] : [];
    });
}

test('every schema key has exactly one preview decision and the default is on', async () => {
    const {PREVIEWS} = await load();
    assert.deepEqual(keys.filter(key => !Object.hasOwn(PREVIEWS, key)), []);
    assert.deepEqual(Object.keys(PREVIEWS).filter(key => !keys.includes(key)), []);
    const setting = /<key name="preview-settings" type="b">([\s\S]*?)<\/key>/.exec(schema);
    assert.ok(setting, 'preview-settings is missing from the schema');
    assert.match(setting[1], /<default>true<\/default>/);
    const prefs = readFileSync(resolve(root, 'prefs.js'), 'utf8');
    assert.ok(prefs.includes("switchRow(settings, 'preview-settings'"));
});

test('targets use real Notchfolk pages and preserve look, lyrics, and custom-page intent', async () => {
    const {PREVIEWS, previewTarget} = await load();
    const pages = new Set(['call', 'home', 'music', 'notifications', 'timer', 'reminders', 'shelf', 'terminal',
        'calendar', 'calories', 'water', 'prayer', 'weather', 'usage', 'router', 'apps', 'phone', 'devices', 'vitals', 'camera']);
    for (const target of Object.values(PREVIEWS)) {
        if (target)
            assert.ok(target.page === null || pages.has(target.page), `unknown target page: ${target.page}`);
    }
    assert.equal(previewTarget('no-such-setting'), undefined);
    assert.deepEqual(previewTarget('island-theme'), {page: null});
    for (const key of ['lyrics-online', 'lyrics-netease', 'seekbar-wave'])
        assert.deepEqual(previewTarget(key), {page: 'music', mode: 'lyrics'}, key);
    const expected = {
        'terminal-font': 'terminal',
        'weather-enabled': 'weather',
        'weather-temperature-unit': 'weather',
        'vitals-cpu': 'vitals',
        'vitals-sample-seconds': 'vitals',
        'vitals-card-look': 'home',
        'vitals-fan': 'vitals',
        'prayer-city': 'prayer',
        'water-goal-ml': 'water',
        'calorie-goal': 'calories',
        'router-enabled': 'router',
        'phone-page': 'phone',
        'devices-layout': 'devices',
        'app-usage': 'apps',
        'usage-layout': 'usage',
        'clipboard-layout': 'shelf',
        'home-cards': 'home',
        'album-covers': 'music',
        'tall-notifications': 'notifications',
    };
    for (const [key, page] of Object.entries(expected))
        assert.deepEqual(previewTarget(key), {page}, key);
    assert.equal(previewTarget('capture-button'), null, 'screenshot action is not a Camera page preview');
    assert.equal(previewTarget('shortcut-camera'), null, 'shortcuts never preview');
});

test('shell-written, shortcut, provider, route, thinking, and preview keys never open the island', async () => {
    const {PREVIEWED_KEYS, previewTarget} = await load();
    const written = new Set();
    for (const file of [...sources(resolve(root, 'src')), resolve(root, 'extension.js')]) {
        const text = readFileSync(file, 'utf8');
        for (const match of text.matchAll(/(?:set_(?:boolean|int|string|strv|double|value|int64)|reset)\(\s*['"]([a-z0-9-]+)['"]/g))
            written.add(match[1]);
        for (const match of text.matchAll(/(?:set_(?:boolean|int|string|strv|double|value|int64)|reset)\(\s*`([a-z0-9-]+)\$\{/g)) {
            for (const key of keys.filter(key => key.startsWith(match[1])))
                written.add(key);
        }
    }
    assert.deepEqual(PREVIEWED_KEYS.filter(key => written.has(key)), []);
    for (const key of keys.filter(key => key.startsWith('voice-') || key.startsWith('shortcut-') || key === 'super-v'))
        assert.equal(previewTarget(key), null, key);
    assert.equal(previewTarget('preview-settings'), null);
    assert.equal(previewTarget('dock-auto-hide'), null, 'dock settings do not open an island page');
});
