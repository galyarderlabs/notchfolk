// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {hermesModels, hermesProviders, hermesThinkingModel} from '../../gnome-extension/src/thinking.js';

const catalog = {
    default: 'vendor/shared',
    default_provider: 'openrouter',
    providers: {openrouter: 'OpenRouter', 'custom:lab': 'Lab'},
    models: [
        {id: 'vendor/shared', name: 'vendor/shared', provider: 'openrouter', thinking_levels: ['low', 'high']},
        {id: 'vendor/plain', name: 'vendor/plain', provider: 'openrouter', thinking_levels: []},
        {id: 'vendor/shared', name: 'vendor/shared', provider: 'custom:lab', thinking_levels: ['medium', 'max']},
        {id: 'local', name: 'local', provider: 'custom:lab', thinking_levels: []},
    ],
};

test('Hermes provider choices come from advertised routes with an explicit gateway default', () => {
    assert.deepEqual(hermesProviders(catalog), [
        ['', 'Hermes default (OpenRouter)'],
        ['custom:lab', 'Lab'],
        ['openrouter', 'OpenRouter'],
    ]);
    assert.deepEqual(hermesProviders(null), []);
    assert.deepEqual(hermesProviders({models: 'bad'}), []);
});

test('Hermes model and thinking choices stay on the selected provider route', () => {
    assert.deepEqual(hermesModels(catalog, 'custom:lab'), [
        ['vendor/shared', 'vendor/shared'],
        ['local', 'local'],
    ]);
    assert.deepEqual(hermesModels(catalog, ''), [
        ['vendor/shared', 'vendor/shared'],
        ['vendor/plain', 'vendor/plain'],
    ]);
    assert.equal(hermesThinkingModel(catalog, 'custom:lab', 'vendor/shared').thinking_levels[0], 'medium');
    assert.equal(hermesThinkingModel(catalog, 'openrouter', 'vendor/shared').thinking_levels[0], 'low');
    assert.equal(hermesThinkingModel(catalog, '', ''), catalog.models[0]);
    assert.equal(hermesThinkingModel(catalog, 'custom:lab', ''), null);
    assert.equal(hermesThinkingModel(catalog, 'missing', 'vendor/shared'), null);
    assert.equal(hermesThinkingModel(catalog, 'openrouter', 'missing'), null);
});
