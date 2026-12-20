// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// Regression tests for the final-upstream render coalescing and gentle history port (920330e, from 1ba509d).
// Controller and VoiceView import GI modules, so these tests load their production class bodies from data: URLs
// with only the module bindings needed at class-definition time stubbed. The methods under test are the real
// production methods, not copies in the test file; only the unheld render body and GNOME actors are harnessed.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = name => readFileSync(resolve(root, 'gnome-extension', name), 'utf8');

/** The production Controller, with imports removed and a deterministic clock for the warm-up methods. */
async function loadController() {
    const source = read('src/controller.js').replace(/^import .*$/gm, '');
    const stubs = 'const GLib = {get_monotonic_time: () => 1000000};\n';
    return import(`data:text/javascript;base64,${Buffer.from(stubs + source).toString('base64')}`);
}

/** The production VoiceView class body, without the unrelated module-scope GI registrations and helpers. */
async function loadVoiceView() {
    const source = read('src/voice.js');
    const start = source.indexOf('export const VoiceView = GObject.registerClass(');
    const end = source.indexOf('\nexport function openSignIn', start);
    assert.ok(start >= 0 && end > start, 'VoiceView class body is present');
    const body = source.slice(start, end).replace('export const VoiceView', 'const VoiceView');
    const stubs = `
const GObject = new Proxy({registerClass: (...args) => args[args.length - 1]}, {
    get: (target, key) => key in target ? target[key] : String(key),
});
const St = {Widget: class Widget {}};
const Clutter = {};
`;
    return import(`data:text/javascript;base64,${Buffer.from(stubs + body + '\nexport {VoiceView};').toString('base64')}`);
}

const {Controller} = await loadController();
const {VoiceView} = await loadVoiceView();

/** A class method's source, from its signature to its closing brace at class-body indent (4 spaces). */
function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end);
}

/**
 * Runs the real _renderOnce and the real held branch of _render. Only an unheld render's expensive GNOME body is
 * replaced by a recorder, so a missing production hold guard fails rather than being reproduced by the harness.
 */
function renderHarness() {
    const controller = Object.create(Controller.prototype);
    controller._destroying = false;
    controller._renderHeld = false;
    controller._renderWaits = false;
    const renders = [];
    controller._render = function (options = {}) {
        if (this._renderHeld) {
            Controller.prototype._render.call(this, options);
            return;
        }
        renders.push(options);
    };
    return {controller, renders};
}

/** Runs real _onHistory, real VoiceView.setHistory/history, and the production size-changed render condition. */
function historyHarness(before, after) {
    const {controller, renders} = renderHarness();
    const events = [];
    const voice = Object.create(VoiceView.prototype);
    voice._history = before;
    voice._chat = {
        visible: true,
        setItems(items) {
            events.push(['setItems', items]);
        },
    };
    Object.defineProperty(voice, 'preferredWidth', {value: 600});
    voice._syncEarlier = () => {};
    voice._syncChatButton = () => {};
    voice.emit = signal => {
        events.push([signal]);
        if (signal === 'size-changed' && controller._presentation === 'voice')
            controller._render();
    };
    controller._voice = voice;
    controller._daemon = {state: {chat: after}};
    controller._presentation = 'voice';
    controller._openWhenBack = false;
    const warm = [];
    controller._scheduleWarm = () => warm.push(controller._chatCold);
    controller._onHistory();
    return {controller, voice, renders, events, warm};
}

test('nested and repeated renders coalesce to one, with each outer change’s latest options', () => {
    const {controller, renders} = renderHarness();
    const changes = [];
    controller._renderOnce(() => {
        changes.push('outer');
        controller._render({answer: false});
        controller._renderOnce(() => {
            changes.push('inner');
            controller._render({answer: true});
            controller._render();
        });
        controller._render({answer: true});
    }, {answer: true});
    assert.deepEqual(changes, ['outer', 'inner'], 'a nested change runs inline');
    assert.deepEqual(renders, [{answer: true}], 'all held requests produce one render with the outer options');
    assert.equal(controller._renderHeld, false, 'the hold is released');

    // A later coalescing change gets its own options, rather than stale options or a stale wait flag.
    controller._renderOnce(() => controller._render(), {answer: false});
    assert.deepEqual(renders, [{answer: true}, {answer: false}]);
});

test('an exception preserves its identity, releases the hold, and still flushes a requested render', () => {
    const {controller, renders} = renderHarness();
    const error = new Error('change failed');
    let caught = null;
    try {
        controller._renderOnce(() => {
            controller._render({answer: true});
            throw error;
        }, {answer: true});
    } catch (thrown) {
        caught = thrown;
    }
    assert.strictEqual(caught, error, 'the original exception is not swallowed or replaced');
    assert.equal(controller._renderHeld, false, 'finally releases the hold');
    assert.deepEqual(renders, [{answer: true}], 'the requested render is flushed during release');

    controller._renderOnce(() => controller._render(), {answer: false});
    assert.deepEqual(renders, [{answer: true}, {answer: false}], 'the next change is not held by the failed one');
});

test('history growth is computed against the old view history before setHistory mutates it', () => {
    const before = [{role: 'user', text: 'question'}];
    const after = [...before, {role: 'assistant', text: 'answer'}];
    const {controller, voice, renders, events, warm} = historyHarness(before, after);
    assert.strictEqual(voice.history, after, 'the real VoiceView setter stored the new conversation');
    assert.deepEqual(renders, [{answer: true}], 'the size-changed render is gentle for growth');
    assert.deepEqual(warm, [true], 'history marks the chat cold before scheduling warm-up');
    assert.equal(controller._chatCold, true);
    assert.equal(events.filter(([name]) => name === 'size-changed').length, 1,
        'the real setter emitted the production render trigger once');
});

