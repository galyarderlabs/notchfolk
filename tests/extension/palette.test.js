// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

import * as Palette from '../../gnome-extension/src/palette.js';
import * as Theme from '../../gnome-extension/src/theme.js';
import {PROVIDER_ORDER} from '../../gnome-extension/src/pageOrder.js';

const hex = rgb => `#${rgb.map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
const firstFill = name => {
    const match = /fill="(#[0-9A-Fa-f]{6})"/.exec(readFileSync(new URL(`../../gnome-extension/icons/${name}.svg`, import.meta.url), 'utf8'));
    assert.ok(match, `${name} has no six-digit fill`);
    return match[1].toUpperCase();
};

const OWN_COLORS = {
    claude: '#D97757',
    codex: '#10A37F',
    grok: '#EDF0F5',
    agy: '#3186FF',
    opencode: '#F1ECEC',
    qwen: '#6950EF',
};
const LOCAL_PROVIDER_IDS = [...new Set([...PROVIDER_ORDER, 'omp', 'vibe'])];

test('each local AI usage mark has its own exact colour', () => {
    assert.ok(Palette.AI, 'Palette.AI is missing');
    for (const [id, color] of Object.entries(OWN_COLORS)) {
        assert.ok(Object.hasOwn(Palette.AI, id), `Palette.AI has no ${id}`);
        assert.equal(hex(Palette.AI[id]), color, id);
    }
    assert.equal(hex(Palette.AI.claude), firstFill('notchfolk-claude'));
    assert.equal(hex(Palette.AI.agy), firstFill('notchfolk-agy'));
    assert.equal(hex(Palette.AI.opencode), firstFill('notchfolk-opencode'));
    assert.equal(hex(Palette.AI.qwen), firstFill('notchfolk-qwen'));
});

test('every local provider has an explicit own-colour or neutral-fallback path', () => {
    assert.ok(Palette.AI, 'Palette.AI is missing');
    assert.equal(typeof Theme.toneColor, 'function', 'Theme.toneColor is missing');
    const colors = {neutral: Palette.WHITE, good: Palette.GREEN, ...Palette.AI};
    for (const id of LOCAL_PROVIDER_IDS) {
        const expected = Object.hasOwn(Palette.AI, id) ? Palette.AI[id] : Palette.WHITE;
        assert.deepEqual(Theme.toneColor(id, colors), expected, id);
    }
});

test('AI colours stay themselves on glass while signal colours are lifted', () => {
    assert.ok(Palette.AI, 'Palette.AI is missing');
    assert.equal(typeof Theme.toneColor, 'function', 'Theme.toneColor is missing');
    const colors = {neutral: Palette.WHITE, good: Palette.GREEN, ...Palette.AI};
    Theme.setTheme('glass');
    try {
        for (const id of Object.keys(OWN_COLORS))
            assert.deepEqual(Theme.toneColor(id, colors), Palette.AI[id], id);
        assert.notDeepEqual(Theme.toneColor('good', colors), Palette.GREEN);
        assert.deepEqual(Theme.toneColor(undefined, colors), Palette.WHITE);
        assert.deepEqual(Theme.toneColor('toString', colors), Palette.WHITE);
        assert.deepEqual(Theme.toneColor('__proto__', colors), Palette.WHITE);
    } finally {
        Theme.setTheme('black');
    }
    assert.deepEqual(Theme.toneColor('good', colors), Palette.GREEN);
});
