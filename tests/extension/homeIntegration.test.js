// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// Focused source contracts for Home's registration and settings; GNOME is not needed.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

import {BATTERY_SIZES} from '../../gnome-extension/src/batteryRules.js';
import {CARD_PAGES, DEFAULT_HOME_CARDS} from '../../gnome-extension/src/homeRules.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const source = path => readFileSync(resolve(root, path), 'utf8');

test('Home is registered after Call without replacing any existing NotchFolk page', () => {
    const controller = source('gnome-extension/src/controller.js');
    const pages = [...controller.matchAll(/\(\) => page\('\.\/pages\/[^']+', '([^']+)'/g)].map(match => match[1]);
    assert.deepEqual(pages, ['CallPage', 'HomePage', 'MediaPage', 'NotificationsPage', 'TimerPage', 'TasksPage',
        'ShelfPage', 'TerminalPage', 'CalendarPage', 'CaloriesPage', 'WaterPage', 'PrayerPage', 'WeatherPage',
        'UsagePage', 'RouterPage', 'AppsPage', 'PhonePage', 'DevicesPage', 'VitalsPage', 'CameraPage']);
});

test('every advertised card has its NotchFolk builder; Music reuses its full page', () => {
    const home = source('gnome-extension/src/pages/home.js');
    for (const name of CARD_PAGES) {
        if (name === 'music')
            assert.ok(home.includes('page.homeCard()'), 'Music must keep the full page’s own card and controls');
        else
            assert.ok(new RegExp(`\\b_${name}Card\\s*\\(`).test(home), `Home has no ${name} card builder`);
    }
});

test('the schema default and prefs rows use the pure Home card contract', () => {
    const schema = source('gnome-extension/schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
    const key = schema.match(/<key name="home-cards"[\s\S]*?<\/key>/)?.[0];
    assert.ok(key, 'home-cards is missing from the schema');
    const value = key.match(/<default>\[([^\]]+)\]<\/default>/)?.[1] ?? '';
    assert.deepEqual([...value.matchAll(/'([^']+)'/g)].map(match => match[1]), DEFAULT_HOME_CARDS);

    const prefs = source('gnome-extension/prefs.js');
    assert.ok(prefs.includes('const rows = CARD_PAGES.map(name => {'), 'prefs must use CARD_PAGES in real tab order');
    assert.ok(prefs.includes("['router', 'Router', 'network-transmit-receive-symbolic']"),
        'Router needs its page title and icon without gaining a shortcut');
    assert.ok(/PAGES\.filter\(\(\[name\]\) => name !== 'home'\)/.test(prefs), 'Home must not gain a shortcut row');
    const body = prefs.match(/const CARD_PAGE_KEYS = \{([\s\S]*?)\};/)?.[1] ?? '';
    const keys = Object.fromEntries([...body.matchAll(/(\w+): '([^']+)'/g)].map(match => [match[1], match[2]]));
    assert.deepEqual(keys, {apps: 'app-usage', devices: 'devices-page', phone: 'phone-page', weather: 'weather-enabled',
        usage: 'usage-enabled', router: 'router-enabled'});
});

test('Home rows may reach three quarters of the display while Notifications keeps half', () => {
    const controller = source('gnome-extension/src/controller.js');
    assert.ok(controller.includes('const HOME_SHARE = 0.75;'));
    const start = controller.indexOf('    _syncNotificationsRoom() {');
    const end = controller.indexOf('\n    /**', start);
    const sync = controller.slice(start, end);
    assert.ok(sync.includes('this._expanded.pageRoom = down(HOME_SHARE)'));
    assert.ok(sync.includes('? down(1 / 2) : null'));
});

test('Home aligns its month title with the first two-digit date column', () => {
    const home = source('gnome-extension/src/pages/home.js');
    assert.ok(home.includes('body.title = title;'));
    assert.ok(home.includes('vfunc_allocate(box) {'));
    assert.ok(home.includes('const inset = (box.get_width() / 7 - day.width) / 2;'));
    assert.ok(home.includes('this.title.translation_x = Math.round(box.x1 - this.title.allocation.x1 + Math.max(0, inset));'));
});

test('Home draws device batteries and keeps Music glass shade without text or icon shadows', () => {
    assert.deepEqual(BATTERY_SIZES.home, [26, 12]);
    const home = source('gnome-extension/src/pages/home.js');
    assert.ok(home.includes('new BatteryPill(BATTERY_SIZES.home)'));
    assert.ok(home.includes('battery.setLevel(percent, device.charging)'));
    const css = source('gnome-extension/stylesheet.css');
    assert.ok(css.includes('.notchfolk-home-music-shade { border-radius: 12px; background-color: rgba(0, 0, 0, 0.2); }'));
    assert.ok(!css.includes('.notchfolk-home-music.cover .notchfolk-home-music-artist,'));
    assert.ok(!css.includes('.notchfolk-home-music.cover .notchfolk-home-music-transport StIcon'));
});

test('reminder strikes measure text at resource scale on both the full page and Home', () => {
    const tasks = source('gnome-extension/src/pages/tasks.js');
    assert.ok([...tasks.matchAll(/get_resource_scale\(\)/g)].length >= 2,
        'both existing Reminders strike measurements must divide by resource scale');
    const home = source('gnome-extension/src/pages/home.js');
    assert.ok(home.includes('text.get_resource_scale() || 1'), 'Home must guard the resource scale');
    assert.ok(home.includes('/ Pango.SCALE / scale'), 'Home line extents must be converted out of Pango and resource pixels');
    assert.ok(home.includes('lines[i].middle - px(0.75)'), 'Home strike height must use the same CSS-to-stage scale rule');
});

test('Home cards use shared press feedback without gaining System tiles', () => {
    const home = source('gnome-extension/src/pages/home.js');
    assert.ok(home.includes('pressable(new St.Button({'));
    assert.ok(home.includes('}), {dims: true});'));
    assert.ok(!home.includes('SystemTiles'));
    assert.ok(!home.includes('system-card-look'));
});

test('Home Vitals tiles are opt-in, daemon-backed, and recompute immediately when the look changes', () => {
    const schema = source('gnome-extension/schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
    const key = schema.match(/<key name="vitals-card-look"[\s\S]*?<\/key>/)?.[0];
    assert.ok(key);
    assert.deepEqual([...key.matchAll(/<choice value="([^"]+)"\/>/g)].map(match => match[1]), ['bars', 'tiles']);
    assert.match(key, /<default>'bars'<\/default>/);

    const prefs = source('gnome-extension/prefs.js');
    assert.ok(prefs.includes("title: 'Home card'"));
    assert.ok(prefs.includes("Gtk.StringList.new(['Bars', 'Tiles'])"));
    assert.ok(prefs.includes("settings.get_string('vitals-card-look')"));
    assert.ok(prefs.includes("settings.set_string('vitals-card-look'"));

    const home = source('gnome-extension/src/pages/home.js');
    assert.ok(home.includes("import {homeReadings} from '../vitalsTileRules.js';"));
    assert.ok(home.includes("import {VitalsTiles} from './vitalsTiles.js';"));
    assert.ok(home.includes('let tiles = null;'));
    assert.ok(home.includes('tiles = new VitalsTiles();'));
    assert.ok(home.includes('tiles.update(homeReadings(vitals, unit), this._large)'));
    assert.ok(home.includes('vitalsLook !== this._vitalsLook'));
    assert.ok(home.includes('cardWidths(name, this._large, this._vitalsLook)'));
    assert.ok(!home.includes('systemMonitor'));
    assert.ok(!home.includes('SystemTiles'));

    const expanded = source('gnome-extension/src/expanded.js');
    assert.ok(expanded.includes("changed::vitals-card-look', () => this._syncWidth()"));
});
