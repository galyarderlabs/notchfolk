// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The clock and top-bar options ported from upstream (b777e5d, 3f459e2 and the final files): the schema keys with
// their exact types, defaults and choices, and the rows and readers that use them. A key offered in Settings or read
// by the extension but missing from the schema kills the whole Settings window (Gio.Settings throws on it), so the
// keys are read from the sources here, not listed by hand. GNOME is not needed: the schema is read as text.
// `node --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../gnome-extension');
const schema = readFileSync(resolve(root, 'schemas/org.gnome.shell.extensions.notchfolk.gschema.xml'), 'utf8');

/** The `<key name="…">` element's body, from its tag to `</key>`. */
function keyBody(name) {
    const start = schema.indexOf(`<key name="${name}"`);
    assert.notEqual(start, -1, `schema has no key ${name}`);
    const close = schema.indexOf('</key>', start);
    assert.notEqual(close, -1, `schema key ${name} never closes`);
    return schema.slice(start, close);
}

/** The key's type, default and choices, as written in the schema. */
function keySpec(name) {
    const body = keyBody(name);
    return {
        type: /<key name="[^"]+" type="([^"]+)"/.exec(body)?.[1],
        default: /<default>([^<]+)<\/default>/.exec(body)?.[1],
        choices: [...body.matchAll(/<choice value="([^"]+)"\/>/g)].map(m => m[1]),
    };
}

function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

// The exact keys, types, defaults and choices of upstream's final files (main 920330e); the defaults keep today's
// visible behavior: the island's clock on, no clock of Notchfolk's in the bar, the bar coloured as before.
const KEYS = {
    'clock-seconds': {type: 's', default: "'system'", choices: ['system', 'show', 'hide']},
    'island-clock': {type: 'b', default: 'true', choices: []},
    'top-bar-clock': {type: 's', default: "'off'", choices: ['off', 'left', 'right']},
    'top-bar-clock-shows': {type: 's', default: "'time'", choices: ['time', 'day', 'date', 'date-only']},
    'top-bar-color': {type: 'b', default: 'true', choices: []},
    'keep-gnome-clock': {type: 'b', default: 'false', choices: []},
};

test('the clock and top-bar keys are in the schema with their exact types, defaults and choices', () => {
    for (const [name, wanted] of Object.entries(KEYS))
        assert.deepEqual(keySpec(name), wanted, `schema key ${name}`);
});

test('every key is offered in Settings and read by the extension', () => {
    const prefs = readFileSync(resolve(root, 'prefs.js'), 'utf8');
    const controller = readFileSync(resolve(root, 'src/controller.js'), 'utf8');
    const shell = readFileSync(resolve(root, 'src/shell.js'), 'utf8');
    const compact = readFileSync(resolve(root, 'src/compact.js'), 'utf8');
    for (const name of Object.keys(KEYS))
        assert.ok(prefs.includes(`'${name}'`), `prefs.js offers no row for ${name}`);
    // The controller reads the island's own clock settings; the top bar reads the bar's.
    for (const name of ['clock-seconds', 'island-clock'])
        assert.ok(controller.includes(`'${name}'`), `controller.js never reads ${name}`);
    for (const name of ['top-bar-clock', 'top-bar-clock-shows', 'top-bar-color', 'keep-gnome-clock'])
        assert.ok(shell.includes(`'${name}'`), `shell.js never reads ${name}`);
    // The closed island's clock switch reaches the compact view through the controller's `clockAway`.
    assert.ok(compact.includes('clockAway'), 'compact.js has no clockAway');
    assert.ok(controller.includes('clockAway'), 'controller.js never sets clockAway');
});

test('the kept clock has guarded placement, exact restoration, and clock-role wiring', () => {
    const shell = readFileSync(resolve(root, 'src/shell.js'), 'utf8');
    for (const snippet of [
        'keptClockAction({',
        'notchfolkBarClockWanted({',
        'barClockVisible({',
        'this._home = {parent, index:',
        'parent.insert_child_at_index(box, Math.min(index, parent.get_n_children()))',
        "settings.connect('changed::keep-gnome-clock'",
    ])
        assert.ok(shell.includes(snippet), `shell.js lacks kept-clock wiring: ${snippet}`);
    assert.match(shell, /_moveAside\(\)[\s\S]*parent !== Main\.panel\._centerBox[\s\S]*statusArea\.quickSettings/);
    const destroy = shell.slice(shell.indexOf('    /** Gives the bar, clock and calendar shortcut back'));
    assert.match(destroy, /this\._moveHome\(\);/, 'destroy does not restore the kept clock');
});

test('the kept clock restores its exact index and yields to another extension’s parent', async () => {
    const shell = readFileSync(resolve(root, 'src/shell.js'), 'utf8');
    const {keptClockAction} = await import('../../gnome-extension/src/clockRules.js');
    const events = [];
    const parent = name => ({
        name,
        children: [],
        get_children() { return this.children; },
        get_n_children() { return this.children.length; },
        remove_child(child) {
            events.push(`remove:${this.name}`);
            const index = this.children.indexOf(child);
            if (index >= 0)
                this.children.splice(index, 1);
            child.parent = null;
        },
        insert_child_at_index(child, index) {
            this.children.splice(index, 0, child);
            child.parent = this;
        },
        add_child(child) { this.insert_child_at_index(child, this.children.length); },
    });
    const centerBox = parent('center'), rightBox = parent('right'), leftBox = parent('left');
    const before = {name: 'before'}, after = {name: 'after'};
    const system = {name: 'system', get_parent() { return this.parent; }};
    const clock = {name: 'clock', get_parent() { return this.parent; }};
    centerBox.add_child(before);
    centerBox.add_child(clock);
    centerBox.add_child(after);
    const other = {name: 'other'};
    rightBox.add_child(other);
    rightBox.add_child(system);
    const Main = {panel: {
        _centerBox: centerBox,
        _rightBox: rightBox,
        _leftBox: leftBox,
        statusArea: {quickSettings: {container: system}},
    }};
    const api = runInNewContext(`({${method(shell, '_moveAside() {')},
        ${method(shell, '_moveHome() {')},
        ${method(shell, '_syncKeptClock() {')},
        ${method(shell, 'setControlCenterClock(active) {')},
        ${method(shell, '_forgetKeptClock() {')}})`, {Main, keptClockAction});
    let syncs = 0, spacerDestroys = 0, reenter = false;
    const page = {
        _dateMenu: {container: clock, menu: {close() { events.push(`close:${clock.parent?.name}`); }}},
        _keepClock: true,
        _clockShown: false,
        _home: null,
        _spacer: {destroy() { spacerDestroys++; }},
        _movedAway: false,
        _clockMovedAway: () => clock.parent === rightBox || clock.parent === leftBox,
        _syncDateMenu() {
            syncs++;
            if (reenter) {
                reenter = false;
                api._syncKeptClock.call(this);
            }
        },
        _moveAside() { api._moveAside.call(this); },
        _moveHome() { api._moveHome.call(this); },
        _forgetKeptClock() { api._forgetKeptClock.call(this); },
        _syncKeptClock() { api._syncKeptClock.call(this); },
        _syncBarClock() {},
    };
    api._moveAside.call(page);
    assert.equal(page._home.parent, centerBox);
    assert.equal(page._home.index, 1);
    assert.equal(clock.parent, rightBox);
    assert.deepEqual(rightBox.children.map(child => child.name), ['other', 'clock', 'system']);
    assert.equal(page._movedAway, true);
    assert.deepEqual(events.slice(0, 2), ['close:center', 'remove:center']);
    api._moveHome.call(page);
    assert.equal(clock.parent, centerBox);
    assert.deepEqual(centerBox.children.map(child => child.name), ['before', 'clock', 'after']);
    assert.equal(page._home, null);
    assert.equal(spacerDestroys, 1);
    assert.deepEqual(events.slice(0, 4), ['close:center', 'remove:center', 'close:right', 'remove:right']);
    api._moveAside.call(page);
    rightBox.remove_child(clock);
    leftBox.add_child(clock);
    api._moveHome.call(page);
    assert.equal(clock.parent, leftBox);
    assert.ok(page._home, 'a yielded placement loses its restoration record before the owner forgets it');
    api._syncKeptClock.call(page);
    assert.equal(page._home, null, 'another parent forgets the restoration record even while Keep GNOME’s clock is on');
    assert.equal(clock.parent, leftBox);
    assert.ok(syncs >= 4);
    leftBox.remove_child(clock);
    centerBox.add_child(clock);
    api._moveAside.call(page);
    rightBox.remove_child(clock);
    centerBox.add_child(clock);
    reenter = true;
    api._syncKeptClock.call(page);
    assert.equal(clock.parent, centerBox, 'a clock-changed re-entry must not re-adopt a placement yielded to another extension');
    assert.equal(page._home, null);
    api.setControlCenterClock.call(page, true);
    assert.equal(clock.parent, centerBox, 'Control Center owns the bar clock and suppresses Keep GNOME’s clock');
    api.setControlCenterClock.call(page, false);
    assert.equal(clock.parent, rightBox, 'the native preference resumes after Control Center stops');
});
