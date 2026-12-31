// SPDX-License-Identifier: GPL-3.0-or-later

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const FORMAT = 'notchfolk-desktop';
const VERSION = 1;
const WIDGETS = 'desktop-widgets-layout';
const WALLPAPERS = ['light-wallpaper', 'dark-wallpaper', 'evening-wallpaper'];
const THEME_TYPES = {shell: 'shell', gtk: 'gtk', icon: 'icons', cursor: 'cursor'};

export const PRESET_KEYS = {
    desktop: [
        'island-shape', 'island-theme', 'island-in-top-bar', 'standalone-island', 'split-pills',
        'notch-depth', 'notch-gap', 'glass-tint', 'top-bar-style', 'top-bar-opacity', 'top-bar-color',
        'top-bar-tone', 'top-bar-items', 'top-bar-menu', 'top-bar-global-menu', 'top-bar-logo-preset',
        'top-bar-logo-size', 'top-bar-app', 'top-bar-window', 'top-bar-workspaces', 'top-bar-assistant',
        'top-bar-black-with-windows', 'top-bar-dark-text', 'compact-top-bar', 'top-bar-clock',
        'top-bar-clock-shows', 'island-clock', 'island-clock-with-bar',
        'dock', 'dock-look', 'dock-tint', 'dock-trash', 'dock-color', 'dock-opacity', 'dock-magnify', 'dock-auto-hide',
        'desktop-control-center', 'edge-window-layouts', 'desktop-widgets', 'desktop-widgets-material', 'desktop-widgets-monochrome', WIDGETS,
    ],
    dock: [
        'position', 'alignment', 'show-apps-button', 'show-apps-at-start', 'icon-size', 'enable-magnification',
        'max-scale', 'dock-opacity', 'icon-spacing', 'corner-radius', 'enable-blur', 'blur-sigma',
        'blur-brightness', 'intellihide', 'hide-delay', 'show-delay', 'click-action', 'scroll-to-switch',
        'dock-padding', 'show-separator', 'show-running-dots', 'running-apps-order', 'show-in-overview',
        'show-trash', 'show-downloads', 'show-places-separator', 'stacks-fan-view',
    ],
    controls: [
        'panel-icon-size', 'panel-icon-spacing', 'show-panel-control-center', 'show-panel-spotlight', 'show-panel-wifi',
        'show-panel-bluetooth', 'show-panel-battery', 'appearance-enabled', 'hidden-builtins', 'builtin-control-sizes',
        ...['light', 'dark'].flatMap(mode => Object.keys(THEME_TYPES).map(type => `${mode}-${type}-theme`)),
        'wallpaper-schedule-enabled', 'wallpaper-morning-hour', 'wallpaper-evening-hour',
        ...WALLPAPERS,
    ],
    glass: [
        'follow-bms', 'menu-blur', 'menu-tint', 'menu-brightness', 'menu-saturation',
        'spot-blur', 'spot-tint', 'spot-brightness', 'spot-saturation', 'dock-glass',
        'dock-blur', 'dock-tint', 'dock-brightness', 'dock-saturation', 'dock-corner', 'corner-smoothing',
    ],
};

function widgetLayout(raw) {
    const layout = JSON.parse(raw);
    if (layout?.version !== 1 || !Array.isArray(layout.cards) || layout.cards.length > 512)
        throw new Error('This widget layout is unsupported.');
    const ids = new Set();
    const cards = layout.cards.map(({id, type, size, monitor, column, row}) => {
        if (!id || typeof id !== 'string' || ids.has(id) || typeof type !== 'string' ||
            !/^[a-z][a-z0-9-]*$/.test(type) || !['small', 'medium', 'large'].includes(size) ||
            typeof monitor !== 'string' || !monitor || ![column, row].every(n => Number.isSafeInteger(n) && n >= 0))
            throw new Error('The preset contains an invalid widget.');
        ids.add(id);
        return {id, type, size, monitor, column, row};
    });
    return {version: 1, cards};
}

function bundledWallpaper(folder, name) {
    if (!/^[a-z0-9][a-z0-9-]*\.(?:jpg|png|webp)$/i.test(name))
        return null;
    const file = folder.get_child(name);
    return file.query_exists(null) ? file.get_uri() : null;
}

export function exportPreset(sources, wallpapers) {
    const groups = {};
    let customWallpaperOmitted = false;
    for (const [group, keys] of Object.entries(PRESET_KEYS)) {
        const source = sources[group];
        if (!source)
            continue;
        groups[group] = {};
        for (const key of keys) {
            if (!source.settings_schema.has_key(key))
                continue;
            let value = source.get_value(key);
            if (key === WIDGETS)
                value = new GLib.Variant('s', JSON.stringify(widgetLayout(value.unpack())));
            if (WALLPAPERS.includes(key) && value.unpack()) {
                const name = wallpapers.get_relative_path(Gio.File.new_for_uri(value.unpack()));
                if (!name || !bundledWallpaper(wallpapers, name)) {
                    customWallpaperOmitted = true;
                    continue;
                }
                value = new GLib.Variant('s', name);
            }
            groups[group][key] = value.print(true);
        }
    }
    return JSON.stringify({format: FORMAT, version: VERSION, groups, customWallpaperOmitted}, null, 2) + '\n';
}

