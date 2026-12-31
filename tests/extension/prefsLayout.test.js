// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

import {PREFS_PAGES, prefsPageName} from '../../gnome-extension/src/prefsLayout.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../gnome-extension');
const prefs = readFileSync(resolve(root, 'prefs.js'), 'utf8');
const schema = readFileSync(resolve(root, 'schemas/org.gnome.shell.extensions.notchfolk.gschema.xml'), 'utf8');
const schemaKeys = [...schema.matchAll(/<key\s+name="([^"]+)"/g)].map(match => match[1]);

const INTERNAL_KEYS = new Map([
    ['update-shown', 'last announced update, written by the controller'],
    ['prefs-page', 'transient Settings deep-link request'],
    ['system-alerts', 'legacy system-alert migration state'],
    ['event-calendar', 'calendar chosen inside the Calendar page'],
    ['compact-karaoke', 'karaoke mode toggled inside the Music page'],
    ['agents-announced', 'agent connection announcements already shown'],
    ['activity-profile-state', 'activity profile and settings it owns'],
    ['activity-dnd-declined', 'activity profile that declined Do Not Disturb'],
    ['desktop-setup-pending', 'first-install desktop setup offer'],
    ['focus-dnd-owned', 'whether focus mode owns Do Not Disturb'],
    ['focus-dnd-declined', 'focus session that declined Do Not Disturb'],
    ['prayer-alerted', 'prayer reminders already delivered'],
    ['dock-blocked', 'read-only reason written by the extension when another panel blocks the dock'],
    ['dock-hidden-docks', 'other dock UUIDs the user approved hiding, written only after confirmation'],
    ['desktop-imported-handoff', 'one-time request written by Switch to imported desktop'],
    ['desktop-widgets-layout', 'layout saved from the Shell editor'],
    ['desktop-widgets-gallery-geometry', 'saved gallery geometry per display'],
    ['desktop-widgets-editor-request', 'request sent by the Edit Layout button'],
    ['desktop-widget-note', 'text saved from the desktop note editor'],
    ['desktop-widget-photo-source', 'chosen using the Photos source row'],
    ['desktop-glide-dock', 'legacy dock switch migrated to the main dock setting at startup'],
]);

const GENERATED_ROW_KEYS = new Set([
    ...schemaKeys.filter(key => /^shortcut-/.test(key) && key !== 'voice-shortcut'),
    'compact-timer', 'compact-calls', 'compact-notifications', 'compact-phone', 'compact-privacy', 'compact-router',
    'agent-alerts-claude', 'agent-alerts-codex',
    'usage-claude', 'usage-codex', 'usage-grok', 'usage-agy', 'usage-opencode', 'usage-qwen', 'usage-vibe',
]);

const CUSTOM_ROW_KEYS = new Set([
    'desktop-widgets-material', 'desktop-widgets-monochrome',
    'top-bar-style', 'follow-blur-my-shell', 'terminal-font', 'terminal-external-app', 'glass-tint', 'top-bar-opacity', 'hover-delay',
    'island-motion-ms',
    'hello-greeting', 'hello-preview', 'weather-location', 'weather-temperature-unit', 'home-cards', 'hidden-pages',
    'page-order', 'vitals-closed-island', 'vitals-card-look', 'vitals-fan', 'vitals-temperature-unit', 'vitals-sample-seconds', 'gnome-banners',
    'super-v', 'app-usage-clear', 'clipboard-ignored-apps', 'voice-claude-model', 'voice-codex-model',
    'voice-grok-model', 'voice-hermes-model', 'voice-hermes-provider', 'voice-openai-model', 'voice-omp-model',
    'voice-opencode-model', 'voice-vibe-model', 'voice-agy-model', 'voice-agy-thinking', 'voice-claude-thinking',
    'voice-codex-thinking', 'voice-grok-thinking', 'voice-hermes-thinking', 'voice-openai-thinking',
    'voice-omp-thinking', 'voice-opencode-thinking', 'voice-vibe-thinking', 'voice-custom-instructions',
    'voice-router-url', 'voice-speech-url', 'voice-speech-cloud-model', 'voice-stt-path', 'voice-tts-path',
    'voice-tts-model', 'voice-tts-voice', 'bot-shape', 'bot-color', 'bot-glow', 'usage-order', 'router-base-url',
    'prayer-city', 'prayer-country', 'dock-tint', 'dock-color', 'dock-opacity', 'top-bar-logo-path',
]);

