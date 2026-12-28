// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');

test('Glass copies the top bar at its transformed position through every holder', () => {
    const glass = read('src/glass.js');
    assert.ok(glass.includes('Main.panel.apply_relative_transform_to_point(Main.layoutManager.uiGroup, new Graphene.Point3D())'));
    assert.ok(glass.includes('place(this._bar, x, y);'));
    assert.ok(!glass.includes('place(this._bar, bar.x + bar.translation_x + Main.panel.x'));
    assert.ok(glass.includes("'notify::translation-y', later, 'notify::opacity', later, this);"));
});

test('Crystal has built-in ripple uniforms and does not require Blur My Shell', () => {
    const glass = read('src/glass.js');
    assert.ok(glass.includes("const FROST = ['frost', 'ripple', 'grain', 'unit'];"));
    assert.ok(glass.includes('vec2 isleFlow(vec2 p)'));
    assert.ok(glass.includes('this._mask.setUniforms(zip(FROST,'));
    assert.ok(glass.includes('float isleSides(vec2 p)'));
    assert.ok(read('stylesheet.css').includes('#notchfolkIsland.notchfolk-crystal .notchfolk-home-card'));
    const controller = read('src/controller.js');
    assert.ok(controller.includes("['notchfolk-crystal', see && look === 'crystal']"));
    assert.ok(controller.includes("['glass', 'clear'].includes(look)"));
});

test('overview blur is cached, opt-in, yielded to BMS, and destroyed', () => {
    const overview = read('src/overviewBlur.js');
    assert.ok(overview.includes("const KEY = 'overview-blur';"));
    assert.ok(overview.includes('new Background.BackgroundManager'));
    assert.ok(overview.includes('new Shell.BlurEffect'));
    assert.ok(overview.includes('manager.destroy();'));
    assert.ok(overview.includes('actor.destroy();'));
    assert.ok(!overview.includes('after-paint'));
    assert.ok(!overview.includes('new-frame'));
    const schema = read('schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
    for (const key of ['blur-my-shell', 'follow-blur-my-shell', 'overview-blur'])
        assert.match(schema, new RegExp(`<key name="${key}" type="b">\\s*<default>false</default>`));
    assert.match(schema, /<key name="top-bar-dark-text" type="b">\s*<default>false<\/default>/);
});

test('the top bar yields its colour only while Blur My Shell is followed', () => {
    const source = read('src/shell.js');
    const start = source.indexOf('    get colors() {');
    assert.ok(start >= 0);
    const end = source.indexOf('\n    }', start);
    assert.ok(end > start);
    const method = source.slice(start, end + '\n    }'.length);
    let look = 'glass';
    const bar = runInNewContext(`({${method}})`, {Theme: {name: () => look}});
    let enabled = true;
    bar._settings = {get_boolean: key => key === 'top-bar-color' && enabled};
    assert.equal(bar.colors, true);
    look = 'followed';
    assert.equal(bar.colors, false);
    look = 'clear';
    assert.equal(bar.colors, true);
    enabled = false;
    assert.equal(bar.colors, false);
});

test('Crystal ships its shader attribution and licence notices', () => {
    const path = new URL('../../gnome-extension/NOTICE-crystal.txt', import.meta.url);
    assert.ok(existsSync(path), 'Crystal notice must ship');
    const notice = readFileSync(path, 'utf8');
    assert.match(notice, /Ashima Arts/);
    assert.match(notice, /Stefan Gustavson/);
    assert.match(notice, /Permission is hereby granted/);
    assert.match(notice, /Blur My Shell/);
    assert.match(notice, /GPL-3\.0-or-later/);
    const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8');
    assert.ok(readme.includes('gnome-extension/NOTICE-crystal.txt'));
});

test('Settings exposes Crystal and local-only integrations without rewriting saved looks', () => {
    const prefs = read('prefs.js');
    assert.ok(prefs.includes("['crystal', 'Crystal']"));
    assert.ok(prefs.includes("switchRow(settings, 'overview-blur'"));
    assert.ok(prefs.includes("switchRow(settings, 'top-bar-dark-text'"));
    assert.ok(prefs.includes('Controlled by Blur My Shell'));
    assert.ok(prefs.includes('function followRow(settings, window)'));
    assert.ok(prefs.includes('function controlledByBlur(settings, window, widgets'));
    const security = readFileSync(new URL('../../SECURITY.md', import.meta.url), 'utf8');
    assert.ok(security.includes('send nothing anywhere'));
});