export function previewPreset(text, sources, {wallpapers, connectors, themes}) {
    const preset = JSON.parse(text);
    if (preset?.format !== FORMAT || preset.version !== VERSION)
        throw new Error('This file uses an unsupported desktop preset format.');
    if (!preset.groups || typeof preset.groups !== 'object' || Array.isArray(preset.groups))
        throw new Error('The preset has no settings.');
    const warnings = new Set();
    const changes = [];
    if (preset.customWallpaperOmitted === true)
        warnings.add('The exported preset skipped a custom wallpaper.');
    for (const [group, values] of Object.entries(preset.groups)) {
        if (!Object.hasOwn(PRESET_KEYS, group) || !values || typeof values !== 'object' || Array.isArray(values))
            throw new Error('The preset contains an invalid settings group.');
        const source = sources[group];
        for (const [key, serialized] of Object.entries(values)) {
            if (!PRESET_KEYS[group].includes(key) || typeof serialized !== 'string')
                throw new Error('The preset contains an unsupported setting.');
            if (!source?.settings_schema.has_key(key)) {
                warnings.add(`Some ${group} settings are unavailable on this computer.`);
                continue;
            }
            const schemaKey = source.settings_schema.get_key(key);
            const before = source.get_value(key);
            let value = GLib.Variant.parse(before.get_type(), serialized, null, null);
            if (!schemaKey.range_check(value))
                throw new Error(`Invalid value for ${key}.`);
            if (key === WIDGETS) {
                const layout = widgetLayout(value.unpack());
                if (layout.cards.some(card => card.monitor !== '@primary' && !connectors.has(card.monitor)))
                    warnings.add('Some saved displays are unavailable. Their widgets use available space on the primary display.');
                let localCards = [];
                try {
                    const current = JSON.parse(before.unpack());
                    if (Array.isArray(current?.cards))
                        localCards = current.cards;
                } catch {
                    // A valid preset can replace a damaged local layout.
                }
                const photos = new Map(localCards.filter(card => card?.type === 'photos' && typeof card.photoSource === 'string')
                    .map(card => [card.id, card.photoSource]));
                for (const card of layout.cards) {
                    if (card.type === 'photos' && photos.has(card.id))
                        card.photoSource = photos.get(card.id);
                }
                value = new GLib.Variant('s', JSON.stringify(layout));
            } else if (WALLPAPERS.includes(key) && value.unpack()) {
                const uri = bundledWallpaper(wallpapers, value.unpack());
                if (!uri) {
                    warnings.add('A wallpaper in the preset is unavailable. The current wallpaper choice is kept.');
                    continue;
                }
                value = new GLib.Variant('s', uri);
            } else {
                const theme = /^(?:light|dark)-(shell|gtk|icon|cursor)-theme$/.exec(key);
                if (theme && value.unpack() && !themes(THEME_TYPES[theme[1]]).includes(value.unpack())) {
                    warnings.add(`Theme “${value.unpack()}” is unavailable. The current theme choice is kept.`);
                    continue;
                }
            }
            if (!before.equal(value)) {
                if (!source.is_writable(key))
                    throw new Error(`The setting ${key} is locked.`);
                changes.push({group, key, source, before, value});
            }
        }
    }
    return {changes, warnings: [...warnings]};
}

/** Stage every write before committing any settings, then verify the applied values. */
export function applyPreset(changes, undo = false) {
    const batches = new Map();
    for (const change of changes) {
        const {source, key, before, value} = change;
        if (!source.get_value(key).equal(undo ? value : before))
            throw new Error('Desktop settings changed. Preview the preset again.');
        if (!batches.has(source)) {
            const batch = new Gio.Settings({settings_schema: source.settings_schema, path: source.path});
            batch.delay();
            batches.set(source, batch);
        }
        if (!batches.get(source).set_value(key, undo ? before : value)) {
            for (const batch of batches.values())
                batch.revert();
            throw new Error(`Could not change ${key}. No settings were applied.`);
        }
    }
    for (const batch of batches.values())
        batch.apply();
    Gio.Settings.sync();
    if (changes.some(({source, key, before, value}) => !source.get_value(key).equal(undo ? before : value))) {
        for (const {source, key, before, value} of changes) {
            if (source.get_value(key).equal(undo ? before : value))
                source.set_value(key, undo ? value : before);
        }
        Gio.Settings.sync();
        throw new Error('Some settings could not be saved. The changes were rolled back.');
    }
}
