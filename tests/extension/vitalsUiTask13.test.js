// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const schema = read('gnome-extension/schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
const prefs = read('gnome-extension/prefs.js');
const page = read('gnome-extension/src/pages/vitals.js');
const home = read('gnome-extension/src/pages/home.js');
const compact = read('gnome-extension/src/compact.js');
const css = read('gnome-extension/stylesheet.css');

test('Vitals metric and graph keys are additive and on by default', () => {
    for (const key of ['vitals-cpu', 'vitals-gpu', 'vitals-memory', 'vitals-network', 'vitals-graphs']) {
        const block = schema.match(new RegExp(`<key name="${key}"[\\s\\S]*?</key>`))?.[0];
        assert.ok(block, key);
        assert.match(block, /type="b"/);
        assert.match(block, /<default>true<\/default>/);
        assert.ok(prefs.includes(`switchRow(settings, '${key}'`), key);
    }
});

test('the four cards keep Notchfolk More metrics and omit the external monitor footer', () => {
    for (const name of ['cpu', 'memory', 'gpu', 'network'])
        assert.match(page, new RegExp(`${name}: \\['`));
    assert.match(page, /label\('More', 'notchfolk-vitals-more-title'\)/);
    assert.match(page, /this\._disk = this\._storageRow\('Disk'/);
    assert.match(page, /this\._swap = this\._storageRow\('Swap'/);
    assert.match(page, /this\._load = this\._infoRow\('Load'/);
    assert.match(page, /this\._frequency = this\._infoRow\('CPU frequency'/);
    assert.doesNotMatch(page, /external|footnote|Open System Monitor/i);
    assert.match(page, /metricAvailable\(current\.cpu_available, current\.cpu_percent\)/);
    assert.match(page, /metricAvailable\(current\.network_available, down\)/);
    assert.match(page, /memoryTotal > 0/);
    assert.match(page, /Number\.isFinite\(memoryUsed\)/);
    assert.doesNotMatch(page, /Number\(current\.(?:memory|network|disk|swap|uptime)/);
    assert.match(page, /pushHistory/);
});

test('Home and the closed island use the same availability rules', () => {
    assert.match(home, /metricAvailable\(vitals\.cpu_available, vitals\.cpu_percent\)/);
    assert.match(home, /vitals\.memory_total_bytes > 0/);
    assert.match(home, /Number\.isFinite\(vitals\.memory_used_bytes\)/);
    assert.match(compact, /metricAvailable\(vitals\.cpu_available, vitals\.cpu_percent\)/);
    assert.match(compact, /changed::vitals-closed-island/);
});

test('Shelf drag distance is configurable with a 140 px hysteresis', () => {
    const block = schema.match(/<key name="shelf-drag-distance"[\s\S]*?<\/key>/)?.[0];
    assert.ok(block);
    assert.match(block, /<range min="20" max="300"\/>/);
    assert.match(block, /<default>120<\/default>/);
    assert.ok(prefs.includes("spinRow(settings, 'shelf-drag-distance'"));
    const helper = read('gnome-extension/src/shelfHelper.js');
    const controller = read('gnome-extension/src/controller.js');
    assert.match(helper, /this\.dragDistance = 120/);
    assert.match(helper, /distance < px\(this\.dragDistance\)/);
    assert.match(helper, /distance > px\(this\.dragDistance \+ DRAG_AWAY\)/);
    assert.match(helper, /DRAG_AWAY = 140/);
    assert.match(controller, /changed::shelf-drag-distance/);
    assert.match(controller, /_syncDragDistance\(\)/);
});

test('Reminders are orange on Black and white on every translucent look', () => {
    assert.match(css, /\.notchfolk-reminders-title \{[^}]*color: #ff9f0a/);
    assert.match(css, /\.notchfolk-reminders-progress \{[^}]*color: #ff9f0a/);
    assert.match(css, /\.notchfolk-reminder-check:checked \{[^}]*border-color: #ff9f0a/);
    assert.match(css, /#notchfolkIsland\.notchfolk-translucent \.notchfolk-reminders-title,\n#notchfolkIsland\.notchfolk-translucent \.notchfolk-reminders-progress \{ color: #ffffff; \}/);
    assert.match(css, /#notchfolkIsland\.notchfolk-translucent \.notchfolk-reminder-check:checked \{ border-color: #ffffff;/);
    assert.match(css, /#notchfolkIsland\.notchfolk-translucent \.notchfolk-reminder-checkmark \{ color: #ffffff; \}/);
});

test('picture close buttons keep a dark disc on glass and Large thumbnails keep their own path', () => {
    assert.match(css, /#notchfolkIsland\.notchfolk-translucent \.notchfolk-clip-action,\n#notchfolkIsland\.notchfolk-translucent \.notchfolk-corner-close \{\n  color: #ffffff;\n  background-color: rgba\(28, 28, 30, 0\.78\);/);
    const clips = read('gnome-extension/src/pages/clips.js');
    assert.match(clips, /item\.large_thumb/);
    assert.match(clips, /this\._large \? LARGE_PICTURE : CARD_PICTURE/);
});

test('Isle System keys migrate to Vitals without inventing a master switch', () => {
    const migration = read('scripts/notchfolk-migrate-from-isle.sh');
    for (const [from, to] of [
        ['system-cpu', 'vitals-cpu'], ['system-gpu', 'vitals-gpu'],
        ['system-memory', 'vitals-memory'], ['system-network', 'vitals-network'],
        ['system-network-graph', 'vitals-graphs'], ['system-interval', 'vitals-sample-seconds'],
        ['shortcut-system', 'shortcut-vitals'],
    ])
        assert.ok(migration.includes(`'${from}'`) && migration.includes(`'${to}'`), `${from} -> ${to}`);
    assert.match(migration, /system-enabled/);
});
