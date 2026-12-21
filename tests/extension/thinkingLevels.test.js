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
const schema = read('schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');

const providers = [
    ['agy', 'voice-agy-thinking', 'agy_thinking'],
    ['claude', 'voice-claude-thinking', 'claude_thinking'],
    ['codex', 'voice-codex-thinking', 'codex_thinking'],
    ['grok', 'voice-grok-thinking', 'grok_thinking'],
    ['hermes', 'voice-hermes-thinking', 'hermes_thinking'],
    ['openai-compatible', 'voice-openai-thinking', 'openai_thinking'],
    ['oh-my-pi', 'voice-omp-thinking', 'omp_thinking'],
    ['opencode', 'voice-opencode-thinking', 'opencode_thinking'],
    ['vibe', 'voice-vibe-thinking', 'vibe_thinking'],
];

test('each provider has an independent Medium thinking setting with an explicit Provider default', () => {
    for (const [, key] of providers) {
        const match = schema.match(new RegExp(`<key name="${key}" type="s">([\\s\\S]*?)</key>`));
        assert.ok(match, `${key} is missing from the schema`);
        assert.match(match[1], /<default>'medium'<\/default>/, `${key} must default to medium`);
        assert.match(match[1], /empty means Provider default/, `${key} must document the empty value`);
    }
});

test('aiSettings emits every thinking choice without changing existing AI settings', () => {
    const start = voice.indexOf('export function aiSettings(settings) {');
    const end = voice.indexOf('\n}', start);
    assert.ok(start >= 0 && end > start, 'aiSettings cannot be read');
    const source = voice.slice(start, end + 2).replace('export function', 'function');
    const aiSettings = new Function(`${source}\nreturn aiSettings;`)();
    const values = new Map([
        ['voice-provider', 'vibe'],
        ['voice-vibe-model', 'devstral-2'],
        ['voice-custom-instructions', 'Be concise'],
    ]);
    for (const [id, key] of providers)
        values.set(key, id === 'vibe' ? '' : `level-${id}`);
    const settings = {get_string: key => values.get(key) ?? ''};
    const result = aiSettings(settings);
    assert.equal(result.provider, 'vibe');
    assert.equal(result.vibe_model, 'devstral-2');
    assert.equal(result.custom_instructions, 'Be concise');
    for (const [id, , field] of providers)
        assert.equal(result[field], id === 'vibe' ? '' : `level-${id}`, `${field} was not emitted accurately`);
});

test('provider metadata connects each AI to its thinking setting', () => {
    const start = prefs.indexOf('const AI_PROVIDERS = [');
    const end = prefs.indexOf('\n];', start);
    assert.ok(start >= 0 && end > start, 'AI_PROVIDERS cannot be read');
    const metadata = prefs.slice(start, end);
    for (const [id, key] of providers) {
        const entryStart = metadata.indexOf(`{id: '${id}'`);
        assert.ok(entryStart >= 0, `${id} is missing from AI_PROVIDERS`);
        const next = metadata.indexOf('\n    {id:', entryStart + 1);
        const entry = metadata.slice(entryStart, next < 0 ? metadata.length : next);
        assert.match(entry, new RegExp(`thinkingKey: '${key}'`), `${id} has no thinkingKey`);
    }
});
