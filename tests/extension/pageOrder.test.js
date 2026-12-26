// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The open island's tab order: `node --experimental-default-type=module --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

import {DEFAULT_ORDER, PROVIDER_ORDER, grouped, moveAmong, movePage, pageOrder, providerOwn, resets, storedOrder,
    usageLayout, usageProvider, usageSwitch} from '../../gnome-extension/src/pageOrder.js';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

test('none set is the order the tabs always had', () => {
    assert.deepEqual(pageOrder([]), DEFAULT_ORDER);
    assert.deepEqual(pageOrder(null), DEFAULT_ORDER);
    assert.deepEqual(DEFAULT_ORDER, ['home', 'music', 'notifications', 'focus', 'reminders', 'shelf', 'terminal',
        'calendar', 'calories', 'water', 'prayer', 'weather', 'usage', 'router', 'apps', 'phone', 'devices', 'vitals',
        'camera']);
});

test('a full order is kept as it is', () => {
    const order = [...DEFAULT_ORDER].reverse();
    assert.deepEqual(pageOrder(order), order);
});

test('unknown names and repeats are dropped; the call never moves', () => {
    // 'call' and 'nope' are not pages of the order, the second 'calendar' a repeat: all three are dropped, and each
    // page left out goes after the one it follows by default (Calories after Calendar, which was put first).
    assert.deepEqual(pageOrder(['calendar', 'call', 'nope', 'calendar', 'music']),
        ['home', 'calendar', 'calories', 'water', 'prayer', 'weather', 'usage', 'router', 'apps', 'phone', 'devices',
            'vitals', 'camera', 'music', 'notifications', 'focus', 'reminders', 'shelf', 'terminal']);
});

test('a page left out goes after the one it follows by default, or first', () => {
    const defaults = ['a', 'b', 'c', 'd'];
    assert.deepEqual(pageOrder(['d', 'b'], defaults), ['a', 'd', 'b', 'c']);
    assert.deepEqual(pageOrder(['c', 'a'], defaults), ['c', 'd', 'a', 'b']);
    // A page new in a later version, missing from an order stored before it.
    assert.deepEqual(pageOrder(['b', 'a', 'c'], defaults), ['b', 'a', 'c', 'd']);
});

test('moving swaps with the neighbour and stops at the ends', () => {
    const order = ['a', 'b', 'c'];
    assert.deepEqual(movePage(order, 'b', -1), ['b', 'a', 'c']);
    assert.deepEqual(movePage(order, 'b', 1), ['a', 'c', 'b']);
    assert.deepEqual(movePage(order, 'a', -1), order);
    assert.deepEqual(movePage(order, 'c', 1), order);
    assert.deepEqual(movePage(order, 'x', 1), order);
    assert.deepEqual(order, ['a', 'b', 'c'], 'the order given is left alone');
});

test('the default order is stored as none, so it follows Notchfolk', () => {
    assert.deepEqual(storedOrder(DEFAULT_ORDER), []);
    assert.deepEqual(storedOrder(movePage(DEFAULT_ORDER, 'calendar', 1)),
        ['home', 'music', 'notifications', 'focus', 'reminders', 'shelf', 'terminal', 'calories', 'calendar', 'water',
            'prayer', 'weather', 'usage', 'router', 'apps', 'phone', 'devices', 'vitals', 'camera']);
    // Moving a page and moving it back stores none again.
    const moved = movePage(DEFAULT_ORDER, 'calendar', 1);
    assert.deepEqual(storedOrder(movePage(moved, 'calendar', -1)), []);
});

test('the AI plans on the Usage page take the same rules, in their own order', () => {
    assert.deepEqual(PROVIDER_ORDER, ['claude', 'grok', 'codex', 'hermes', 'openai-compatible', 'oh-my-pi', 'opencode',
        'agy', 'qwen', 'vibe']);
    assert.deepEqual(pageOrder([], PROVIDER_ORDER), PROVIDER_ORDER);
    assert.deepEqual(pageOrder(['codex'], PROVIDER_ORDER), PROVIDER_ORDER);
    // Unknown names are dropped; one left out goes after the one it follows by default: Antigravity, put first,
    // stays first, and the custom providers Notchfolk has follow Codex, which they follow by default.
    assert.deepEqual(pageOrder(['agy', 'nope', 'claude'], PROVIDER_ORDER),
        ['agy', 'qwen', 'vibe', 'claude', 'grok', 'codex', 'hermes', 'openai-compatible', 'oh-my-pi', 'opencode']);
    const moved = movePage(pageOrder([], PROVIDER_ORDER), 'codex', -1);
    assert.deepEqual(storedOrder(moved, PROVIDER_ORDER), ['claude', 'codex', 'grok', 'hermes', 'openai-compatible',
        'oh-my-pi', 'opencode', 'agy', 'qwen', 'vibe']);
    assert.deepEqual(storedOrder(movePage(moved, 'codex', 1), PROVIDER_ORDER), []);
});

