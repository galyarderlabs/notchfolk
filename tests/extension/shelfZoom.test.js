// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = path => readFileSync(resolve(root, path), 'utf8');

test('the extension and helper share one SetZoom contract at the island zoom', () => {
    const helper = read('gnome-extension/src/shelfHelper.js');
    const service = read('crates/notchfolk-shelf/src/service.rs');
    for (const source of [helper, service])
        assert.ok(source.includes('SetZoom'), 'SetZoom is missing from the D-Bus contract');
    assert.ok(helper.includes("import {displayScale, px, uiScale} from './compat.js';"));
    assert.ok(helper.includes('this._proxy.SetZoomRemote(uiScale() / displayScale(), () => {});'));
    assert.ok(helper.includes('this._zoomedOwner = owner;'));
    assert.equal(helper.match(/uiScale\(\)/g)?.length, 1, 'window geometry must not include text zoom');
    assert.ok(helper.includes('result[0] * displayScale() / across'));
    assert.ok(service.includes('zoom::valid_zoom(zoom)'));
    assert.ok(service.includes('window.set_zoom(zoom);'));
});

test('the GTK helper fixes font DPI and rebuilds tiles and CSS at whole-pixel zoom', () => {
    const main = read('crates/notchfolk-shelf/src/main.rs');
    const shelf = read('crates/notchfolk-shelf/src/shelf.rs');
    const tile = read('crates/notchfolk-shelf/src/tile.rs');
    assert.ok(main.includes('settings.set_gtk_xft_dpi(96 * 1024);'));
    assert.ok(main.includes('load_css(1.0);'));
    assert.ok(main.includes('zoomed(include_str!("style.css"), zoom)'));
    assert.ok(shelf.includes('pub fn set_zoom(&self, zoom: f64)'));
    assert.ok(shelf.includes('self.0.tiles.set_spacing(tile::px(TILE_GAP));'));
    assert.ok(shelf.includes('self.rebuild_tiles();'));
    for (const size of ['ICON_SIZE', 'PREVIEW_SIZE', 'TILE_WIDTH', 'NAME_WIDTH', 'REMOVE_SIZE'])
        assert.ok(tile.includes(`px(${size})`), `${size} is not zoomed`);
    assert.ok(tile.includes('pub use crate::zoom::{px, set_zoom};'));
});
