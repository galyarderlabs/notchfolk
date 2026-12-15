// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The greeting's occasion. It is said once per arrival at the desktop — a login,
// or a lock and unlock — and not on every rebuild of the island. The extension
// declares `unlock-dialog` in its session modes, so GNOME keeps it running while
// the screen is locked: nothing reloads it at an unlock, which is how a note
// written once at login kept the word from ever coming back.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const controller = () => readFileSync(resolve(root, 'gnome-extension/src/controller.js'), 'utf8');
const block = (name, end) => {
    const source = controller();
    const start = source.indexOf(name);
    assert.notEqual(start, -1, `${name} must exist`);
    return source.slice(start, source.indexOf(end, start));
};

test('the unlock lifts the greeting\'s note, so it greets again', () => {
    const unlock = block('_syncSessionMode() {', '}_syncFullscreen');
    assert.ok(unlock.includes('this._forgetHelloSaid();'),
        'a lock and unlock is an arrival at the desktop: the note has to go');
    assert.ok(unlock.includes('this._dismissHello();'),
        'a word the lock caught still on screen is put away: the greeting only opens a resting island');
    assert.ok(unlock.includes("this._later('hello-show', HELLO_WAIT_MS, () => this._showHello());"),
        'and the word is said once the island is up again, not into a locked screen');
});

test('lifting the note lifts the load\'s own flag with it', () => {
    const forget = block('_forgetHelloSaid() {', '_dismissHello');
    assert.ok(forget.includes('this._helloPending = true;'),
        'a session without a runtime directory must behave the same');
    assert.ok(forget.includes('GLib.unlink(marker);'),
        'and the file is what a later `_helloSaid` reads');
});

test('the note is still written, so a rebuild does not repeat the word', () => {
    const said = block('_markHelloSaid() {', '_forgetHelloSaid');
    assert.ok(said.includes('GLib.file_set_contents(marker, \'1\');'),
        'one greeting per arrival, and a rebuild of the island is not an arrival');
    const show = block('_showHello({force = false, tries = 0} = {}) {', '_helloMarker() {');
    assert.ok(show.includes('if (!force && this._helloSaid())'),
        'the note is read before the word is said');
    assert.ok(show.includes('this._markHelloSaid();'),
        'and written when it is');
});

test('an arrival that lands on a busy island is greeted a moment later', () => {
    const show = block('_showHello({force = false, tries = 0} = {}) {', '_helloMarker() {');
    assert.ok(show.includes("this._later('hello-show', HELLO_RETRY_MS, () => this._showHello({force, tries: tries + 1}));"),
        'the note is already spent when the island is not greetable: the arrival must be looked for again');
    assert.ok(show.includes('tries < HELLO_RETRIES && !Main.sessionMode.isLocked'),
        'a few times, and never while the screen is locked, where the unlock asks next');
    assert.ok(show.includes('const HELLO_RETRY_MS = 800;') || controller().includes('const HELLO_RETRY_MS = 800;'),
        'and the retry is a bounded, short one');
});

test('Settings\' Show button still asks for it regardless of the note', () => {
    const source = controller();
    assert.ok(source.includes("this._settings.connect('changed::hello-preview', () => this._showHello({force: true}))"),
        'Show is a request, not an arrival: it must not be spent by the note');
});

test('the greeting runs on the lock screen too, which is why the note is lifted by hand', () => {
    const metadata = JSON.parse(readFileSync(resolve(root, 'gnome-extension/metadata.json'), 'utf8'));
    assert.deepEqual(metadata['session-modes'], ['user', 'unlock-dialog'],
        'with unlock-dialog the extension is not disabled at a lock, so no load happens at an unlock');
});
