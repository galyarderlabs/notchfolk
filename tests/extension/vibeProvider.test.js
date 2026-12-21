// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = name => readFileSync(resolve(root, 'gnome-extension', name), 'utf8');
const prefs = read('prefs.js');
const voice = read('src/voice.js');
const controller = read('src/controller.js');
const alerts = read('src/alerts.js');
const schema = read('schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');

function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end);
}

test('Vibe has a Settings provider, model key, and sign-in detection', () => {
    const key = schema.match(/<key name="voice-vibe-model" type="s">([\s\S]*?)<\/key>/);
    assert.ok(key, 'voice-vibe-model is missing from the schema');
    assert.match(key[1], /<default>''<\/default>/);
    const opencode = prefs.indexOf("{id: 'opencode'");
    const vibe = prefs.indexOf("{id: 'vibe'");
    const agy = prefs.indexOf("{id: 'agy'");
    assert.ok(opencode >= 0 && opencode < vibe && vibe < agy,
        'Vibe belongs between opencode and Antigravity in automatic provider order');
    const entry = prefs.slice(vibe, prefs.indexOf('},', vibe));
    assert.match(entry, /name: 'Mistral Vibe'/);
    assert.match(entry, /command: 'vibe-acp'/);
    assert.match(entry, /modelKey: 'voice-vibe-model'/);
    assert.match(prefs, /case 'vibe':/);
});

test('Vibe sign-in and model settings reach the daemon', () => {
    assert.match(voice, /vibe: \['vibe-acp', '--setup'\]/);
    assert.match(voice, /vibe_model: settings\.get_string\('voice-vibe-model'\)/);
});

test('Vibe approvals use Notchfolk’s in-assistant path', () => {
    assert.match(method(controller, '_alertsOn(provider) {'), /provider === 'vibe'/);
    assert.match(method(controller, '_onAgentAsking(request) {'),
        /const inside = .*provider === 'vibe'/);
});

test('Vibe alerts have their own name and Notchfolk’s generic icon and tone', () => {
    assert.match(alerts, /const AGENT_NAMES = \{[^}]*vibe: 'Mistral Vibe'/);
    assert.match(alerts, /const AGENT_APPS = \{[^}]*vibe: 'Mistral Vibe'/);
    const switched = alerts.slice(alerts.indexOf('export function modelSwitched'));
    assert.match(switched, /vibe: 'Mistral Vibe'/);
    assert.match(alerts, /const agentIcon = provider => provider === 'vibe' \? 'notchfolk-sparkle-symbolic'/);
    assert.match(alerts, /const agentTone = provider => provider === 'vibe' \? 'neutral'/);
});
