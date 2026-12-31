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
const shell = read('src/shell.js');
const controller = read('src/controller.js');

function key(name) {
    const match = schema.match(new RegExp(`<key name="${name}"[\\s\\S]*?<\/key>`));
    assert.ok(match, `${name} is in the schema`);
    return match[0];
}

test('fresh installs show the branded top bar and keep one clock', () => {
    for (const name of ['top-bar-items', 'top-bar-menu', 'top-bar-global-menu', 'top-bar-app',
        'top-bar-assistant', 'desktop-control-center'])
        assert.match(key(name), /<default>true<\/default>/);
    for (const name of ['top-bar-window', 'top-bar-workspaces', 'island-clock-with-bar', 'compact-top-bar'])
        assert.match(key(name), /<default>false<\/default>/);
    assert.match(key('top-bar-logo-preset'), /<default>'notchfolk'<\/default>/);
    assert.match(key('top-bar-tone'), /<choice value="dark"\/>/);
    assert.match(key('top-bar-tone'), /<choice value="light"\/>/);
    assert.match(key('top-bar-tone'), /<default>'dark'<\/default>/);
});

test('every new setting has one reviewed row and the item switches follow their master', () => {
    for (const name of ['top-bar-items', 'top-bar-menu', 'top-bar-global-menu', 'top-bar-app', 'top-bar-window', 'top-bar-workspaces',
        'top-bar-assistant', 'island-clock-with-bar'])
        assert.ok(prefs.includes(`switchRow(settings, '${name}'`), `${name} has a Settings row`);
    assert.ok(prefs.includes("choiceRow(settings, 'top-bar-tone'"));
    assert.ok(prefs.includes("settings.bind('top-bar-items', row, 'sensitive', Gio.SettingsBindFlags.GET)"));
    assert.ok(prefs.includes("choiceRow(settings, 'top-bar-clock'"));
    assert.ok(prefs.includes("switchRow(settings, 'top-bar-color'"));
    assert.ok(prefs.includes("full.label = light() ? 'White' : 'Black'"));
    assert.ok(prefs.includes("'top-bar-color', 'top-bar-tone'"));
});

test('bar items implement the native menus, overflow, and Notchfolk identifiers', () => {
    assert.ok(exists('src/barItems.js'), 'src/barItems.js exists');
    const source = read('src/barItems.js');
    assert.ok(source.includes('export class BarItems'));
    assert.ok(source.includes('SystemActions'));
    assert.ok(source.includes('PopupSubMenuMenuItem'));
    assert.ok(source.includes('anchoredFit') && source.includes('overflowRange'));
    assert.ok(source.includes('MenuGlass'));
    assert.ok(source.includes('refresh()'));
    assert.ok(source.includes('this._skins.forEach(skin => skin.refresh())'));
    assert.ok(!source.includes('isle-'), 'upstream identifiers are adapted to Notchfolk');
    for (const label of ['About This System', 'App Grid', 'System Monitor', 'Terminal', 'Extensions', 'Sleep',
        'Restart', 'Shut Down', 'Lock Screen', 'Log Out', 'Minimize', 'Maximize',
        'Tile Left', 'Tile Right', 'Move to Workspace', 'Close Window', 'Quit'])
        assert.ok(source.includes(label), `${label} is available`);
});

test('the controller and top bar wire items, tone, clock suppression, and cleanup', () => {
    assert.ok(controller.includes("import {BarItems} from './barItems.js'"));
    assert.ok(controller.includes('new BarItems(this._settings, this._topBar, this)'));
    assert.ok(controller.includes("this._barItems.connect('assistant-requested'"));
    assert.ok(controller.includes("this._topBar.connect('clock-changed'"));
    assert.ok(controller.includes("'island-clock-with-bar'"));
    assert.ok(controller.includes('this._topBar.barClockShown'));
    assert.ok(controller.includes('this._barItems?.refresh()'));
    assert.ok(controller.includes('this._barItems.destroy()'));
    assert.ok(shell.includes("'top-bar-tone'"));
    assert.ok(shell.includes('LIGHT_TEXT_FROM = 35'));
    assert.ok(shell.includes('get reserved()'));
    assert.ok(shell.includes('get barClockShown()'));
    assert.ok(shell.includes("this.emit('reserved-changed')"));
    assert.ok(shell.includes("this.emit('clock-changed')"));
    assert.ok(shell.includes('get _lightTone()'));
});