test('only Antigravity pools share their parent provider identity', () => {
    assert.equal(providerOwn('agy-claude-gpt'), 'agy');
    assert.equal(providerOwn('agy-argon'), 'agy');
    assert.equal(providerOwn('agy'), 'agy');
    assert.equal(providerOwn('oh-my-pi'), 'oh-my-pi');
    assert.equal(providerOwn('openai-compatible'), 'openai-compatible');
});

test('Usage alert names map to one provider and its own switch', () => {
    assert.equal(usageProvider('Antigravity Claude and GPT'), 'agy');
    assert.equal(usageSwitch('Antigravity Claude and GPT'), 'usage-agy');
    assert.equal(usageProvider('OpenCode'), 'opencode');
    assert.equal(usageSwitch('OpenCode'), 'usage-opencode');
    assert.equal(usageProvider('Qwen Code'), 'qwen');
    assert.equal(usageSwitch('Qwen Code'), 'usage-qwen');
    assert.equal(usageProvider('Mistral Vibe'), 'vibe');
    assert.equal(usageSwitch('Mistral Vibe'), 'usage-vibe');
    assert.equal(usageProvider('ChatGPT'), 'codex');
    assert.equal(usageSwitch('ChatGPT'), null);
    assert.equal(usageProvider('Claude'), 'claude');
    assert.equal(usageProvider('Grok'), 'grok');
    assert.equal(usageProvider('Something else'), null);
});

test('the Usage layout is one at a time unless rows or columns are asked', () => {
    assert.equal(usageLayout('single'), 'single');
    assert.equal(usageLayout('rows'), 'rows');
    assert.equal(usageLayout('columns'), 'columns');
    // Anything else (an older setting, a typo) is one at a time, never a layout the page does not render.
    assert.equal(usageLayout('grid'), 'single');
    assert.equal(usageLayout(''), 'single');
    assert.equal(usageLayout(undefined), 'single');
    assert.equal(usageLayout(null), 'single');
});

test('with every plan on the page, Antigravity pools merge into one card', () => {
    const window = (label, percent) => ({label, percent, resets_at_ms: 0});
    const pool = (id, name, windows) => ({id, name, plan: 'Antigravity', windows, updated_ms: 1, note: '', empty: ''});
    const claude = pool('claude', 'Claude', [window('5 hours', 10)]);
    const gemini = pool('agy', 'Gemini', [window('5 hours', 5), window('Week', 25)]);
    const claudeGpt = pool('agy-claude-gpt', 'Claude and GPT', [window('5 hours', 90), window('Week', 50)]);
    const argon = pool('agy-argon', 'Argon', [window('Week', 75)]);
    // Fewer than two pools with limits: nothing to merge, the list is returned as it is.
    assert.deepEqual(grouped([claude]), [claude]);
    assert.deepEqual(grouped([claude, gemini]), [claude, gemini]);
    assert.deepEqual(grouped([gemini, pool('agy-argon', 'Argon', [])]), [gemini, pool('agy-argon', 'Argon', [])]);
    // Two pools and more: one Antigravity card in the first pool's place, a limit per pool (its most used window),
    // named short enough for a column; the other plans keep their places.
    const merged = grouped([claude, gemini, claudeGpt, argon]);
    assert.equal(merged.length, 2);
    assert.equal(merged[0], claude);
    const agy = merged[1];
    assert.equal(agy.id, 'agy');
    assert.equal(agy.name, 'Antigravity');
    assert.equal(agy.plan, '');
    assert.deepEqual(agy.windows.map(w => w.label), ['Gemini wk', 'Claude/GPT 5h', 'Argon wk']);
    assert.deepEqual(agy.windows.map(w => w.percent), [25, 90, 75]);
});

