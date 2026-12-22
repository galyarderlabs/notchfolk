// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {displayScale, setZoom} from './compat.js';
import {BOTTOM_PADDING, EXPANDED_WIDTH, LARGE_PAGE_HEIGHT, LARGE_WIDTH, PAGE_HEIGHT} from './expanded.js';
import {homeLeast} from './homeRules.js';
import {LYRICS_WIDTH} from './pages/media.js';
import {DEFAULT_ORDER} from './pageOrder.js';
import {headerWidth, textZoom, zoomDisplays, zoomedStylesheet} from './textSizeRules.js';

/** The open island's header and the room above it at most (CSS px): a pill's gap, its tabs, or a tall top bar. */
const HEADER_ROOM = 48;
/** The open island's shoulders each side, outside its body (CSS px; controller.js's EXPANDED_SHOULDER). */
const SHOULDER = 22;
/** NotchFolk pages with their own switch rather than hidden-pages, as controller.js's `_syncPages` reads them. */
const PAGE_SWITCHES = {
    apps: 'app-usage',
    devices: 'devices-page',
    phone: 'phone-page',
    weather: 'weather-enabled',
    usage: 'usage-enabled',
    router: 'router-enabled',
};
/** The settings that decide what the header holds (its tabs, the capture button, icons alone): a change may change
 * what fits (see extension.js). */
export const TAB_KEYS = ['hidden-pages', 'app-usage', 'devices-page', 'phone-page', 'weather-enabled', 'usage-enabled',
    'router-enabled', 'capture-button', 'icon-only-tabs'];
/** The settings that decide which displays the island must fit, besides the displays themselves. */
export const DISPLAY_KEYS = ['island-monitor'];

/** How many tabs the header may show with these settings: each page not left out, and the call's. */
function tabCount(settings) {
    const hidden = settings.get_strv('hidden-pages');
    const own = DEFAULT_ORDER.filter(name => PAGE_SWITCHES[name]
        ? settings.get_boolean(PAGE_SWITCHES[name])
        : !hidden.includes(name)).length;
    return 1 + own;
}

/** The zoom for GNOME's Text Size (`desktop`: org.gnome.desktop.interface) on these displays, at Settings → Size:
 * the open island at its widest. */
export function wantedZoom(settings, desktop) {
    const scale = displayScale();
    const large = settings.get_string('open-size') === 'large';
    const widest = Math.max(LYRICS_WIDTH + (large ? LARGE_WIDTH - EXPANDED_WIDTH : 0), homeLeast(large),
        headerWidth(tabCount(settings), settings.get_boolean('capture-button'), settings.get_boolean('icon-only-tabs'))) +
        2 * SHOULDER;
    const tallest = (large ? LARGE_PAGE_HEIGHT : PAGE_HEIGHT) + BOTTOM_PADDING + HEADER_ROOM;
    const {monitors, primaryMonitor} = Main.layoutManager;
    const displays = zoomDisplays(monitors, primaryMonitor, settings.get_string('island-monitor'), scale);
    return textZoom(desktop.get_double('text-scaling-factor'), displays, {widest, tallest, usual: EXPANDED_WIDTH});
}

/** Has St draw `extension`'s island at `zoom`: its own stylesheet at 1, else a copy at that size (kept in NotchFolk's
 * cache, the one before it removed). GNOME takes whichever is loaded off when the extension is turned off. */
export function applyZoom(extension, zoom) {
    const record = Main.extensionManager.lookup(extension.uuid);
    const own = extension.dir.get_child('stylesheet.css');
    const dir = Gio.File.new_for_path(GLib.build_filenamev([GLib.get_user_cache_dir(), 'notchfolk']));
    const wanted = zoom === 1 ? own : dir.get_child(`stylesheet-${zoom}.css`);
    if (record.stylesheet?.equal(wanted)) {
        setZoom(zoom);
        return;
    }
    if (zoom !== 1) {
        const [, css] = own.load_contents(null);
        GLib.mkdir_with_parents(dir.get_path(), 0o700);
        wanted.replace_contents(new TextEncoder().encode(zoomedStylesheet(new TextDecoder().decode(css), zoom)),
            null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
    }
    const theme = St.ThemeContext.get_for_stage(global.stage).get_theme();
    const before = record.stylesheet;
    if (before)
        theme.unload_stylesheet(before);
    theme.load_stylesheet(wanted);
    record.stylesheet = wanted;
    setZoom(zoom);
    if (before && !before.equal(own))
        GLib.unlink(before.get_path());
}
