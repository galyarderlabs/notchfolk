// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const exists = path => existsSync(new URL(`../../gnome-extension/${path}`, import.meta.url));
const schema = read('schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
const prefs = read('prefs.js');
const controller = read('src/controller.js');

function key(name) {
    const match = schema.match(new RegExp(`<key name="${name}"[\\s\\S]*?<\/key>`));
    assert.ok(match, `${name} is in the schema`);
    return match[0];
}

test('the Dock is shown by default and preserves native fallback settings', () => {
    assert.match(key('dock'), /<default>true<\/default>/);
    assert.match(key('dock-look'), /<default>'black'<\/default>/);
    for (const choice of ['black', 'glass', 'clear', 'crystal', 'color'])
        assert.match(key('dock-look'), new RegExp(`<choice value="${choice}"/>`));
    assert.match(key('dock-tint'), /<default>0<\/default>/);
    assert.match(key('dock-color'), /<default>'#1c1c1e'<\/default>/);
    assert.match(key('dock-opacity'), /<default>100<\/default>/);
    assert.match(key('dock-trash'), /<default>true<\/default>/);
    assert.match(key('dock-magnify'), /<default>true<\/default>/);
    assert.match(key('dock-hidden-docks'), /<default>\[\]<\/default>/);
    assert.match(key('dock-blocked'), /<default>''<\/default>/);
});

test('a visible legacy dock moves to the single Dock switch only once', () => {
    const source = read('src/desktopProfiles.js');
    const migration = source.match(/export function migrateDockSwitch\(settings\) \{[\s\S]+?\n\}/)?.[0];
    assert.ok(migration, 'dock migration exists');
    const migrate = runInNewContext(`(${migration.replace('export ', '')})`);
    const values = new Map([['desktop-glide-dock', true], ['dock', false]]);
    const settings = {
        get_boolean: key => values.get(key),
        set_boolean: (key, value) => values.set(key, value),
        reset: key => values.delete(key),
    };
    migrate(settings);
    assert.equal(values.get('dock'), true);
    assert.equal(values.has('desktop-glide-dock'), false);
    settings.set_boolean('dock', false);
    migrate(settings);
    assert.equal(values.get('dock'), false);
    assert.ok(source.includes("switchKey: 'dock'"));
    assert.ok(!prefs.includes("switchRow(settings, 'desktop-glide-dock'"));
});

test('dock settings are reachable while blocked and hidden-dock state remains internal', () => {
    assert.ok(prefs.includes("switchRow(settings, 'dock'"));
    assert.ok(prefs.includes("choiceRow(settings, 'dock-look'"));
    assert.ok(prefs.includes("switchRow(settings, 'dock-trash'"));
    assert.ok(prefs.includes("switchRow(settings, 'dock-magnify'"));
    assert.ok(prefs.includes("glassRow(settings, window, 'dock-tint', 'dock-look')"));
    assert.ok(prefs.includes('dockColorRow(settings, window)'));
    assert.ok(prefs.includes("settings.bind('dock-opacity'"));
    assert.ok(prefs.includes("settings.get_string('dock-blocked')"));
    assert.ok(!prefs.includes("switchRow(settings, 'dock-blocked'"));
    assert.ok(!prefs.includes("switchRow(settings, 'dock-hidden-docks'"));
    const layout = readFileSync(new URL('./prefsLayout.test.js', import.meta.url), 'utf8');
    assert.ok(layout.includes("['dock-blocked',"));
    assert.ok(layout.includes("['dock-hidden-docks',"));
});

test('the dock reuses GNOME Dash and asks before disabling another dock', () => {
    assert.ok(exists('src/dock.js'), 'src/dock.js exists');
    const source = read('src/dock.js');
    assert.ok(source.includes('export class Dock'));
    assert.ok(source.includes('extends Dash'));
    assert.ok(source.includes('class TrashItem'));
    assert.ok(source.includes('ModalDialog'));
    assert.ok(source.includes('OTHER_DOCKS'));
    assert.ok(source.includes('dock-hidden-docks'));
    assert.ok(source.includes('disableExtension'));
    assert.ok(source.includes('enableExtension'));
    assert.ok(source.includes('set_icon_geometry'));
    assert.ok(source.includes('refresh()'));
    assert.ok(!source.includes('isle-'), 'upstream identifiers are adapted to Notchfolk');
});

test('the controller refreshes and destroys the dock with a leaving-versus-reordering check', () => {
    assert.ok(controller.includes("import {Dock} from './dock.js'"));
    assert.ok(controller.includes('new Dock(this._settings, this._extension.uuid, packagedDock)'));
    assert.ok(controller.includes('this._dock?.refresh()'));
    assert.ok(controller.includes('this._dock.destroy(this._leaving())'));
    assert.ok(controller.includes('this._dock?.destroy(this._leaving())'));
    assert.ok(controller.includes('_leaving() {'));
    assert.ok(controller.includes("global.settings.get_strv('enabled-extensions')"));
    assert.ok(controller.includes("global.settings.get_strv('disabled-extensions')"));
    assert.ok(controller.includes("global.settings.get_boolean('disable-user-extensions')"));
});

test('Notchfolk packages its desktop modules without standalone extension metadata', () => {
    for (const [directory, entry] of [['dock', 'lib/dock.js'], ['control-center', 'controlCenter.js']]) {
        const path = `desktop/${directory}`;
        assert.ok(exists(`${path}/${entry}`));
        assert.ok(exists(`${path}/prefs.js`));
        assert.ok(exists(`${path}/LICENSE`));
        assert.ok(!exists(`${path}/metadata.json`));
    }
    for (const legacy of ['glidedock', 'macos-control-center'])
        assert.ok(!exists(`desktop/${legacy}`));
});

test('dock styling and the red Trash asset are packaged', () => {
    const css = read('stylesheet.css');
    for (const selector of ['.notchfolk-dock', '.notchfolk-dock-pale', '.notchfolk-dock-trash'])
        assert.ok(css.includes(selector), `${selector} is styled`);
    assert.ok(exists('icons/notchfolk-trash-red.svg'), 'the red Trash icon exists');
});

function method(source, name) {
    const start = source.indexOf(name.includes('(') ? `    ${name}` : `    ${name}(`);
    assert.ok(start >= 0, `${name} exists`);
    const ends = [source.indexOf('\n    /**', start), source.indexOf('\n    _', start + 5)].filter(end => end > start);
    const end = Math.min(...ends);
    assert.ok(Number.isFinite(end), `${name} has a complete body`);
    return source.slice(start, end);
}

function overviewDash(visible, height) {
    let currentVisible = visible;
    let currentHeight = height;
    let nextId = 1;
    const listeners = new Map();
    const emit = signal => [...listeners.entries()]
        .filter(([id, entry]) => entry.signal === signal && listeners.has(id))
        .forEach(([, entry]) => entry.callback());
    return {
        natural_height_set: true,
        connect(signal, callback) {
            const id = nextId++;
            listeners.set(id, {signal, callback});
            return id;
        },
        disconnect(id) {
            listeners.delete(id);
        },
        get visible() {
            return currentVisible;
        },
        set visible(value) {
            if (currentVisible === value)
                return;
            currentVisible = value;
            emit('notify::visible');
        },
        get height() {
            return currentHeight;
        },
        hide() {
            this.visible = false;
        },
        show() {
            this.visible = true;
        },
        set_height(value) {
            if (currentHeight === value && this.natural_height_set === (value >= 0))
                return;
            currentHeight = value;
            this.natural_height_set = value >= 0;
            emit('notify::height');
            emit('notify::natural-height-set');
        },
    };
}

function overviewHarness(visible, height) {
    const dash = overviewDash(visible, height);
    const source = read('src/dock.js');
    const overview = runInNewContext(`({${method(source, '_overview')}})._overview`, {Main: {overview: {dash}}});
    const dock = {_room: {height: 40, margin: 6}};
    return {dash, dock, overview};
}

test('overview restoration preserves an initially hidden dash and its height', () => {
    const {dash, dock, overview} = overviewHarness(false, 72);
    overview.call(dock, true);
    assert.equal(dash.visible, false);
    assert.equal(dash.height, 52);
    overview.call(dock, false);
    assert.equal(dash.visible, false);
    assert.equal(dash.height, 72);
});

test('overview restoration does not overwrite visibility recently changed by another extension', () => {
    const {dash, dock, overview} = overviewHarness(true, 72);
    overview.call(dock, true);
    assert.equal(dash.visible, false);
    dash.show();
    dash.hide();
    overview.call(dock, true);
    overview.call(dock, false);
    assert.equal(dash.visible, false, 'the other extension’s newer hidden state wins');
});

test('overview restoration does not overwrite height recently changed by another extension', () => {
    const {dash, dock, overview} = overviewHarness(true, 72);
    overview.call(dock, true);
    dash.set_height(99);
    overview.call(dock, true);
    overview.call(dock, false);
    assert.equal(dash.height, 99);
    assert.equal(dash.visible, true);
});

test('a blocked dock temporarily restores other docks without forgetting approval', () => {
    const source = read('src/dock.js');
    const sessionMode = {isPrimary: true, isLocked: false};
    const sync = runInNewContext(`({${method(source, '_sync')}})._sync`, {Main: {sessionMode}});
    const calls = [];
    const dock = {
        _blocked: 'panel',
        _settings: {
            get_boolean: key => key === 'dock',
            get_string: () => 'panel',
            set_string: () => assert.fail('an unchanged blocked reason is not rewritten'),
        },
        _take: () => calls.push(['take']),
        _restoreOthers: forget => calls.push(['restore', forget]),
    };
    sync.call(dock);
    assert.deepEqual(calls, [['take'], ['restore', false]]);
    calls.length = 0;
    sessionMode.isLocked = true;
    sync.call(dock);
    assert.deepEqual(calls, [['take']], 'locking removes the dock without re-enabling competing ones');
});

test('restoring other docks enables only inactive ones and keeps approval while blocked', () => {
    const source = read('src/dock.js');
    const enabled = [];
    const extensions = new Map([
        ['inactive-dock', {state: 0}],
        ['active-dock', {state: 1}],
    ]);
    const restore = runInNewContext(`({${method(source, '_restoreOthers')}})._restoreOthers`, {
        ACTIVE: 1,
        Main: {extensionManager: {
            lookup: uuid => extensions.get(uuid) ?? null,
            enableExtension: uuid => enabled.push(uuid),
        }},
    });
    const dock = {_settings: {
        get_strv: () => ['inactive-dock', 'active-dock', 'missing-dock'],
        set_strv: () => assert.fail('temporary restoration does not forget approval'),
    }};
    restore.call(dock, false);
    assert.deepEqual(enabled, ['inactive-dock']);
});

test('a queued dock disable rechecks a newly blocked panel before acting', () => {
    const source = read('src/dock.js');
    let pending;
    const disabled = [];
    const context = {
        GLib: {
            PRIORITY_DEFAULT: 0,
            SOURCE_REMOVE: false,
            idle_add: (_priority, callback) => {
                pending = callback;
                return 1;
            },
        },
        Main: {extensionManager: {disableExtension: uuid => disabled.push(uuid)}},
    };
    const disableLater = runInNewContext(`({${method(source, '_disableLater')}})._disableLater`, context);
    const dock = {
        _gone: false,
        _blocked: 'panel',
        _settings: {get_boolean: () => true},
    };
    disableLater.call(dock, ['dash-to-dock@micxgx.gmail.com']);
    pending();
    assert.deepEqual(disabled, []);
});

test('timed dock reveal keeps Notchfolk icon sizing and overview and other-dock restoration', () => {
    const source = read('src/dock.js');
    for (const name of ['_followWindows', '_lookLater', '_findGap', '_followPointer', '_across', '_decide',
        '_lookAt', '_slideAway', '_slid', '_syncStrut'])
        assert.ok(source.includes(`    ${name}(`), `${name} is integrated`);
    assert.ok(source.includes('cursorTracker'));
    assert.ok(source.includes('SpringDriver'));
    assert.ok(source.includes('DOCK_SHOWN'));
    assert.ok(source.includes('dockStep'));
    assert.ok(source.includes('gapBetween'));
    assert.ok(source.includes('this._view = new Clutter.Actor'));
    assert.ok(source.includes('this._slide.destroy()'));
    assert.ok(source.includes('this._followPointer(false)'));
    assert.ok(!source.includes('_syncHide('));
    assert.ok(!source.includes('this._edge'));
    assert.ok(source.includes('iconSize(size)'));
    assert.ok(source.includes('this._restoreOthers(false)'));
    assert.ok(source.includes('visibleChanged'));
    assert.ok(source.includes('heightChanged'));
    assert.ok(source.includes('extension.state !== ACTIVE'));
    assert.match(key('dock-auto-hide'), /<default>"off"<\/default>/);
    assert.ok(prefs.includes("choiceRow(settings, 'dock-auto-hide'"));
});

test('dock teardown explicitly disconnects window followers while overlap remains selected', () => {
    const source = read('src/dock.js');
    const disconnected = [];
    const actor = {};
    const window = {disconnectObject: owner => disconnected.push(['window', owner])};
    const display = {disconnectObject: owner => disconnected.push(['display', owner])};
    const workspaceManager = {disconnectObject: owner => disconnected.push(['workspace', owner])};
    const followWindows = runInNewContext(`({${method(source, '_followWindows')}})._followWindows`, {
        global: {display, workspace_manager: workspaceManager},
    });
    const dock = {
        _actor: actor,
        _windows: new Set([window]),
        _settings: {get_string: () => 'overlap'},
        _findGap: () => disconnected.push(['gap']),
    };

    followWindows.call(dock, false);

    assert.equal(dock._windows, null);
    assert.deepEqual(disconnected, [
        ['display', actor],
        ['workspace', actor],
        ['window', actor],
        ['gap'],
    ]);
    assert.ok(method(source, '_take() {').includes('this._followWindows(false);'),
        'teardown explicitly disconnects followers before destroying the actor');
});

test('all Settings requests use one helper that activates an existing window or opens Preferences once', () => {
    assert.equal([...controller.matchAll(/this\._extension\.openPreferences\(\)/g)].length, 1,
        'only the helper fallback calls openPreferences directly');
    const openSettings = runInNewContext(`({${method(controller, '_openSettings() {')}})._openSettings`, {
        global: {display: {list_all_windows: () => windows}},
        Main: {activateWindow: window => activated.push(window)},
    });
    const existing = {get_wm_class: () => 'org.gnome.Shell.Extensions', get_title: () => 'Notchfolk'};
    let windows = [existing];
    const activated = [];
    let opened = 0;
    const page = {_extension: {metadata: {name: 'Notchfolk'}, openPreferences: () => opened++}};
    openSettings.call(page);
    assert.deepEqual(activated, [existing]);
    assert.equal(opened, 0);
    windows = [];
    openSettings.call(page);
    assert.equal(opened, 1);
});

test('other bars receive only displays without GNOME bar and are destroyed on full and partial teardown', () => {
    assert.ok(controller.includes("import {OtherBars} from './otherBars.js';"));
    const build = method(controller, '_buildIsland() {');
    assert.ok(build.includes('this._otherBars = new OtherBars();'));
    assert.ok(controller.includes('this._otherBars.destroy();'));
    assert.ok(controller.includes('this._otherBars, this._shellProxy, this._daemon]'));
    assert.ok([...controller.matchAll(/this\._syncOtherBars\(\);/g)].length >= 2);

    const sync = runInNewContext(`({${method(controller, '_syncOtherBars() {')}})._syncOtherBars`, {});
    const main = {id: 'main'}, other = {id: 'other'}, hidden = {id: 'hidden'};
    const page = {
        _compact: {name: 'main compact'},
        _monitor: main,
        _mirrors: [
            {shown: true, monitor: other, compact: {name: 'other compact'}},
            {shown: false, monitor: hidden, compact: {name: 'hidden compact'}},
        ],
        _isOnBar: monitor => monitor === main,
        _footprint: (compact, onBar) => {
            assert.equal(onBar, false);
            return compact.name === 'other compact' ? 234 : 123;
        },
        _otherBars: {},
    };
    sync.call(page);
    assert.equal(page._otherBars.places.length, 1);
    assert.equal(page._otherBars.places[0].monitor, other);
    assert.equal(page._otherBars.places[0].width, 234);
});

test('footprint uses the display argument and rounds shoulders at the UI scale', () => {
    const footprint = runInNewContext(`({${method(controller, '_footprint(compact, onBar = true) {')}})._footprint`, {
        IN_BAR_SHOULDER: 7,
        COMPACT_SHOULDER: 11,
        uiScale: () => 1.5,
    });
    const page = {
        _insideBar: true,
        _pill: false,
        _pillGapOn: () => null,
        _compactInBar(onBar) {
            return onBar && this._insideBar;
        },
    };
    const compact = {preferredWidth: 100, splitOverhang: 0};
    assert.equal(footprint.call(page, compact, false), 134);
    assert.equal(footprint.call(page, compact, true), 122);
    page._pillGapOn = () => 20;
    assert.equal(footprint.call(page, compact, false), 100);
    assert.equal(footprint.call(page, {preferredWidth: 136, splitOverhang: 36}, true), 172);
});

test('Show Apps follows a pinned file manager without changing favorites or End', () => {
    const source = read('desktop/dock/lib/dock.js');
    const app = id => ({get_id: () => id});
    let defaultId = 'org.gnome.Nautilus.desktop';
    const wanted = runInNewContext(`({${method(source, '_wantedEntries')}})._wantedEntries`, {
        Gio: {AppInfo: {get_default_for_type: () => defaultId ? app(defaultId) : null}},
        SHOW_APPS_KEY: 'apps', SEPARATOR_KEY: 'separator',
        PLACES_SEPARATOR_KEY: 'places', DOWNLOADS_KEY: 'downloads', TRASH_KEY: 'trash',
        INSTALL_KEY: 'install:',
    });
    const keys = (ids, {atStart = true, showApps = true, running = []} = {}) => {
        const favorites = ids.map(app);
        const settings = {'show-apps-button': showApps, 'show-apps-at-start': atStart,
            'show-separator': true, 'show-places-separator': true};
        const entries = wanted.call({
            _model: {favorites, getRunning: () => running.map(app)},
            _settings: {get_string: () => 'launch', get_boolean: key => settings[key]},
            _downloads: true, _trash: true,
        });
        assert.deepEqual(favorites.map(favorite => favorite.get_id()), ids, 'favorites are not reordered');
        return Array.from(entries, entry => entry.key);
    };
    const files = 'org.gnome.Nautilus.desktop';
    assert.deepEqual(keys([files, 'browser']), [files, 'apps', 'browser', 'places', 'downloads', 'trash']);
    assert.deepEqual(keys(['browser', files]), ['browser', files, 'apps', 'places', 'downloads', 'trash']);
    assert.deepEqual(keys(['browser'], {running: [files]}),
        ['apps', 'browser', 'separator', files, 'places', 'downloads', 'trash']);
    assert.deepEqual(keys([]), ['apps', 'places', 'downloads', 'trash']);
    defaultId = 'org.kde.dolphin.desktop';
    assert.deepEqual(keys([defaultId, files]), [defaultId, 'apps', files, 'places', 'downloads', 'trash']);
    defaultId = null;
    assert.deepEqual(keys([files, 'browser']), [files, 'apps', 'browser', 'places', 'downloads', 'trash']);
    assert.deepEqual(keys([files, 'browser'], {atStart: false}), [files, 'browser', 'places', 'downloads', 'trash', 'apps']);
    assert.deepEqual(keys([files, 'browser'], {showApps: false}), [files, 'browser', 'places', 'downloads', 'trash']);
});

test('dragging pinned apps across Show Apps previews the actual new slots', () => {
    const source = read('desktop/dock/lib/dock.js');
    const context = {
        SHOW_APPS_KEY: 'apps', DRAG_LIFT: 1.12, DRAG_OPACITY: 235,
        Main: {layoutManager: {uiGroup: {add_child() {}}}},
        Clutter: {AnimationMode: {EASE_OUT_QUAD: 0}},
        global: {stage: {grab: () => ({dismiss() {}})}},
    };
    const methods = runInNewContext(`({${method(source, '_startAppDrag')},${method(source, '_moveAppDrag')},${method(source, '_cancelAppDrag')}})`, context);
    const icon = {set_size() {}, set_pivot_point() {}, set_scale() {}, set_position() {}, ease() {}, destroy() {},
        get_transformed_position: () => [0, 0], get_transformed_size: () => [20, 20]};
    const makeItem = name => ({name, icon, scale: 1, slot: {}, button: {fake_release() {}},
        app: {create_icon_texture: () => icon}});
    const files = makeItem('files'), browser = makeItem('browser'), mail = makeItem('mail');
    const launcher = makeItem('apps');
    const layout = [files, launcher, browser, mail];
    const dock = {
        _vertical: false, _entries: layout.map(item => ({key: item.name, item})),
        _settings: {get_boolean: () => true}, _pinnedItems: () => [files, browser, mail],
        _isReactive: () => true, _restingIconCenter: item => [layout.indexOf(item) * 50 + 10, 10],
        _hideLabel() {}, _magnifier: {setPointer() {}, refresh() {}}, _updateVisibility() {},
        _iconMax: 20, _themeContext: {scale_factor: 1}, _restScale: 1,
    };
    assert.equal(methods._startAppDrag.call(dock, browser, [10, 10]), true);
    assert.deepEqual(Array.from(dock._appDrag.centers), [10, 110, 160]);
    methods._moveAppDrag.call(dock, [10, 10]);
    assert.equal(dock._appDrag.to, 0);
    assert.equal(browser.shift, -100);
    assert.equal(files.shift, 50);
    assert.equal(launcher.shift, 50);
    assert.equal(mail.shift, 0);
    methods._cancelAppDrag.call(dock);
    assert.ok(layout.every(item => item.shift === 0));
    assert.equal(methods._startAppDrag.call(dock, files, [10, 10]), true);
    assert.deepEqual(Array.from(dock._appDrag.centers), [10, 60, 110]);
    methods._moveAppDrag.call(dock, [110, 10]);
    assert.equal(dock._appDrag.to, 2);
    assert.equal(launcher.shift, 100, 'Show Apps moves with the file manager');
    methods._cancelAppDrag.call(dock);

    // With no pinned file manager, the launcher stays first. At the end
    // it stays outside the pinned-app reorder, even with places before it.
    for (const atStart of [true, false]) {
        const downloads = makeItem('downloads');
        const icons = atStart ? [launcher, files, browser, mail]
            : [files, browser, mail, downloads, launcher];
        dock._entries = icons.map(item => ({key: item.name, item}));
        dock._settings.get_boolean = () => atStart;
        dock._restingIconCenter = item => [icons.indexOf(item) * 50 + 10, 10];

        const centers = atStart ? [60, 110, 160] : [10, 60, 110];
        assert.equal(methods._startAppDrag.call(dock, browser, [10, 10]), true);
        assert.deepEqual(Array.from(dock._appDrag.centers), centers);
        methods._moveAppDrag.call(dock, [centers[2], 10]);
        assert.equal(dock._appDrag.to, 2);
        assert.equal(browser.shift, 50);
        assert.equal(mail.shift, -50);
        assert.equal(files.shift, 0);
        assert.equal(launcher.shift, 0, 'the launcher stays in its original position');
        methods._cancelAppDrag.call(dock);
        assert.ok(icons.every(item => (item.shift ?? 0) === 0));
    }
});