test('bar items and their menus have local styling', () => {
    const css = read('stylesheet.css');
    for (const selector of ['.notchfolk-bar-item',
        '.notchfolk-bar-window', '.notchfolk-bar-more', '.notchfolk-bar-dots', '.notchfolk-bar-dot',
        '.notchfolk-bar-line', '.notchfolk-bar-menu'])
        assert.ok(css.includes(selector), `${selector} is styled`);
});

test('partial construction cleanup does not disconnect an unassigned reservation signal', () => {
    const source = read('src/barItems.js');
    const start = source.indexOf('    _clear() {');
    assert.ok(start >= 0);
    const end = source.indexOf('\n    }', start);
    assert.ok(end > start);
    const method = source.slice(start, end + '\n    }'.length);
    const dropStart = source.indexOf('    _dropLaters() {');
    const dropEnd = source.indexOf('\n    }', dropStart);
    const drop = source.slice(dropStart, dropEnd + '\n    }'.length);
    const liveLeft = {visible: false};
    const disposed = {get_parent: () => assert.fail('must not query a detached actor')};
    const methods = runInNewContext(`({${method},${drop}})`, {
        GLib: {source_remove: () => {}},
        Main: {panel: {
            _leftBox: {get_children: () => [liveLeft]},
            _rightBox: {get_children: () => []},
        }},
    });
    const bar = {
        ...methods,
        _built: true,
        _laters: {},
        _watch: [],
        _topBar: {disconnect: id => {
            assert.notEqual(id, undefined, 'no unassigned signal is disconnected');
        }},
        _skins: [],
        _items: {},
        _tucked: new Set([disposed]),
        _leftTucked: new Set([liveLeft, disposed]),
        _restoreActivities: () => {},
        emit: () => {},
    };
    assert.doesNotThrow(() => methods._clear.call(bar));
    assert.equal(bar._built, false);
    assert.equal(liveLeft.visible, true);
});

function activityMethod(name) {
    const source = read('src/barItems.js');
    const start = source.indexOf(`    ${name}(`);
    assert.ok(start >= 0, `${name} exists`);
    const ends = [source.indexOf('\n    /**', start), source.indexOf('\n    _', start + 5)].filter(end => end > start);
    const end = Math.min(...ends);
    assert.ok(Number.isFinite(end), `${name} has a complete body`);
    return source.slice(start, end);
}

function activitiesHarness(visible) {
    let current = visible;
    let nextId = 1;
    const listeners = new Map();
    const actor = {
        connect(signal, callback) {
            const id = nextId++;
            listeners.set(id, {signal, callback});
            return id;
        },
        disconnect(id) {
            listeners.delete(id);
        },
        get visible() {
            return current;
        },
        set visible(value) {
            if (current === value)
                return;
            current = value;
            for (const {signal, callback} of [...listeners.values()])
                if (signal === 'notify::visible')
                    callback();
        },
        hide() {
            this.visible = false;
        },
        show() {
            this.visible = true;
        },
    };
    const source = read('src/barItems.js');
    const methods = runInNewContext(`({${activityMethod('_hideActivities')},${activityMethod('_restoreActivities')}})`);
    return {actor, bar: methods};
}

test('Activities initially hidden by another extension stay hidden', () => {
    const {actor, bar} = activitiesHarness(false);
    bar._hideActivities(actor);
    bar._restoreActivities();
    assert.equal(actor.visible, false);
});

test('Activities hidden by Notchfolk return when no other extension changed them', () => {
    const {actor, bar} = activitiesHarness(true);
    bar._hideActivities(actor);
    assert.equal(actor.visible, false);
    bar._restoreActivities();
    assert.equal(actor.visible, true);
});

test('Activities recently hidden by another extension are not forced visible', () => {
    const {actor, bar} = activitiesHarness(true);
    bar._hideActivities(actor);
    actor.show();
    actor.hide();
    bar._restoreActivities();
    assert.equal(actor.visible, false);
});

