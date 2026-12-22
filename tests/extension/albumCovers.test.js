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
function declaration(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing declaration: ${signature}`);
    const end = source.indexOf('\n}', start);
    assert.notEqual(end, -1, `unclosed declaration: ${signature}`);
    return source.slice(start, end + 2).replace('export function', 'function');
}
const flush = async () => {
    await Promise.resolve();
    await Promise.resolve();
};

test('album covers default on and saved choice is applied before any view or daemon', () => {
    const schema = read('schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
    const prefs = read('prefs.js');
    const controller = read('src/controller.js');
    const key = schema.match(/<key name="album-covers" type="b">([\s\S]*?)<\/key>/);
    assert.ok(key, 'album-covers exists');
    assert.match(key[1], /<default>true<\/default>/);
    assert.ok(prefs.includes("switchRow(settings, 'album-covers'"));
    assert.ok(controller.includes("import {setCoversShown} from './widgets.js';"));
    const initial = controller.indexOf("setCoversShown(this._settings.get_boolean('album-covers'));");
    assert.ok(initial >= 0, 'saved choice is applied initially');
    assert.ok(initial < controller.indexOf('this._daemon = new Daemon();'), 'applied before views and daemon');
    assert.ok(controller.includes("this._settings.connect('changed::album-covers'"));
});

test('setCoversShown refreshes every live Art only when the choice changes', () => {
    const widgets = read('src/widgets.js');
    const context = {coversShown: true, arts: new Set()};
    const setCoversShown = runInNewContext(`(${declaration(widgets, 'export function setCoversShown(shown) {')})`, context);
    const calls = [];
    const first = {_wanted: '/first.jpg', setPath: path => calls.push(['first', path])};
    const second = {_wanted: '/second.jpg', setPath: path => calls.push(['second', path])};
    context.arts.add(first);
    context.arts.add(second);
    setCoversShown(false);
    assert.equal(context.coversShown, false);
    assert.deepEqual(calls, [['first', '/first.jpg'], ['second', '/second.jpg']]);
    setCoversShown(false);
    assert.equal(calls.length, 2);
    setCoversShown(true);
    assert.equal(context.coversShown, true);
    assert.equal(calls.length, 4);
});

test('Art keeps the wanted cover while off, restores it later, and resize does not forget it', async () => {
    const widgets = read('src/widgets.js');
    const context = {
        coversShown: false,
        coverKey: path => path,
        smallCover: path => Promise.resolve(`small:${path}`),
        px: value => value,
        iconSize: value => value,
    };
    const api = runInNewContext(`({${method(widgets, 'setPath(path) {')}, ${method(widgets, 'resize(size, radius) {')}, ${method(widgets, 'get showsCover() {')}})`, context);
    const art = {
        _wanted: '',
        _key: null,
        _destroyed: false,
        _placeholder: {},
        _showsIcon: false,
        style: '',
        set_size() {},
        _show(path) {
            this.shown = path;
        },
    };
    api.setPath.call(art, '/cover.jpg');
    assert.equal(art._wanted, '/cover.jpg');
    assert.equal(art._key, '');
    assert.equal(art.shown, null);
    const resizeCalls = [];
    art.setPath = path => resizeCalls.push(path);
    api.resize.call(art, 32, 8);
    assert.deepEqual(resizeCalls, ['/cover.jpg']);
    context.coversShown = true;
    api.setPath.call(art, art._wanted);
    await flush();
    assert.equal(art.shown, 'small:/cover.jpg');
    art.style = 'background-size: cover;';
    art._showsIcon = false;
    assert.equal(Object.getOwnPropertyDescriptor(api, 'showsCover').get.call(art), true);
    art.style = 'border-radius: 8px;';
    assert.equal(Object.getOwnPropertyDescriptor(api, 'showsCover').get.call(art), false);
});

test('lyrics tint clears immediately when disabled or absent and rejects late covers', async () => {
    const media = read('src/pages/media.js');
    const pending = new Map();
    const context = {
        coverKey: path => path,
        smallCover: path => {
            if (!path)
                return Promise.resolve(null);
            return new Promise(resolve => pending.set(path, resolve));
        },
        vividColorOfFile: path => `color:${path}`,
    };
    const updateTint = runInNewContext(`({${method(media, '_updateTint(path) {')}})._updateTint`, context);
    const emitted = [];
    const view = {
        _tint: null,
        _tintPath: null,
        _destroyed: false,
        _shown: () => true,
        emit: name => emitted.push(name),
    };
    updateTint.call(view, '/old.jpg');
    pending.get('/old.jpg')('small-old.jpg');
    await flush();
    assert.equal(view._tint, 'color:small-old.jpg');
    updateTint.call(view, '/new.jpg');
    updateTint.call(view, '');
    assert.equal(view._tint, null, 'clear is synchronous');
    assert.equal(view._tintPath, '');
    assert.equal(pending.has(''), false, 'no decode is started for an absent cover');
    pending.get('/new.jpg')('small-new.jpg');
    await flush();
    assert.equal(view._tint, null, 'late cover cannot restore tint');
    assert.equal(emitted.at(-1), 'tint-changed');
});

test('Home shows a music note when covers are off and keeps the existing absent-cover fallback when on', () => {
    const media = read('src/pages/media.js');
    let enabled = false;
    const context = {
        showsCover: art => art.showsCover,
        fillsCard: () => false,
        Playback: {
            hasTrack: () => true,
            playerApp: () => ({get_icon: () => 'app-icon'}),
        },
        icon: name => name,
    };
    const syncCard = runInNewContext(`({${method(media, '_syncCard() {')}})._syncCard`, context);
    const view = {
        _settings: {get_boolean: () => enabled},
        daemon: {state: {nowPlaying: {title: 'Song', artist: 'Artist', album: 'Album', identity: 'App', art_path: ''}}},
        pageHeight: 150,
        _card: {
            title: {}, artist: {}, album: {},
            small: {visible: false, showsIcon: false, showsCover: false},
            fallback: {visible: true, gicon: null},
            banner: {visible: true, showsCover: false},
            shade: {visible: true},
            frame: {add_style_class_name() {}, remove_style_class_name() {}},
        },
    };
    syncCard.call(view);
    assert.equal(view._card.small.visible, true);
    assert.equal(view._card.fallback.visible, false);
    assert.equal(view._card.banner.visible, false);
    enabled = true;
    syncCard.call(view);
    assert.equal(view._card.small.visible, false);
    assert.equal(view._card.fallback.visible, true);
    assert.equal(view._card.fallback.gicon, 'app-icon');
});

test('player badges never sit on a music-note placeholder', () => {
    const media = read('src/pages/media.js');
    const peek = read('src/peek.js');
    const syncBadges = runInNewContext(`({${method(media, '_syncBadges() {')}})._syncBadges`, {
        showsCover: art => art.showsCover,
        Playback: {playerApp: () => ({get_icon: () => 'app-icon'})},
    });
    const view = {
        daemon: {state: {nowPlaying: {}}},
        _arts: [{showsIcon: false, showsCover: false}],
        _badges: [{badge: {visible: true}, icon: {}}],
    };
    syncBadges.call(view);
    assert.equal(view._badges[0].badge.visible, false);
    view._arts[0].showsCover = true;
    syncBadges.call(view);
    assert.equal(view._badges[0].badge.visible, true);
    const syncArtBadge = runInNewContext(`({${method(peek, '_syncArtBadge() {')}})._syncArtBadge`);
    const alert = {_artBadgeIcon: {gicon: 'app-icon'}, _art: {showsIcon: false, showsCover: false}, _artBadge: {visible: true}};
    syncArtBadge.call(alert);
    assert.equal(alert._artBadge.visible, false);
    alert._art.showsCover = true;
    syncArtBadge.call(alert);
    assert.equal(alert._artBadge.visible, true);
});

test('Media applies the setting to tint and cleans up its signal', () => {
    const media = read('src/pages/media.js');
    assert.ok(media.includes("settings.connect('changed::album-covers'"));
    assert.ok(media.includes("this._settings.get_boolean('album-covers') ? nowPlaying.art_path : ''"));
    const destroy = method(media, '_onDestroy() {');
    assert.ok(destroy.includes('this._settings.disconnect(this._coversSetting);'));
    const spec = readFileSync(new URL('../../docs/product-spec.md', import.meta.url), 'utf8');
    assert.match(spec, /Album covers/);
    assert.match(spec, /disabled or absent/);
});
