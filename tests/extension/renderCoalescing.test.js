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

/** The production Controller, with imports removed and deterministic GNOME/context boundaries. */
async function loadController() {
    const source = read('src/controller.js').replace(/^import .*$/gm, '');
    const stubs = `
const GLib = {get_monotonic_time: () => 1000000};
const global = {display: {focus_window: null}};
// Keep the real async _listen/_warm at their first await; _openVoice's synchronous part is what these tests exercise.
const voiceContext = () => new Promise(() => {});
const Format = {answerPlain: text => text};
const GREETING = 'How can I help?';
`;
    const moduleSource = stubs + source + '\nexport {global as __global};';
    return import(`data:text/javascript;base64,${Buffer.from(moduleSource).toString('base64')}`);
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

const {Controller, __global: shellGlobal} = await loadController();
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

/**
 * Executes the real _openVoice body and its real _dismissHello/_listen/_startTyping callees. GNOME actors and the
 * layout body of _render are harnessed; the render stub preserves the presentation change needed by the production
 * size-changed guard. With immediate=true, the identical body runs with _renderOnce reduced to change(), providing
 * the pre-coalescing post-state comparison without maintaining a second copy of the method.
 */
function openVoiceHarness({voiceBound = true, typing = false, byHover = false, hasHistory = false,
    helloWanted = false, immediate = false} = {}) {
    const controller = Object.create(Controller.prototype);
    const events = [];
    const renders = [];
    const calls = {
        renderOnce: 0, cancel: [], resetPin: 0, shelveAnswer: 0, closeChat: 0, setHistory: [], openChat: 0,
        warm: 0, listenOptions: [], startTypingRequest: [], startTyping: [], setState: [], keyboard: [],
        later: [], daemon: [],
    };
    const history = hasHistory ? [{role: 'user', text: 'question'}] : [];
    const assistant = {turn: 7, step: 3, phase: 'idle', card: {id: 'card'}};
    const target = {id: 'focus'};
    shellGlobal.display.focus_window = target;
    let skippedSignals = 0;
    const record = (name, details = {}) => events.push({
        name, held: controller._renderHeld, waits: controller._renderWaits, renderCount: renders.length,
        presentation: controller._presentation, byHover: controller._voiceByHover, keyboard: controller._keyboard,
        ...details,
    });
    const voice = {
        chatOpen: false, history: [], followUp: 'old', greeting: 'old', provider: '', micWaiting: true,
        typing: false, phase: 'idle', exchange: {reply: ''},
    };
    Object.assign(controller, {
        _destroying: false, _renderHeld: false, _renderWaits: false, _voiceBound: voiceBound,
        _presentation: 'compact', _helloWanted: helloWanted, _expandWanted: true, _alert: null,
        _voiceAfter: ['old'], _voiceTarget: null, _voiceOpen: false, _voiceByHover: false,
        _voiceInBackground: true, _voiceTurn: 0, _voiceStep: 0, _autoListens: 5, _voice: voice,
        _daemon: {state: {assistant, chat: history}, call: (...args) => {
            calls.daemon.push(args);
            record('daemon', {args});
        }},
        _expanded: {resetPin: () => {
            calls.resetPin++;
            record('resetPin');
        }},
        _installedApps: {names: ['app']}, _notifications: {}, _selectedIn: null,
        _settings: {get_string: key => key === 'voice-provider' ? 'test-provider' : ''},
        _listenSent: false, _listenRequest: 0, _askedTyped: false, _keyboard: false,
    });
    controller._cancel = name => {
        calls.cancel.push(name);
        record('cancel', {name});
    };
    controller._shelveAnswer = () => {
        calls.shelveAnswer++;
        record('shelveAnswer');
    };
    controller._warm = () => {
        calls.warm++;
        record('warm');
    };
    controller._setKeyboard = enabled => {
        controller._keyboard = enabled;
        calls.keyboard.push(enabled);
        record('keyboard', {enabled});
    };
    controller._later = (name, delay) => {
        calls.later.push({name, delay});
        record('later', {name, delay});
    };
    voice.closeChat = () => {
        calls.closeChat++;
        voice.chatOpen = false;
        record('closeChat');
    };
    voice.setHistory = items => {
        calls.setHistory.push(items);
        voice.history = items;
        record('setHistory', {length: items.length});
        if (voice.chatOpen)
            voice.emit('size-changed');
    };
    voice.openChat = () => {
        calls.openChat++;
        voice.chatOpen = true;
        record('openChat');
        voice.emit('size-changed');
    };
    voice.startTyping = (initial, card, options) => {
        calls.startTyping.push({initial, card, options});
        voice.typing = true;
        record('startTyping', {initial, options});
    };
    voice.setState = state => {
        calls.setState.push(state);
        Object.assign(voice, state);
        record('setState', {state});
    };
    voice.emit = signal => {
        const guarded = signal === 'size-changed' && controller._presentation === 'voice';
        if (signal === 'size-changed' && !guarded)
            skippedSignals++;
        record('signal', {signal, guarded});
        if (guarded)
            controller._render();
    };
    controller._render = function (options = {}) {
        if (this._renderHeld) {
            Controller.prototype._render.call(this, options);
            record('render:held', {options});
            return;
        }
        const before = this._presentation;
        this._presentation = this._voiceOpen ? 'voice'
            : this._expandWanted ? 'expanded' : this._helloWanted ? 'hello' : this._alert ? 'peek' : 'compact';
        renders.push({options, before, after: this._presentation});
        record('render:unheld', {options, before, after: this._presentation});
    };
    const listen = Controller.prototype._listen;
    controller._listen = function (options) {
        calls.listenOptions.push(options);
        record('listen:request', {options});
        return listen.call(this, options);
    };
    const startTyping = Controller.prototype._startTyping;
    controller._startTyping = function (initial, options) {
        calls.startTypingRequest.push({initial, options});
        record('startTyping:request', {initial, options});
        return startTyping.call(this, initial, options);
    };
    const renderOnce = Controller.prototype._renderOnce;
    controller._renderOnce = function (change, options) {
        calls.renderOnce++;
        if (immediate) {
            change();
            return;
        }
        return renderOnce.call(this, change, options);
    };
    controller._openVoice({typing, byHover});
    const state = () => ({
        voiceOpen: controller._voiceOpen, voiceByHover: controller._voiceByHover,
        voiceInBackground: controller._voiceInBackground, voiceTurn: controller._voiceTurn,
        voiceStep: controller._voiceStep, autoListens: controller._autoListens,
        expandWanted: controller._expandWanted, helloWanted: controller._helloWanted,
        voiceAfter: controller._voiceAfter, voiceTarget: controller._voiceTarget,
        presentation: controller._presentation, keyboard: controller._keyboard,
        listenRequest: controller._listenRequest, listenSent: controller._listenSent,
        askedTyped: controller._askedTyped,
        voice: {
            chatOpen: voice.chatOpen, history: voice.history, followUp: voice.followUp, greeting: voice.greeting,
            provider: voice.provider, micWaiting: voice.micWaiting, typing: voice.typing, phase: voice.phase,
        },
        calls: {
            cancel: calls.cancel, resetPin: calls.resetPin, shelveAnswer: calls.shelveAnswer,
            closeChat: calls.closeChat, setHistory: calls.setHistory, openChat: calls.openChat, warm: calls.warm,
            listenOptions: calls.listenOptions, startTypingRequest: calls.startTypingRequest,
            startTyping: calls.startTyping, setState: calls.setState, keyboard: calls.keyboard,
            later: calls.later, daemon: calls.daemon,
        },
    });
    return {controller, voice, renders, events, calls, state, get skippedSignals() { return skippedSignals; }};
}

test('_openVoice keeps the voiceBound guard outside the coalescing hold', () => {
    const harness = openVoiceHarness({voiceBound: false, typing: true, byHover: true, hasHistory: true, helloWanted: true});
    assert.equal(harness.calls.renderOnce, 0, 'a disabled assistant never enters _renderOnce');
    assert.equal(harness.renders.length, 0);
    assert.equal(harness.controller._voiceOpen, false);
    assert.equal(harness.controller._helloWanted, true, 'even hello dismissal is untouched');
    assert.equal(harness.controller._expandWanted, true);
    assert.equal(harness.calls.cancel.length, 0);
    assert.equal(harness.calls.resetPin, 0);
    assert.equal(harness.voice.typing, false);
});

test('_openVoice flushes once with equivalent post-state across typing, hover, and history branches', () => {
    for (const typing of [false, true]) {
        for (const byHover of [false, true]) {
            for (const hasHistory of [false, true]) {
                const options = {typing, byHover, hasHistory};
                const label = `typing=${typing}, byHover=${byHover}, history=${hasHistory}`;
                const wrapped = openVoiceHarness(options);
                const direct = openVoiceHarness({...options, immediate: true});
                assert.equal(wrapped.calls.renderOnce, 1, label);
                assert.equal(wrapped.renders.length, 1, `${label}: exactly one synchronous flush`);
                assert.deepEqual(wrapped.renders[0].options, {}, `${label}: default options lose nothing`);
                assert.equal(wrapped.controller._renderHeld, false, label);
                assert.equal(direct.renders.length, hasHistory ? 2 : 1,
                    `${label}: the immediate-render comparison exposes the coalesced render`);
                assert.deepEqual(wrapped.state(), direct.state(), `${label}: post-state is equivalent`);

                assert.equal(wrapped.controller._voiceOpen, true, label);
                assert.equal(wrapped.controller._voiceInBackground, false, label);
                assert.equal(wrapped.controller._expandWanted, false, label);
                assert.equal(wrapped.controller._voiceTurn, 7, label);
                assert.equal(wrapped.controller._voiceStep, 3, label);
                assert.equal(wrapped.controller._autoListens, 0, label);
                assert.deepEqual(wrapped.controller._voiceAfter, [], label);
                assert.deepEqual(wrapped.controller._voiceTarget, {id: 'focus'}, label);
                assert.equal(wrapped.calls.resetPin, 1, label);
                assert.equal(wrapped.calls.shelveAnswer, 1, label);
                assert.equal(wrapped.calls.closeChat, 1, label);
                assert.deepEqual(wrapped.calls.cancel.slice(0, 3), ['voice-after', 'expand', 'collapse'], label);
                assert.equal(wrapped.calls.warm, typing ? 1 : 0, label);
                assert.equal(wrapped.calls.listenOptions.length, typing ? 0 : 1, label);
                assert.equal(wrapped.calls.startTypingRequest.length, typing ? 1 : 0, label);
                assert.equal(wrapped.calls.startTyping.length, typing ? 1 : 0, label);
                assert.equal(wrapped.calls.setState.length, typing ? 0 : 1, label);
                assert.equal(wrapped.calls.setHistory.length, hasHistory ? 1 : 0, label);
                assert.equal(wrapped.calls.openChat, hasHistory ? 1 : 0, label);
                if (typing) {
                    assert.deepEqual(wrapped.calls.startTypingRequest[0], {
                        initial: '', options: {focus: !byHover, byHover},
                    }, `${label}: the local typing arguments are verbatim`);
                    assert.equal(wrapped.controller._voiceByHover, byHover, label);
                    assert.deepEqual(wrapped.calls.keyboard, byHover ? [] : [true], label);
                } else {
                    assert.deepEqual(wrapped.calls.listenOptions[0], {greet: true}, label);
                    assert.equal(wrapped.calls.setState[0].phase, 'listening', label);
                    assert.equal(wrapped.controller._voiceByHover, false,
                        `${label}: the real _listen still clears hover`);
                    assert.deepEqual(wrapped.calls.keyboard, [true], label);
                }
            }
        }
    }
});

test('_openVoice keeps hover and keyboard side effects immediate before the synchronous flush', () => {
    for (const typing of [false, true]) {
        for (const byHover of [false, true]) {
            const label = `typing=${typing}, byHover=${byHover}`;
            const harness = openVoiceHarness({typing, byHover});
            const flushIndex = harness.events.findIndex(event => event.name === 'render:unheld');
            assert.ok(flushIndex > 0, label);
            assert.equal(flushIndex, harness.events.length - 1, `${label}: the flush finishes within the call`);
            assert.equal(harness.renders.length, 1, label);
            const close = harness.events.find(event => event.name === 'closeChat');
            assert.equal(close.byHover, byHover, `${label}: _openVoice's hover assignment is already visible`);
            assert.equal(close.held, true, label);
            assert.equal(close.renderCount, 0, `${label}: no side effect waits for the flush`);
            const keyboard = harness.events.filter(event => event.name === 'keyboard');
            assert.equal(keyboard.length, typing && byHover ? 0 : 1, label);
            for (const event of keyboard) {
                assert.ok(harness.events.indexOf(event) < flushIndex, label);
                assert.equal(event.held, true, `${label}: keyboard is immediate, not a deferred render`);
                assert.equal(event.renderCount, 0, label);
                assert.equal(event.enabled, true, label);
            }
            assert.equal(harness.events[flushIndex].held, false, label);
            if (typing) {
                const request = harness.events.find(event => event.name === 'startTyping:request');
                assert.equal(request.byHover, byHover, label);
                assert.equal(request.held, true, label);
                assert.deepEqual(harness.calls.startTypingRequest[0].options, {focus: !byHover, byHover}, label);
                assert.equal(harness.controller._voiceByHover, byHover, label);
            } else {
                const request = harness.events.find(event => event.name === 'listen:request');
                const state = harness.events.find(event => event.name === 'setState');
                assert.equal(request.byHover, byHover, `${label}: hover is set before entering _listen`);
                assert.equal(state.byHover, false, `${label}: the real _listen assignment is unchanged`);
                assert.equal(harness.controller._voiceByHover, false, label);
            }
        }
    }
});

test('_openVoice coalesces nested renders when mid-hold size-changed is guarded', () => {
    const options = {typing: true, byHover: true, hasHistory: true, helloWanted: true};
    const wrapped = openVoiceHarness(options);
    const direct = openVoiceHarness({...options, immediate: true});
    assert.equal(wrapped.events.filter(event => event.name === 'render:held').length, 2,
        'hello dismissal and typing both request a render during the same hold');
    const open = wrapped.events.find(event => event.name === 'openChat');
    assert.equal(open.held, true);
    assert.equal(open.presentation, 'compact', 'no held render has advanced _presentation to voice yet');
    assert.equal(open.waits, true, 'the earlier direct render already guarantees a flush');
    assert.equal(open.renderCount, 0);
    const signal = wrapped.events.find(event => event.name === 'signal');
    assert.equal(signal.signal, 'size-changed');
    assert.equal(signal.guarded, false, 'the production presentation guard skips openChat’s render');
    assert.equal(wrapped.skippedSignals, 1);
    assert.equal(wrapped.renders.length, 1, '_renderWaits still flushes exactly once after the callback');
    assert.deepEqual(wrapped.renders[0].options, {});
    assert.equal(wrapped.renders[0].after, 'voice');
    assert.ok(direct.renders.length > wrapped.renders.length,
        'immediate execution renders hello, typing, and openChat separately');
    assert.deepEqual(wrapped.state(), direct.state(), 'coalescing does not change the resulting state');
});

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