test('focused app menu lists task windows and keeps actions tied to the app shown', () => {
    const actions = [];
    const entries = [];
    const window = {
        get_title: () => 'Current window',
        can_close: () => true,
        delete: timestamp => actions.push(['close', timestamp]),
    };
    const alternate = {get_title: () => 'Second window'};
    const hidden = {skip_taskbar: true};
    let windows = [window, alternate, hidden];
    const app = {
        get_windows: () => windows,
        get_name: () => 'Editor',
        request_quit: () => actions.push('quit editor'),
    };
    const {_fillAppMenu} = runInNewContext(`({${activityMethod('_fillAppMenu')}})`, {
        Main: {activateWindow: target => actions.push(['activate', target])},
        PopupMenu: {PopupSeparatorMenuItem: class {}},
        global: {get_current_time: () => 42},
    });
    const menu = {
        removeAll: () => { entries.length = 0; },
        addMenuItem: () => {},
    };
    const bar = {
        _app: app,
        _window: window,
        _item: (_menu, label, activate) => {
            entries.push({label, activate});
            return {setSensitive: () => {}};
        },
    };
    _fillAppMenu.call(bar, menu);
    assert.deepEqual(entries.map(entry => entry.label),
        ['Current window', 'Second window', 'Close Window', 'Quit Editor']);
    bar._app = null;
    bar._window = alternate;
    entries[1].activate();
    entries[2].activate();
    entries[3].activate();
    assert.deepEqual(actions, [['activate', alternate], ['close', 42], 'quit editor']);
    windows = [];
    entries[1].activate();
    entries[2].activate();
    assert.equal(actions.length, 3);
});

test('the focused app and assistant stay together outside the system divider', () => {
    const app = {};
    const battery = {};
    const assistant = {};
    const wifi = {};
    const quickSettings = {};
    const clock = {};
    const divider = {};
    const other = {};
    const more = {};
    const children = [divider, battery, wifi, app, other, quickSettings, clock, assistant, more];
    const right = {
        get_children: () => [...children],
        get_child_at_index: index => children[index],
        set_child_at_index: (actor, index) => {
            children.splice(children.indexOf(actor), 1);
            children.splice(index, 0, actor);
        },
    };
    const {_place} = runInNewContext(`({${activityMethod('_place')}})`, {
        Main: {panel: {_rightBox: right, statusArea: {
            'notchfolk-macos-control-center-battery': {container: battery},
            quickSettings: {container: quickSettings},
        }}},
    });
    const bar = {
        _items: {
            app: {container: app},
            assistant: {container: assistant},
            separator: {container: divider},
            more: {container: more},
        },
        _others: () => [other],
    };
    _place.call(bar);
    assert.deepEqual(children, [more, battery, wifi, other, app, assistant, divider, quickSettings, clock]);
    // The Control Center can move its indicators to the end after a panel item changes.
    for (const indicator of [battery, wifi, quickSettings, clock])
        right.set_child_at_index(indicator, children.length - 1);
    children.pop();
    _place.call(bar);
    assert.deepEqual(children, [more, other, app, assistant, divider, battery, wifi, quickSettings]);
});

test('the island header offers Assistant when the bar button is unavailable', () => {
    const source = read('src/expanded.js');
    const methods = ['set voiceEnabled', 'set assistantInBar', '_syncAssistantButton']
        .map(name => source.match(new RegExp(`    ${name}\\([^\\n]*\\n[\\s\\S]*?\\n    \\}`))[0]);
    const barSource = read('src/barItems.js');
    const getter = barSource.match(/    get assistantShown\(\) \{[\s\S]*?\n    \}/)[0];
    const bar = runInNewContext(`({${getter}, _items: {}})`);
    const header = runInNewContext(`({${methods.join(',')}})`);
    let resized = 0;
    header._micButton = {visible: true};
    header._syncWidth = () => resized++;
    header.voiceEnabled = true;
    header.assistantInBar = bar.assistantShown;
    assert.equal(header._micButton.visible, true);

    bar._items.assistant = {mapped: true};
    header.assistantInBar = bar.assistantShown;
    assert.equal(header._micButton.visible, false);

    bar._items.assistant.mapped = false;
    header.assistantInBar = bar.assistantShown;
    assert.equal(header._micButton.visible, true);
    header.voiceEnabled = false;
    header.assistantInBar = false;
    assert.equal(header._micButton.visible, false);
    assert.equal(resized, 3);
});

test('the Control Center corner clock stays outside the panel overflow menu', () => {
    const clock = {has_style_class_name: name => name === 'cc-panel-clock-label'};
    const thirdParty = {};
    const {_others} = runInNewContext(`({${activityMethod('_others')}})`, {
        Main: {panel: {statusArea: {}, _rightBox: {get_children: () => [thirdParty, clock]}}},
        GNOME_ROLES: [],
    });
    assert.deepEqual(_others(), [thirdParty]);
});
