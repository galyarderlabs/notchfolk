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
    const endAt = source.indexOf(end, start);
    assert.notEqual(endAt, -1, `${end} must exist after ${name}`);
    return source.slice(start, endAt);
};

test('the unlock lifts the greeting\'s note, so it greets again', () => {
    const unlock = block('_syncSessionMode() {', '    _syncFullscreen() {');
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
    assert.ok(said.includes('GLib.file_set_contents(marker, noted);'),
        'one greeting per arrival, and a rebuild of the island is not an arrival');
    const show = block('_showHello({force = false, tries = 0} = {}) {', '_helloMarker() {');
    assert.ok(show.includes('if (!force && this._helloSaid())'),
        'the note is read before the word is said');
    assert.ok(show.includes('this._markHelloSaid();'),
        'and written when it is');
});

test('the note belongs to the Shell that wrote it, not to the user\'s runtime directory', () => {
    const source = controller();
    assert.ok(source.includes("'/proc/self/stat'"),
        'the Shell\'s own start time changes at a login and not when the extension is rebuilt');
    const said = block('_helloSaid() {', '_markHelloSaid() {');
    assert.ok(said.includes('noted === shell'),
        'a note from another Shell is another arrival: /run/user lasts across a logout on a lingering machine');
});

test('an alert that kept the greeting off asks again when it goes', () => {
    const dismiss = block('_dismissAlert(showNext) {', '_shelveAlert() {');
    assert.ok(dismiss.includes("this._later('hello-show', HELLO_WAIT_MS, () => this._showHello());"),
        'the island is resting again: the word the alert held off is still owed');
    assert.ok(dismiss.includes('!this._helloSaid()'),
        'only for an arrival that has not been greeted yet');
    assert.ok(dismiss.includes('this._expanded'),
        'and only once the expanded island it renders against exists');
});

test('an arrival that lands on a busy island is greeted a moment later', () => {
    const show = block('_showHello({force = false, tries = 0} = {}) {', '_helloMarker() {');
    assert.ok(show.includes("this._later('hello-show', HELLO_RETRY_MS, () => this._showHello({force, tries: tries + 1}));"),
        'the note is already spent when the island is not greetable: the arrival must be looked for again');
    assert.ok(show.includes('tries < HELLO_RETRIES && !Main.sessionMode.isLocked'),
        'a few times, and never while the screen is locked, where the unlock asks next');
    assert.ok(controller().includes('const HELLO_RETRY_MS = 1000;') && controller().includes('const HELLO_RETRIES = 10;'),
        'and the retry is bounded: ten looks, a second apart, which is a slow login rather than a busy month');
});

