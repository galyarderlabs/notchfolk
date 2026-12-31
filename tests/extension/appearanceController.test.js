// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';

import {isEvening} from '../../gnome-extension/desktop/control-center/wallpaperSchedule.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const source = readFileSync(resolve(root, 'gnome-extension/desktop/control-center/appearance.js'), 'utf8');

function method(signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

function fakeSettings(values) {
    return {
        values: {...values},
        settings_schema: {has_key: key => Object.hasOwn(values, key)},
        get_string(key) {
            return this.values[key] ?? '';
        },
        set_string(key, value) {
            this.values[key] = value;
            return true;
        },
        get_int(key) { return this.values[key]; },
        set_boolean(key, value) { this.values[key] = value; },
        get_boolean(key) {
            return this.values[key] ?? false;
        },
    };
}

test('configured fonts apply and disabling appearance restores the baseline', () => {
    const apply = runInNewContext(`({${method('_applyCurrent() {')}})._applyCurrent`, {
        INTERFACE_SCHEMA: 'org.gnome.desktop.interface',
        BACKGROUND_SCHEMA: 'org.gnome.desktop.background',
        USER_THEME_SCHEMA: 'org.gnome.shell.extensions.user-theme',
    });
    const restore = runInNewContext(`({${method('_restoreApplied() {')}})._restoreApplied`, {});
    const restoreShell = runInNewContext(`({${method('_restoreShell() {')}})._restoreShell`, {});
    const settings = fakeSettings({
        'appearance-enabled': true,
        'dark-gtk-theme': 'MacTahoe-Dark',
        'dark-icon-theme': 'MacTahoe-dark',
        'dark-cursor-theme': 'MacTahoe-dark',
        'dark-shell-theme': 'MacTahoe-Dark',
        'dark-font': 'Inter 11',
        'dark-monospace-font': 'JetBrains Mono 10',
        'dark-wallpaper': '',
    });
    const interfaceSettings = fakeSettings({
        'gtk-theme': 'Adwaita',
        'icon-theme': 'Adwaita',
        'cursor-theme': 'Adwaita',
        'font-name': 'Sans 11',
        'document-font-name': 'Sans 11',
        'monospace-font-name': 'Monospace 10',
    });
    const background = fakeSettings({'picture-uri': '', 'picture-uri-dark': ''});
    const view = {
        _destroyed: false,
        _restoring: false,
        isDark: true,
        _settings: settings,
        _interface: interfaceSettings,
        _background: background,
        _shellTheme: null,
        _appliedValues: new Map(),
        _appliedShell: null,
        _applyWallpapers() {},
        _setWallpaperTimer() {},
        _expectedWallpapers: new Map(),
        _restoreApplied: restore,
        _restoreShell: restoreShell,
        _shellStylesheetPath: '',
        _userThemeActive: false,
        _baseline: {
            gtkTheme: 'Adwaita',
            iconTheme: 'Adwaita',
            cursorTheme: 'Adwaita',
            shellTheme: '',
            lightWallpaper: '',
            darkWallpaper: '',
            fontName: 'Sans 11',
            documentFont: 'Sans 11',
            monospaceFont: 'Monospace 10',
        },
        _applyShellTheme(name) {
            this.shellName = name;
            this._shellStylesheetPath = name;
            return true;
        },
    };

    apply.call(view);
    assert.equal(interfaceSettings.values['gtk-theme'], 'MacTahoe-Dark');
    assert.equal(interfaceSettings.values['font-name'], 'Inter 11');
    assert.equal(interfaceSettings.values['document-font-name'], 'Inter 11');
    assert.equal(interfaceSettings.values['monospace-font-name'], 'JetBrains Mono 10');
    assert.equal(view.shellName, 'MacTahoe-Dark');

    settings.values['appearance-enabled'] = false;
    apply.call(view);
    assert.equal(interfaceSettings.values['gtk-theme'], 'Adwaita');
    assert.equal(interfaceSettings.values['font-name'], 'Sans 11');
    assert.equal(interfaceSettings.values['document-font-name'], 'Sans 11');
    assert.equal(interfaceSettings.values['monospace-font-name'], 'Monospace 10');
    assert.equal(view.shellName, '');
});

test('the native Shell theme loader swaps and unloads stylesheets without User Themes', () => {
    const apply = runInNewContext(`({${method('_applyShellTheme(name) {')}})._applyShellTheme`, {
        Gio: {
            File: {
                new_for_path(path) {
                    return {
                        path,
                        get_path: () => path,
                        query_exists: () => existsSync(path),
                    };
                },
            },
        },
    });
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-shell-theme-'));
    try {
        for (const name of ['MacTahoe-Dark', 'MacTahoe-Light']) {
            mkdirSync(join(dir, name, 'gnome-shell'), {recursive: true});
            writeFileSync(join(dir, name, 'gnome-shell', 'gnome-shell.css'), name);
        }
        const loaded = [];
        const unloaded = [];
        const view = {
            _userThemeActive: false,
            _themeDirs: [dir],
            _shellStylesheet: null,
            _shellStylesheetPath: '',
            _theme: {
                load_stylesheet: file => loaded.push(file.get_path()),
                unload_stylesheet: file => unloaded.push(file.get_path()),
            },
        };
        const dark = join(dir, 'MacTahoe-Dark', 'gnome-shell', 'gnome-shell.css');
        const light = join(dir, 'MacTahoe-Light', 'gnome-shell', 'gnome-shell.css');
        apply.call(view, 'MacTahoe-Dark');
        apply.call(view, 'MacTahoe-Light');
        apply.call(view, '');
        assert.deepEqual(loaded, [dark, light]);
        assert.deepEqual(unloaded, [dark, light]);
        assert.equal(view._shellStylesheet, null);
        assert.equal(view._shellStylesheetPath, '');
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});

test('an active User Themes extension remains the Shell theme owner', () => {
    const apply = runInNewContext(`({${method('_applyShellTheme(name) {')}})._applyShellTheme`, {});
    const shell = fakeSettings({name: ''});
    const view = {
        _userThemeActive: true,
        _shellTheme: shell,
        _theme: {load_stylesheet: () => assert.fail('native loader must not run')},
    };
    apply.call(view, 'MacTahoe-Dark');
    assert.equal(shell.values.name, 'MacTahoe-Dark');
});

test('a missing appearance-enabled key defaults to disabled', () => {
    const apply = runInNewContext(`({${method('_applyCurrent() {')}})._applyCurrent`, {});
    const settings = fakeSettings({'dark-gtk-theme': 'MacTahoe-Dark'});
    const interfaceSettings = fakeSettings({
        'gtk-theme': 'Adwaita',
        'icon-theme': 'Adwaita',
        'cursor-theme': 'Adwaita',
        'font-name': 'Sans 11',
        'document-font-name': 'Sans 11',
        'monospace-font-name': 'Monospace 10',
    });
    const view = {
        _destroyed: false,
        _restoring: false,
        isDark: true,
        _settings: settings,
        _interface: interfaceSettings,
        _background: fakeSettings({}),
        _shellTheme: null,
        _appliedValues: new Map(),
        _appliedShell: null,
        _setWallpaperTimer() {},
        _expectedWallpapers: new Map(),
        _restoreApplied() { this.restoreCalled = true; },
        _shellStylesheetPath: '',
        _userThemeActive: false,
        _baseline: {
            gtkTheme: 'Adwaita', iconTheme: 'Adwaita', cursorTheme: 'Adwaita', shellTheme: '',
            lightWallpaper: '', darkWallpaper: '', fontName: 'Sans 11',
            documentFont: 'Sans 11', monospaceFont: 'Monospace 10',
        },
        _applyShellTheme() { return false; },
    };
    apply.call(view);
    assert.equal(interfaceSettings.values['gtk-theme'], 'Adwaita');
    assert.equal(view.restoreCalled, true);
});

test('empty profile values never overwrite a newer user choice', () => {
    const apply = runInNewContext(`({${method('_applyCurrent() {')}})._applyCurrent`, {});
    const restore = runInNewContext(`({${method('_restoreApplied() {')}})._restoreApplied`, {});
    const restoreShell = runInNewContext(`({${method('_restoreShell() {')}})._restoreShell`, {});
    const run = current => {
        const settings = fakeSettings({'appearance-enabled': true, 'dark-gtk-theme': ''});
        const interfaceSettings = fakeSettings({
            'gtk-theme': current,
            'icon-theme': 'Adwaita',
            'cursor-theme': 'Adwaita',
            'font-name': 'Sans 11',
            'document-font-name': 'Sans 11',
            'monospace-font-name': 'Monospace 10',
        });
        const view = {
            _destroyed: false,
            _restoring: false,
            isDark: true,
            _settings: settings,
            _interface: interfaceSettings,
            _background: fakeSettings({}),
            _shellTheme: null,
            _appliedValues: new Map([[interfaceSettings, new Map([
                ['gtk-theme', {applied: 'MacTahoe-Dark', baseline: 'Adwaita'}],
            ])]]),
            _appliedShell: null,
            _applyWallpapers() {},
            _restoreApplied: restore,
            _restoreShell: restoreShell,
            _shellStylesheetPath: '',
            _userThemeActive: false,
            _baseline: {
                gtkTheme: 'Adwaita', iconTheme: 'Adwaita', cursorTheme: 'Adwaita', shellTheme: '',
                lightWallpaper: '', darkWallpaper: '', fontName: 'Sans 11',
                documentFont: 'Sans 11', monospaceFont: 'Monospace 10',
            },
            _applyShellTheme() { return false; },
        };
        apply.call(view);
        return {interfaceSettings, view};
    };

    const changed = run('UserChoice');
    assert.equal(changed.interfaceSettings.values['gtk-theme'], 'UserChoice');
    assert.equal(changed.view._appliedValues.size, 0);

    const owned = run('MacTahoe-Dark');
    assert.equal(owned.interfaceSettings.values['gtk-theme'], 'Adwaita');
    assert.equal(owned.view._appliedValues.size, 0);
});

test('unsafe shell theme names are rejected before path construction', () => {
    let pathReads = 0;
    let loads = 0;
    const apply = runInNewContext(`({${method('_applyShellTheme(name) {')}})._applyShellTheme`, {
        Gio: {
            File: {
                new_for_path(path) {
                    pathReads++;
                    return {get_path: () => path, query_exists: () => true};
                },
            },
        },
    });
    const view = {
        _userThemeActive: false,
        _themeDirs: ['/safe'],
        _shellStylesheet: null,
        _shellStylesheetPath: '',
        _theme: {
            load_stylesheet() { loads++; },
            unload_stylesheet() {},
        },
    };
    for (const name of ['../outside', '/tmp/evil', 'bad\0name', 'foo..bar'])
        apply.call(view, name);
    assert.equal(pathReads, 0);
    assert.equal(loads, 0);
});

test('restoreApplied has no dead shellOnly parameter', () => {
    assert.doesNotMatch(source, /_restoreApplied\(shellOnly/);
});

test('the evening schedule crosses midnight and yields to a manual wallpaper change', () => {
    let hour = 22;
    const methods = ['_applyWallpapers() {', '_keepManualWallpapers() {']
        .map(signature => method(signature));
    const settings = fakeSettings({
        'wallpaper-schedule-enabled': true,
        'wallpaper-morning-hour': 7,
        'wallpaper-evening-hour': 19,
        'evening-wallpaper': 'file:///evening.jpg',
        'light-wallpaper': 'file:///light.jpg',
        'dark-wallpaper': 'file:///dark.jpg',
    });
    const background = fakeSettings({'picture-uri': 'file:///light.jpg', 'picture-uri-dark': 'file:///dark.jpg'});
    const view = {
        ...runInNewContext(`({${methods.join(',')}})`, {
            GLib: {DateTime: {new_now_local: () => ({get_hour: () => hour})}},
            WALLPAPER_SLOTS: {light: 'picture-uri', dark: 'picture-uri-dark'},
            isEvening,
        }),
        _settings: settings,
        _background: background,
        _expectedWallpapers: new Map(),
        _appliedValues: new Map(),
        _baseline: {lightWallpaper: 'file:///light.jpg', darkWallpaper: 'file:///dark.jpg'},
        _setWallpaperTimer() {},
    };
    view._applyWallpapers();
    assert.equal(background.get_string('picture-uri'), 'file:///evening.jpg');
    hour = 4;
    view._applyWallpapers();
    assert.equal(background.get_string('picture-uri-dark'), 'file:///evening.jpg');
    hour = 12;
    view._applyWallpapers();
    assert.equal(background.get_string('picture-uri'), 'file:///light.jpg');
    assert.equal(background.get_string('picture-uri-dark'), 'file:///dark.jpg');

    hour = 20;
    view._applyWallpapers();
    background.set_string('picture-uri', 'file:///manual.jpg');
    assert.equal(view._keepManualWallpapers(), true);
    assert.equal(settings.get_boolean('wallpaper-schedule-enabled'), false);
    assert.equal(background.get_string('picture-uri-dark'), 'file:///dark.jpg');
    view._applyWallpapers();
    assert.equal(background.get_string('picture-uri'), 'file:///manual.jpg');

    background.set_string('picture-uri-dark', 'file:///manual-dark.jpg');
    view._applyWallpapers();
    assert.equal(settings.get_string('dark-wallpaper'), 'file:///manual-dark.jpg');
});
