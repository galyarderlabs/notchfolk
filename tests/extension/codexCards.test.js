// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const controller = read('src/controller.js');

function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

function agentHarness(provider, cards) {
    const calls = [];
    const posted = [];
    const voiceAsks = [];
    const page = {
        _askedAt: new Map(),
        _settings: {get_boolean: key => key === 'agent-asks-codex' ? cards : true},
        _notifications: {dnd: false},
        _alertsAllowed: true,
        _alertsOn: () => true,
        _agentWindow: () => null,
        _voiceOpen: provider === 'omp' || provider === 'hermes' || provider === 'vibe',
        _voice: {showAgentAsk: (request, answer) => voiceAsks.push({request, answer})},
        _botLook: {},
        _daemon: {call: (...args) => calls.push(args)},
        _post(alert) {
            posted.push(alert);
            return alert;
        },
    };
    const methods = runInNewContext(`({${method(controller, '_onAgentAsking(request) {')}})._onAgentAsking`, {
        ASKED_RECENTLY_MS: 60000,
        Alerts: {agentAsks: request => ({key: `agent-ask:${request.id}`, title: request.project})},
        global: {display: {focus_window: null}},
    });
    page._onAgentAsking = methods;
    return {calls, page, posted, voiceAsks};
}

const request = provider => ({id: `${provider}-1`, provider, session: 'session', project: 'project', tool: 'bash', input: 'true'});

test('Codex permission cards are additive, default on, visible with Codex alerts, and excluded from previews', async () => {
    const schema = read('schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
    const key = schema.match(/<key name="agent-asks-codex" type="b">([\s\S]*?)<\/key>/);
    assert.ok(key, 'agent-asks-codex is missing');
    assert.match(key[1], /<default>true<\/default>/);
    assert.match(key[1], /done shows either way/);
    assert.equal([...schema.matchAll(/<key name="([^"]+)"/g)].length, 218);

    const prefs = read('prefs.js');
    assert.ok(prefs.includes("switchRow(settings, 'agent-asks-codex', 'Codex permission cards'"));
    assert.ok(prefs.includes("settings.bind('agent-alerts-codex', cards, 'visible', Gio.SettingsBindFlags.GET)"));
    const {PREVIEWS, previewTarget} = await import(`../../gnome-extension/src/previewMap.js?codex=${Date.now()}`);
    assert.equal(Object.hasOwn(PREVIEWS, 'agent-asks-codex'), true);
    assert.equal(previewTarget('agent-asks-codex'), null);
    assert.ok(controller.includes("changed::agent-asks-codex"));
    assert.ok(controller.includes("alert.agent === 'codex' && !alert.answered"));
});

test('Codex asks use a card by default and return to Codex immediately when cards are off', () => {
    const enabled = agentHarness('codex', true);
    enabled.page._onAgentAsking(request('codex'));
    assert.equal(enabled.posted.length, 1);
    assert.equal(enabled.posted[0].agent, 'codex');
    assert.equal(enabled.calls.length, 0);

    const disabled = agentHarness('codex', false);
    disabled.page._onAgentAsking(request('codex'));
    assert.equal(disabled.posted.length, 0);
    assert.deepEqual(disabled.calls, [['agents', 'Resolve', 'codex-1', '']]);
});

test('other external providers and in-assistant approval flows keep their existing behavior', () => {
    for (const provider of ['claude', 'grok']) {
        const harness = agentHarness(provider, false);
        harness.page._onAgentAsking(request(provider));
        assert.equal(harness.posted.length, 1, provider);
        assert.equal(harness.posted[0].agent, provider);
        assert.equal(harness.calls.length, 0, provider);
    }
    for (const provider of ['omp', 'hermes', 'vibe']) {
        const harness = agentHarness(provider, false);
        harness.page._onAgentAsking(request(provider));
        assert.equal(harness.voiceAsks.length, 1, provider);
        assert.equal(harness.posted.length, 0, provider);
        assert.equal(harness.calls.length, 0, provider);
    }
});

test('done alerts do not depend on the Codex permission-card switch', () => {
    const onAgentEvent = method(controller, '_onAgentEvent(event) {');
    const showAgentEvent = method(controller, '_showAgentEvent(event) {');
    assert.doesNotMatch(onAgentEvent, /agent-asks-codex/);
    assert.doesNotMatch(showAgentEvent, /agent-asks-codex/);
    const events = [];
    const show = runInNewContext(`({${onAgentEvent}})._onAgentEvent`, {});
    show.call({
        _alertsOn: () => true,
        _notifications: {dnd: false},
        _showAgentEvent: event => events.push(event),
        _later: () => assert.fail('a done alert needs no permission-settle timer'),
    }, {kind: 'done', provider: 'codex', session: 'session'});
    assert.equal(events.length, 1);
    assert.equal(events[0].kind, 'done');
});

test('turning cards off returns only unanswered Codex asks, shown or queued, exactly once', () => {
    const methods = runInNewContext(`({${method(controller, '_takeBackAsks(matches) {')}, ${method(controller, '_withdrawAlert(key) {')}})`, {});
    const resolved = [];
    const ask = (key, agent, answered = false) => ({
        key, agent, answered,
        onDismissed: () => resolved.push(key),
    });
    const codexShown = ask('codex-shown', 'codex');
    const claude = ask('claude', 'claude');
    const codexAnswered = ask('codex-answered', 'codex', true);
    const codexQueued = ask('codex-queued', 'codex');
    const page = {
        _alert: codexShown,
        _queue: [claude, codexAnswered, codexQueued],
        _dismissAlert() { this._alert = null; },
        ...methods,
    };
    page._takeBackAsks(alert => alert.agent === 'codex' && !alert.answered);
    assert.deepEqual(resolved, ['codex-shown', 'codex-queued']);
    assert.equal(page._alert, null);
    assert.deepEqual(page._queue, [claude, codexAnswered]);
    assert.equal(codexShown.answered, true);

    page._takeBackAsks(alert => alert.agent === 'codex' && !alert.answered);
    assert.deepEqual(resolved, ['codex-shown', 'codex-queued'], 'removed asks cannot be returned twice');
});

test('passing asks to a focused agent window keeps its existing behavior through the shared helper', () => {
    const methods = runInNewContext(`({${method(controller, '_takeBackAsks(matches) {')}, ${method(controller, '_withdrawAlert(key) {')}, ${method(controller, '_passToAgentWindow(focus) {')}})`, {});
    const focus = {};
    const resolved = [];
    const first = {key: 'first', agentWindow: focus, onDismissed: () => resolved.push('first')};
    const other = {key: 'other', agentWindow: {}, onDismissed: () => resolved.push('other')};
    const page = {
        _alert: null,
        _queue: [first, other],
        _dismissAlert() {},
        ...methods,
    };
    page._passToAgentWindow(focus);
    assert.deepEqual(resolved, ['first']);
    assert.deepEqual(page._queue, [other]);
    page._passToAgentWindow(null);
    assert.deepEqual(resolved, ['first']);
});
