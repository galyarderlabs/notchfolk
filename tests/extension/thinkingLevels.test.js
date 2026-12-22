// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

import {thinkingModel} from '../../gnome-extension/src/thinking.js';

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
    values.set('voice-vibe-thinking', 'high');
    assert.equal(aiSettings(settings).vibe_thinking, 'high');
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

test('Hermes emits its optional route provider without changing the thinking contract', () => {
    assert.match(schema, /<key name="voice-hermes-provider" type="s">/);
    assert.match(voice, /hermes_provider: settings\.get_string\('voice-hermes-provider'\)/);
    assert.match(prefs, /const hermesProvider = new Adw\.ComboRow\(\{title: 'Hermes provider'/);
});

test('OpenAI-compatible thinking stays hidden without a verified endpoint contract', () => {
    const catalog = {
        default: 'vendor/reasoning',
        models: [{id: 'vendor/reasoning', name: 'vendor/reasoning', thinking_levels: ['low', 'high']}],
    };
    assert.equal(thinkingModel('openai-compatible', catalog, ''), null);
    assert.equal(thinkingModel('openai-compatible', catalog, 'vendor/reasoning'), null);
    assert.equal(thinkingModel('vibe', catalog, ''), catalog.models[0]);
    assert.equal(thinkingModel('vibe', catalog, 'vendor/reasoning'), catalog.models[0]);
});

test('Settings has one capability-driven Thinking level row directly below Model', () => {
    assert.match(prefs, /import \{catalogModels, hermesModels, hermesProviders, hermesThinkingModel, thinkingChoices, thinkingModel\} from '\.\/src\/thinking\.js';/);
    assert.match(prefs, /const thinking = new Adw\.ComboRow\(\{title: 'Thinking level'/);
    assert.match(prefs, /const options = \[provider, hermesProvider, model, thinking, modelId/);
    assert.match(prefs, /const capabilities = thinkingModel\(current\.id, entry, value, hermesProviderValue\)/);
    assert.match(prefs, /thinking\.visible = thinkingOptions\.length > 0/);
    assert.match(prefs, /catalog\.connect\(syncModel\)/);
    assert.match(prefs, /Provider default is being used; your saved level is unavailable for this model/);
    assert.match(prefs, /Applies to new conversations/);
    assert.match(prefs, /if \(thinkingOptions\.length\) \{\s*thinking\.model/);
});

test('choosing a Hermes route also chooses a model on that route', () => {
    const start = prefs.indexOf("hermesProvider.connect('notify::selected'");
    const end = prefs.indexOf('\n        });', start);
    assert.ok(start >= 0 && end > start, 'the Hermes provider handler is missing');
    const handler = prefs.slice(start, end);
    assert.match(handler, /if \(syncing\)\s*return;/);
    assert.match(handler, /hermesModels\(entry, value\)/);
    assert.match(handler, /settings\.set_string\('voice-hermes-model'/);
    assert.match(prefs, /hermesProviderValue \? \[\] : \[\['', def\]\]/);
});

test('rebuilding the Thinking level row cannot accidentally write its setting', () => {
    const start = prefs.indexOf("thinking.connect('notify::selected'");
    const end = prefs.indexOf('\n        });', start);
    assert.ok(start >= 0 && end > start, 'the Thinking level handler is missing');
    const handler = prefs.slice(start, end);
    assert.match(handler, /if \(syncing\)\s*return;/);
    assert.match(handler, /settings\.set_string\(thinkingKey, value\)/);
    assert.match(prefs, /const syncModel = async \(\) => \{\s*syncing = true;/);
    assert.match(prefs, /changed::\$\{p\.thinkingKey\}/);
});

test('agy saved variants resolve to the canonical catalog model', () => {
    assert.match(prefs, /current\.id === 'agy' && !modelChoices\.some/);
    assert.match(prefs, /value = entry\.default/);
    assert.doesNotMatch(prefs, /offers each at medium only/);
});

test('Hermes manual ids are not mislabeled as route catalog restrictions', () => {
    assert.match(prefs, /current\.id === 'hermes'\s*\? Boolean\(hermesThinkingModel\(entry, hermesProviderValue, value\)\)/);
});

test('OMP manual ids are not mislabeled as plan restrictions', () => {
    assert.match(prefs, /const known = current\.id !== 'oh-my-pi' && entry\?\.models\?\.length > 0/);
    assert.match(prefs, /catalogModels\(current\.id, entry\?\.models, value\)/);
});

test('picking a different model rebuilds the thinking capabilities', () => {
    const start = prefs.indexOf('const followModel = key => {');
    const end = prefs.indexOf('\n        };', start);
    assert.ok(start >= 0 && end > start, 'the model follower is missing');
    const follower = prefs.slice(start, end);
    assert.match(follower, /if \(key === modelKey\)\s*syncModel\(\);/);
});
