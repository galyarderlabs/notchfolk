// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// A screenshot alert (`captureTaken` in alerts.js) stays on screen for its 4500 ms. The controller asks its
// `fresh` on EVERY privacy change (`_syncSharing`), and `_showAlert` restarts the timer each time it is handed a
// new object: rebuilding the alert for a change that did not affect it (the camera, the microphone) would restart
// its timer and keep a screenshot alert up far past its time. So `fresh` returns the SAME object while sharing is
// unchanged, and a new one only as sharing comes or goes (the thumbnail leaves and returns), as the other alerts
// do.
//
// alerts.js imports gi://, which node cannot load, so its source is read, the import lines are replaced by stubs
// for the bindings it names, and the result is imported as a data: URL. Only `captureTaken` is called, which uses
// just Gio.FileIcon; should a future module-scope use of an import ever break the load, the stubs below are where
// to answer it.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** alerts.js as a node-loadable module: its import lines replaced by stubs. */
async function loadAlerts() {
    const source = readFileSync(resolve(root, 'gnome-extension/src/alerts.js'), 'utf8');
    const stubs = `
const GLib = {};
const Gio = {FileIcon: class FileIcon { constructor({file}) { this.file = file; } }};
const Format = {};
const Playback = {};
const notificationIcon = () => null;
const plainBody = () => '';
const Theme = {};
const LOW_BATTERY = 20;
const deviceIcon = () => null;
`;
    const body = source.replace(/^import .*$/gm, '');
    return import(`data:text/javascript;charset=utf-8,${encodeURIComponent(stubs + body)}`);
}

test('a capture alert is the same object while sharing is unchanged', async () => {
    const {captureTaken} = await loadAlerts();
    const alert = captureTaken({path: '/tmp/shot.png'}, false);
    assert.ok(alert.gicon, 'not shared: the thumbnail shows');
    // A privacy change that leaves sharing alone (camera, microphone): the same alert, so its timer is not restarted.
    assert.strictEqual(alert.fresh(false), alert, 'unchanged sharing must return the same alert object');
    assert.strictEqual(alert.fresh(false), alert, 'repeated unchanged sharing still returns the same object');
});

test('a capture alert is rebuilt as sharing comes and goes', async () => {
    const {captureTaken} = await loadAlerts();
    const alert = captureTaken({path: '/tmp/shot.png'}, false);
    const shared = alert.fresh(true);
    assert.notStrictEqual(shared, alert, 'sharing starting rebuilds the alert');
    assert.strictEqual(shared.gicon, null, 'shared: the thumbnail stays out of the island');
    assert.strictEqual(shared.fresh(true), shared, 'still shared: the same object');
    const unshared = shared.fresh(false);
    assert.notStrictEqual(unshared, shared, 'sharing ending rebuilds the alert');
    assert.ok(unshared.gicon, 'not shared again: the thumbnail returns');
    assert.strictEqual(unshared.fresh(false), unshared, 'unchanged again: the same object');
});

test('a capture alert first built while shared shows no thumbnail', async () => {
    const {captureTaken} = await loadAlerts();
    const alert = captureTaken({path: '/tmp/shot.png'}, true);
    assert.strictEqual(alert.gicon, null, 'built while shared: no thumbnail');
    assert.strictEqual(alert.fresh(true), alert, 'still shared: the same object');
    assert.ok(alert.fresh(false).gicon, 'sharing ending: the thumbnail appears');
});