test('history replacement without growth stays ungentle', () => {
    const before = [{role: 'user', text: 'old question'}, {role: 'assistant', text: 'old answer'}];
    const after = [{role: 'user', text: 'new question'}, {role: 'assistant', text: 'new answer'}];
    const {renders, warm} = historyHarness(before, after);
    assert.deepEqual(renders, [{answer: false}], 'same-length replacement does not request a gentle answer morph');
    assert.deepEqual(warm, [true], 'warm-up is still scheduled for the changed conversation');

    const shrunk = historyHarness(before, before.slice(0, 1));
    assert.deepEqual(shrunk.renders, [{answer: false}], 'a shorter conversation is not growth either');
});

test('cold history alone schedules a warm-up, while clean history and pages do not', () => {
    const controller = Object.create(Controller.prototype);
    const calls = [];
    Object.assign(controller, {
        _hasOpened: true,
        _presentation: 'compact',
        _island: {mapped: true},
        _timeouts: new Map(),
        _expanded: {pages: []},
        _voiceBound: true,
        _chatCold: true,
        _daemon: {state: {chat: [{role: 'user', text: 'question'}]}},
    });
    controller._later = (name, delay, callback) => calls.push({name, delay, callback});
    controller._scheduleWarm();
    assert.equal(calls.length, 1, 'a cold conversation needs no cold page to schedule');
    assert.equal(calls[0].name, 'warm');
    assert.equal(calls[0].delay, 1500, 'the local close-delay and unlock timing are retained');
    assert.equal(typeof calls[0].callback, 'function');

    calls.length = 0;
    controller._chatCold = false;
    controller._scheduleWarm();
    assert.equal(calls.length, 0, 'no cold chat or page means no warm-up timer');
});

test('warm-up executes the real chat helper, measures it, and clears the cold state', () => {
    const controller = Object.create(Controller.prototype);
    const voice = Object.create(VoiceView.prototype);
    const items = [{role: 'user', text: 'question'}, {role: 'assistant', text: 'answer'}];
    const events = [];
    voice._history = [];
    voice._chat = {
        visible: false,
        setItems(value) {
            events.push(['setItems', value]);
        },
        naturalHeight(width, max) {
            events.push(['measure', width, max]);
            return 42;
        },
    };
    Object.defineProperty(voice, 'preferredWidth', {value: 600});
    voice._syncEarlier = () => {};
    voice._syncChatButton = () => {};
    voice.emit = () => {};
    const island = {
        mapped: true,
        warmView(view, shown) {
            events.push(['warmView', view === voice, shown]);
            return shown;
        },
    };
    const pending = [];
    Object.assign(controller, {
        _island: island,
        _expanded: {pages: []},
        _voice: voice,
        _voiceBound: true,
        _chatCold: true,
        _chatWarming: false,
        _daemon: {state: {chat: items}},
        _presentation: 'compact',
        _warmHeld: null,
        _mirrors: [],
        _peeks: [],
    });
    controller._later = (name, delay, callback) => pending.push({name, delay, callback});
    controller._scheduleWarm = () => {};
    controller._warmUp(false);
    assert.equal(voice._chat.visible, true, 'the first step shows only the conversation for layout');
    assert.equal(controller._chatCold, true, 'the second step still has to put it away');
    assert.equal(pending.length, 1);
    assert.equal(pending[0].delay, 60, 'the local warm-up step timing is retained');

    pending.shift().callback();
    assert.strictEqual(voice.history, items, 'the real history getter exposes the conversation laid out');
    assert.equal(voice._chat.visible, false, 'the second step hides the conversation again');
    assert.equal(controller._chatCold, false, 'the completed pass marks the chat warm');
    assert.equal(controller._chatWarming, false);
    assert.ok(events.some(([name, width, max]) => name === 'measure' && width === 600 && max === Infinity),
        'warmChat measures while the chat is still visible');
});

test('production wiring retains NotchFolk undo, new-chat, hover, and field initialization', () => {
    const controller = read('src/controller.js');
    for (const field of ['_renderHeld', '_renderWaits', '_chatCold', '_chatWarming'])
        assert.ok(controller.includes(`this.${field} = false;`), `${field} starts released/clean`);
    const onHistory = method(controller, '_onHistory() {');
    assert.match(onHistory, /const grew = this\._history\.length > this\._voice\.history\.length;/);
    assert.match(onHistory, /this\._renderOnce\(\(\) => this\._voice\.setHistory\(this\._history\), \{answer: grew\}\);/);
    assert.match(onHistory, /if \(this\._openWhenBack\)/, 'Undo still opens the restored conversation');
    const newChat = method(controller, '_newChat() {');
    assert.match(newChat, /this\._voice\.openChatForNew\(\);/, 'NotchFolk’s custom new-chat layout is retained');
    const openVoice = method(controller, '_openVoice({typing = false, byHover = false} = {}) {');
    assert.match(openVoice, /this\._voiceByHover = byHover;/, 'the local hover signature and state are retained');
    assert.match(openVoice, /this\._startTyping\('', \{focus: !byHover, byHover\}\);/,
        'the local hover focus behavior is retained');
    assert.match(openVoice, /this\._expanded\?\.resetPin\(\);/, 'the local pin reset is retained');
});
