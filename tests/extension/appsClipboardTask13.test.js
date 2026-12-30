// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const apps = read('gnome-extension/src/pages/apps.js');
const clips = read('gnome-extension/src/pages/clips.js');
const css = read('gnome-extension/stylesheet.css');

test('Apps reads icon colours once, repaints on look changes, and releases its cache', () => {
    assert.match(apps, /import GdkPixbuf from 'gi:\/\/GdkPixbuf';/);
    assert.match(apps, /import \{barColor, iconColor\} from '\.\.\/appsRules\.js';/);
    assert.match(apps, /import \* as Theme from '\.\.\/theme\.js';/);
    assert.match(apps, /colors\.clear\(\);/);
    assert.match(apps, /iconTheme = null;/);
    assert.match(apps, /syncTheme\(\) \{\s*this\._paint\(\);/);
    assert.match(apps, /const color = barColor\(row\.iconColor, place, glass\);\s*row\.paint\(color\);/);
});

test('Apps tracks flex beside app names, times and percentages', () => {
    assert.match(apps, /x_expand: true, y_align: Clutter\.ActorAlign\.CENTER/);
    const track = css.match(/\.notchfolk-apps-track \{([^}]+)\}/)[1];
    assert.doesNotMatch(track, /\bwidth:/);
});

test('Clipboard actions stay above the source header and age yields on hover', () => {
    const card = clips.slice(clips.indexOf('_card(item)'), clips.indexOf('_showFlash(card, fadeIn)'));
    const header = card.indexOf('card.add_child(header);');
    const actions = card.indexOf('card.add_child(actions);');
    assert.ok(header >= 0 && actions > header, 'the header must be added below the actions');
    assert.match(card, /header\._age\.ease\(\{opacity: card\.hover \? 0 : 255, duration: 120\}\)/);
});

test('Clipboard names source apps except horizontal images and ellipsizes long names', () => {
    const header = clips.slice(clips.indexOf('\n    _header(item, card) {'), clips.indexOf('\n    _body(item) {'));
    assert.match(header, /const named = Boolean\(app\) && \(item\.kind !== 'image' \|\| this\._vertical\);/);
    assert.match(header, /label\(app\.get_name\(\), 'notchfolk-clip-app'/);
    assert.match(header, /name\.clutter_text\.ellipsize = Pango\.EllipsizeMode\.END;/);
    assert.match(header, /header\._atEnd = named;/);
    assert.match(header, /header\._age = ageLabel;/);
});
