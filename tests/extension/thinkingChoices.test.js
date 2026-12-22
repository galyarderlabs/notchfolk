// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {catalogModels, thinkingChoices} from '../../gnome-extension/src/thinking.js';

test('unknown or malformed capabilities produce no thinking choices', () => {
    for (const model of [null, {}, {thinking_levels: []}, {thinking_levels: 'high'}])
        assert.deepEqual(thinkingChoices(model, 'medium'), {
            choices: [],
            selected: '',
            fallback: false,
        });
});

test('only advertised levels are offered with friendly labels and Medium initially selected', () => {
    const result = thinkingChoices({
        thinking_levels: ['low', 'medium', 'high', 'xhigh', 'max', 'turbo'],
    }, 'medium');
    assert.deepEqual(result.choices, [
        ['', 'Provider default'],
        ['low', 'Low'],
        ['medium', 'Medium'],
        ['high', 'High'],
        ['xhigh', 'Extra high'],
        ['max', 'Maximum'],
        ['turbo', 'Turbo'],
    ]);
    assert.equal(result.selected, 'medium');
    assert.equal(result.fallback, false);
});

test('Provider default and an advertised saved level remain distinct', () => {
    const model = {thinking_levels: ['low', 'medium', 'high']};
    assert.equal(thinkingChoices(model, '').selected, '');
    assert.equal(thinkingChoices(model, 'high').selected, 'high');
});

test('an unavailable saved level falls back visually without being added or rewritten', () => {
    const result = thinkingChoices({thinking_levels: ['low', 'medium', 'high']}, 'max');
    assert.equal(result.selected, '');
    assert.equal(result.fallback, true);
    assert.deepEqual(result.choices.map(([id]) => id), ['', 'low', 'medium', 'high']);
});

test('OMP keeps its manual model picker while other providers show their catalogs', () => {
    const models = [{id: 'openai/gpt-6'}, {id: 'anthropic/claude'}];
    assert.deepEqual(catalogModels('oh-my-pi', models, 'anthropic/claude'), [models[1]]);
    assert.deepEqual(catalogModels('oh-my-pi', models, ''), []);
    assert.deepEqual(catalogModels('oh-my-pi', null, ''), []);
    assert.deepEqual(catalogModels('agy', models, ''), models);
});

test('malformed level entries are ignored and duplicates are offered once', () => {
    const result = thinkingChoices({thinking_levels: ['low', '', 3, 'low', null, 'high']}, 'low');
    assert.deepEqual(result.choices.map(([id]) => id), ['', 'low', 'high']);
    assert.equal(result.selected, 'low');
});