test('a limit resets in words, long or short', () => {
    const realNow = Date.now;
    Date.now = () => 1_800_000_000_000;
    try {
        const at = minutes => 1_800_000_000_000 + minutes * 60000;
        assert.equal(resets(at(0)), 'resets soon');
        assert.equal(resets(at(0), true), 'soon');
        assert.equal(resets(at(12)), 'resets in 12m');
        assert.equal(resets(at(12), true), '12m');
        assert.equal(resets(at(80)), 'resets in 1h 20m');
        assert.equal(resets(at(80), true), '1h 20m');
        assert.equal(resets(at(60)), 'resets in 1h');
        assert.equal(resets(at(60 * 24 * 2 + 60 * 5)), 'resets in 2d 5h');
        assert.equal(resets(at(60 * 24 * 2 + 60 * 5), true), '2d 5h');
        assert.equal(resets(at(60 * 24 * 3)), 'resets in 3d');
        // A reset already past reads as soon, never a negative.
        assert.equal(resets(at(-5)), 'resets soon');
    } finally {
        Date.now = realNow;
    }
});

test('moving a plan listed now keeps the places of the plans not listed now', () => {
    // Hermes first, not shown on the Usage page now: Codex moved up passes Claude only, and Grok keeps its place.
    const order = pageOrder(['hermes', 'claude', 'codex'], PROVIDER_ORDER);
    assert.deepEqual(order, ['hermes', 'openai-compatible', 'oh-my-pi', 'opencode', 'agy', 'qwen', 'vibe',
        'claude', 'grok', 'codex']);
    assert.deepEqual(moveAmong(order, ['claude', 'codex'], 'codex', -1),
        ['hermes', 'openai-compatible', 'oh-my-pi', 'opencode', 'agy', 'qwen', 'vibe', 'codex', 'grok', 'claude']);
    // Past a plan not listed, to the next one listed; at the ends of those listed, nothing moves.
    assert.deepEqual(moveAmong(['claude', 'grok', 'codex', 'agy'], ['claude', 'codex', 'agy'], 'claude', 1),
        ['codex', 'grok', 'claude', 'agy']);
    assert.deepEqual(moveAmong(order, ['claude', 'codex'], 'claude', -1), order);
    assert.deepEqual(moveAmong(order, ['claude', 'codex'], 'codex', 1), order);
});

/** The body of `const <declaration> = […`, from its `[` to the `]` that closes it (as schemaKeys.test.js reads it). */
function arrayBody(source, declaration) {
    const start = source.indexOf(`const ${declaration} = [`);
    assert.notEqual(start, -1, `prefs.js no longer declares ${declaration}`);
    const open = source.indexOf('[', start);
    const close = source.indexOf('];', open);
    assert.notEqual(close, -1, `prefs.js: ${declaration} never closes`);
    return source.slice(open + 1, close);
}

test('the default order is exactly the pages the island has, Call first apart', () => {
    // Every tab expanded.js builds (TABS) is the Call page or a page of DEFAULT_ORDER, and the other way round:
    // a page added without its place in the order would jump to the front of the tabs.
    const expanded = readFileSync(resolve(repo, 'gnome-extension/src/expanded.js'), 'utf8');
    const start = expanded.indexOf('const TABS = {');
    assert.notEqual(start, -1, 'expanded.js has no TABS');
    const end = expanded.indexOf('\n};', start);
    assert.notEqual(end, -1, 'TABS is not closed');
    const tabs = [...expanded.slice(start, end).matchAll(/(\w+): \{icon:/g)].map(match => match[1]);
    assert.deepEqual([...tabs].sort(), ['call', ...DEFAULT_ORDER].sort());
});

test('the default order is exactly the pages Settings offers in its Pages group', () => {
    // PAGES (the hidden-pages switches) and the pages with their own switches, as pagesGroup lays them out by name:
    // a page offered in Settings but missing from DEFAULT_ORDER could not be moved, and one missing from Settings
    // could not be shown there at all.
    const prefs = readFileSync(resolve(repo, 'gnome-extension/prefs.js'), 'utf8');
    const pages = [...arrayBody(prefs, 'PAGES').matchAll(/\[\s*'([^']+)'\s*,/g)].map(match => match[1]);
    const ownSwitch = [...prefs.matchAll(/\['([a-z]+)', (?:apps|devices|phone|weather|usage|router)\]/g)]
        .map(match => match[1]);
    assert.ok(pages.length && ownSwitch.length, 'prefs.js: no pages read, the lists changed shape');
    assert.deepEqual([...new Set([...pages, ...ownSwitch])].sort(), [...DEFAULT_ORDER].sort());
});
