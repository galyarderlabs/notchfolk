// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {FEATURED, galleryChoices, galleryHeading} from '../../gnome-extension/src/desktopWidgets/galleryRules.js';

const TYPES = {
    calendar: {name: 'Calendar', sizes: ['small']},
    weather: {name: 'Weather', sizes: ['small', 'medium', 'large']},
    clock: {name: 'Clock', sizes: ['small']},
    notes: {name: 'Notes', sizes: ['small', 'medium', 'large']},
    usage: {name: 'AI Usage', sizes: ['small', 'medium', 'large']},
};

test('browsing All Widgets lists one featured size per type', () => {
    assert.deepEqual(galleryChoices(TYPES), [
        {type: 'calendar', sizes: ['small']},
        {type: 'weather', sizes: ['medium']},
        {type: 'clock', sizes: ['small']},
        {type: 'notes', sizes: ['small']},
        {type: 'usage', sizes: ['medium']},
    ]);
    assert.equal(FEATURED.weather, 'medium');
});

test('a category lists every size of that type', () => {
    assert.deepEqual(galleryChoices(TYPES, {type: 'notes'}), [{type: 'notes', sizes: ['small', 'medium', 'large']}]);
    assert.deepEqual(galleryChoices(TYPES, {type: 'clock'}), [{type: 'clock', sizes: ['small']}]);
});

test('search matches names without case or surrounding spaces and ignores the category', () => {
    assert.deepEqual(galleryChoices(TYPES, {type: 'calendar', query: '  WEATHER '}),
        [{type: 'weather', sizes: ['small', 'medium', 'large']}]);
    assert.deepEqual(galleryChoices(TYPES, {query: 'ai'}), [{type: 'usage', sizes: ['small', 'medium', 'large']}]);
    assert.deepEqual(galleryChoices(TYPES, {query: 'nothing here'}), []);
});

test('returned sizes can be changed without touching the catalogue', () => {
    const [first] = galleryChoices(TYPES, {type: 'notes'});
    first.sizes.length = 0;
    assert.deepEqual(TYPES.notes.sizes, ['small', 'medium', 'large']);
});

test('the heading names the category, search or all widgets', () => {
    assert.equal(galleryHeading(TYPES), 'Available widgets');
    assert.equal(galleryHeading(TYPES, {type: 'notes'}), 'Notes');
    assert.equal(galleryHeading(TYPES, {query: 'wea'}), 'Search results');
    assert.equal(galleryHeading(TYPES, {type: 'notes', query: 'zzz'}), 'Search results');
});
