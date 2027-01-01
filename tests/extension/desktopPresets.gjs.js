// SPDX-License-Identifier: GPL-3.0-or-later

import Gio from 'gi://Gio';

import {applyPreset, exportPreset, previewPreset} from '../../gnome-extension/src/desktopPresets.js';
import {gridFor, placeCards} from '../../gnome-extension/src/desktopWidgets/layout.js';

function assert(value, message) {
    if (!value)
        throw new Error(message);
}

const settings = id => new Gio.Settings({schema_id: `org.gnome.shell.extensions.notchfolk${id}`});
const sources = {desktop: settings(''), dock: settings('.glidedock'),
    controls: settings('.macos-control-center'), glass: settings('.macos-control-center.glass')};
const {desktop, dock, controls} = sources;
const wallpapers = Gio.File.new_for_uri(import.meta.url).get_parent()
    .resolve_relative_path('../../gnome-extension/appearance/wallpapers');
const options = {wallpapers, connectors: new Set(['Meta-0']), themes: () => []};
const key = 'desktop-widgets-layout';
// CI runs this with GSETTINGS_BACKEND=memory. Run by hand it touches real settings: everything it
// changes is put back, even when an assertion fails first.
const touched = [
    [desktop, key],
    [desktop, 'desktop-widget-note'],
    [controls, 'light-wallpaper'],
    [controls, 'dark-wallpaper'],
    [dock, 'position'],
];
const saved = touched.map(([source, name]) => ({source, name, value: source.get_value(name)}));
try {
const layout = JSON.parse(desktop.get_string(key));
layout.cards[0].monitor = 'Meta-1';
layout.cards.push({id: 'fixture-photo', type: 'photos', size: 'small', column: 2, row: 0, monitor: 'Meta-1', photoSource: '/private/test-photo.png'});
desktop.set_string(key, JSON.stringify(layout));
desktop.set_string('desktop-widget-note', 'test note secret');
controls.set_string('light-wallpaper', wallpapers.get_child('misty-coast.jpg').get_uri());
controls.set_string('dark-wallpaper', 'file:///private/test-wallpaper.png');
dock.set_string('position', 'left');
const file = exportPreset(sources, wallpapers);
assert(!file.includes('secret') && !file.includes('/private/') && !file.includes('file://'), 'Private data exported');
desktop.reset(key);
controls.reset('light-wallpaper');
dock.set_string('position', 'bottom');
const plan = previewPreset(file, sources, options);
assert(plan.warnings.some(warning => warning.includes('displays')), 'missing display warning');
assert(plan.warnings.some(warning => warning.includes('custom wallpaper')), 'custom wallpaper warning');
const original = desktop.get_string(key);
applyPreset(plan.changes);
const restored = JSON.parse(desktop.get_string(key));
assert(restored.cards[0].monitor === 'Meta-1', 'saved monitor lost');
const placement = placeCards(restored.cards, [{id: 'Meta-0', grid: gridFor({width: 1366, height: 728})}]);
assert(placement.unplaced.length === 0 && placement.placed.length === restored.cards.length, 'cards inaccessible');
assert(dock.get_string('position') === 'left', 'dock not restored');
assert(controls.get_string('light-wallpaper').endsWith('/misty-coast.jpg'), 'wallpaper not restored');
assert(desktop.get_string('desktop-widget-note') === 'test note secret', 'note overwritten');
applyPreset(plan.changes, true);
assert(desktop.get_string(key) === original && dock.get_string('position') === 'bottom', 'undo failed');
for (const text of ['{broken', file.replace('"version": 1', '"version": 999')]) {
    let failed = false;
    try {
        previewPreset(text, sources, options);
    } catch {
        failed = true;
    }
    assert(failed && desktop.get_string(key) === original, 'invalid import modified layout');
}
const stale = previewPreset(file, sources, options);
dock.set_string('position', 'right');
let conflict = false;
try {
    applyPreset(stale.changes);
} catch {
    conflict = true;
}
assert(conflict && dock.get_string('position') === 'right' && desktop.get_string(key) === original, 'stale import partially applied');
print('PRESET_ROUND_TRIP_PASSED');
} finally {
    for (const {source, name, value} of saved)
        source.set_value(name, value);
}