test('the greeting\'s time starts when the word is painted, not when it is asked for', () => {
    const show = block('_showHello({force = false, tries = 0} = {}) {', '_helloMarker() {');
    assert.ok(show.includes('this._holdHello();'),
        'asking is not painting: at a login the three seconds ran out while the island was still being drawn');
    const hold = block('_holdHello(waited = 0) {', '_dismissHello() {');
    assert.ok(hold.includes('const painted = this._hello.mapped && this._hello.height > 0;'),
        'the word is on screen when it is mapped and has a size');
    assert.ok(hold.includes("this._later('hello', HELLO_MS, () => this._dismissHello());"),
        'and only then does its three seconds start');
    assert.ok(hold.includes('waited >= HELLO_PAINT_WAIT_MS'),
        'an island that never shows it lets the greeting go rather than waiting for ever');
    assert.ok(controller().includes('const HELLO_PAINT_WAIT_MS = 6000;'),
        'six seconds is a slow first frame, not a hidden island');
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

test('every greeting decision leaves a line in the journal', () => {
    const source = controller();
    assert.ok(source.includes('_helloLog(what) {'),
        'the Shell keeps it: nothing here can be seen from outside otherwise');
    for (const line of ['already said this arrival', 'island not ready', 'hello-greeting is off in Settings',
        'painted after', 'never painted in'])
        assert.ok(source.includes(line), `"${line}" must be said`);
});

test('the greeting is the island\'s first shape, drawn before the notch', () => {
    const first = block('_buildInitialIsland() {', '_buildIsland() {');
    assert.ok(first.includes('const greet = this._helloDue();'),
        'the one moment the island shows a first shape is where the greeting is decided');
    const word = first.indexOf('this._island.morph(hello, this._hello);');
    const notch = first.indexOf('this._island.morph(size, this._compact);');
    const addedView = first.indexOf('this._island.addView(this._hello);');
    assert.notEqual(addedView, -1, 'the greeting is added as a view');
    assert.notEqual(word, -1, 'the greeting morphs the island');
    assert.notEqual(notch, -1, 'the notch morphs the island');
    assert.ok(addedView < word,
        'the word is a view of the island before it can be the island\'s shape');
    assert.ok(word < notch,
        'and the notch comes after it: the word is the first scene, not a thing that lands on the notch');
    const greeting = first.slice(first.indexOf('if (greet) {'), notch);
    assert.ok(!greeting.includes('this._holdHello();'),
        'its three seconds do not start here: a load of several seconds would spend the greeting it delays');
    assert.ok(greeting.includes("this._later('hello-first', HELLO_FIRST_WAIT_MS, () => this._holdHello());"),
        'the only clock started here is the fallback, for a build that never finishes');

    const build = block('_buildIsland() {', '_connectAll() {');
    assert.ok(build.includes('if (view === this._hello && this._helloAdded)'),
        'the word is added to the island once: a second add would put it on top of itself');

    const all = block('_connectAll() {', '_pageMakers() {');
    assert.ok(all.includes("this._cancel('hello-first');") && all.includes('this._holdHello();'),
        'built: the word\'s time starts now, on an island that has finished being laid out');
    const due = block('_helloDue() {', '    _dismissHello() {');
    assert.ok(due.includes('!Main.sessionMode.isLocked') && due.includes("get_boolean('hello-greeting')"),
        'owed only when the switch is on and the screen is not locked');
});

test('the load is timed, so a greeting lost to it can be proved or cleared', () => {
    const source = controller();
    assert.ok(source.includes('this._loadBegan = GLib.get_monotonic_time();'),
        'the clock starts with the controller, before any page is imported');
    assert.ok(source.includes('this._helloLog(`the pages are built, ${this._sinceLoad()} ms after the load began`);'),
        'the end of the pages, in the log that can be read back');
    assert.ok(source.includes('this._helloLog(`ready, ${this._sinceLoad()} ms after the load began`);'),
        'and the end of the load');
    assert.ok(source.includes('if (held >= LOAD_SLOW_MS)'),
        'a step that holds the Shell is named, because the main loop is where a greeting goes missing');
    assert.ok(source.includes('const LOAD_SLOW_MS = 250;'));
    assert.ok(source.includes('this._helloLog(`session mode: ${locked ? \'locked\' : \'unlocked\'}`);'),
        'an unlock the Shell never announced is the one thing the log could not tell apart from a silent one');
});

test('the greeting logs where it can actually be read', () => {
    const source = controller();
    const log = block('_helloLog(what) {', '_helloDue() {');
    assert.ok(log.includes('console.log(`notchfolk: hello'), 'console.debug is dropped by GJS unless '
        + 'G_MESSAGES_DEBUG is set: the journal had nothing because of it');
    assert.ok(!log.includes('console.debug'),
        'and it must not come back');
    assert.ok(log.includes('hello.log') && log.includes('GLib.file_set_contents'),
        'a file too, because reading the journal needs the right command and this has cost four releases');
    assert.ok(source.includes("this._helloLog('unlocked: greeting re-armed');"),
        'the unlock says so, so a greeting that does not come can be asked why');
});