test('Settings has the reviewed top-level pages in order', () => {
    assert.deepEqual(PREFS_PAGES.map(({name, title}) => [name, title]), [
        ['island', 'Island'],
        ['bar-dock', 'Bar & Dock'],
        ['desktop-widgets', 'Desktop Widgets'],
        ['pages', 'Pages'],
        ['alerts', 'Alerts'],
        ['world-daily-life', 'World & Daily Life'],
        ['assistant', 'Assistant'],
        ['ai-usage', 'AI Usage'],
        ['integrations', 'Integrations'],
        ['about', 'About'],
    ]);
    const added = [...prefs.matchAll(/window\.add\(this\.(_\w+)\(/g)].map(match => match[1]);
    assert.deepEqual(added, ['_islandPage', '_barPage', '_widgetsPage', '_pagesPage', '_alertsPage', '_worldPage', '_voicePage',
        '_usagePage', '_integrationsPage', '_aboutPage']);
    for (const {name, title} of PREFS_PAGES) {
        assert.ok(prefs.includes(`title: '${title}'`), `${title} is missing`);
        assert.ok(prefs.includes(`name: '${name}'`), `${title} has no stable deep-link name`);
    }
});

test('legacy Settings deep links resolve to a reviewed page', () => {
    assert.equal(prefsPageName('about'), 'about');
    assert.equal(prefsPageName('clipboard'), 'pages');
    assert.equal(prefsPageName('timer'), 'pages');
    assert.equal(prefsPageName('router'), 'integrations');
    assert.equal(prefsPageName('mcp'), 'integrations');
    assert.equal(prefsPageName('usage'), 'ai-usage');
    assert.equal(prefsPageName('not-a-page'), null);
    assert.ok(prefs.includes('const name = prefsPageName(asked)'));
    assert.ok(prefs.includes('visible_page_name = name'));
});

test('every schema key has one reviewed Settings row or a named internal purpose', () => {
    const literalRows = [...prefs.matchAll(/(?:switchRow|choiceRow|spinRow|shortcutRow|cavaRow)\(settings,\s*'([^']+)'/g)]
        .map(match => match[1]);
    const counts = new Map();
    for (const key of literalRows)
        counts.set(key, (counts.get(key) ?? 0) + 1);
    const duplicated = [...counts].filter(([, count]) => count !== 1);
    assert.deepEqual(duplicated, [], 'a setting is built as a row more than once');

    const missing = schemaKeys.filter(key => !counts.has(key) && !GENERATED_ROW_KEYS.has(key) &&
        !CUSTOM_ROW_KEYS.has(key) && !INTERNAL_KEYS.has(key));
    assert.deepEqual(missing, [], 'keys without a reviewed row or internal purpose');
    const stale = [...GENERATED_ROW_KEYS, ...CUSTOM_ROW_KEYS, ...INTERNAL_KEYS.keys()]
        .filter(key => !schemaKeys.includes(key));
    assert.deepEqual(stale, [], 'reviewed keys no longer in the schema');
    for (const key of CUSTOM_ROW_KEYS)
        assert.ok(prefs.includes(key), `custom row ${key} is not present in prefs.js`);
    for (const [key, purpose] of INTERNAL_KEYS)
        assert.ok(purpose.length > 10, `${key} needs an internal-purpose explanation`);
});

test('Router, MCP, agents, Timer, Clipboard, and Daily Life remain reachable', () => {
    const body = (start, end) => {
        const from = prefs.indexOf(start);
        const to = prefs.indexOf(end, from);
        assert.ok(from >= 0 && to > from, `${start} is missing`);
        return prefs.slice(from, to);
    };
    const integrations = body('    _integrationsPage(settings) {', '\n    // Lengths live in notchfolkd');
    for (const group of ['_addRouter(page, settings)', '_addMcp(page)', '_agentsGroup(settings)'])
        assert.ok(integrations.includes(group), `Integrations lost ${group}`);
    const pages = body('    _pagesPage(settings, window) {', '\n    _alertsPage(');
    for (const group of ['_addTimer(page, settings, window)', '_addClipboard(page, settings, window)', 'appUsageGroup'])
        assert.ok(pages.includes(group), `Pages lost ${group}`);
    const world = body('    _worldPage(settings, window) {', '\n    _integrationsPage(');
    for (const group of ['worldClocksGroup', 'weatherGroup', '_dailyLifeGroup'])
        assert.ok(world.includes(group), `World & Daily Life lost ${group}`);
});

test('the old catch-all Island page no longer owns other pages’ groups', () => {
    const start = prefs.indexOf('    _islandPage(settings, window) {');
    const end = prefs.indexOf('\n    _barPage(', start);
    assert.ok(start >= 0 && end > start);
    const island = prefs.slice(start, end);
    for (const group of ['pagesGroup', 'homeCardsGroup', 'worldClocksGroup', 'weatherGroup', '_dailyLifeGroup',
        '_addClipboard', '_addTimer'])
        assert.ok(!island.includes(group), `Island still catches ${group}`);
});
