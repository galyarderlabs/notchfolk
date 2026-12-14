// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The greeting writes the word: each letter's clip grows across its own stroke,
// so it reads as a hand rather than a fade. The clip is Clutter's own
// (`clutter_actor_set_clip`, still documented in the current API); a Shell that
// does not offer it must still greet, so the page keeps a fade-and-grow fallback
// behind that check.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const hello = () => readFileSync(resolve(root, 'gnome-extension/src/hello.js'), 'utf8');

test('the greeting is written by a clip that grows, not by a fade', () => {
    const source = hello();
    assert.ok(source.includes('this._clip(word, left, Math.round(span * eased));'),
        'each letter must be revealed as its clip grows across its stroke');
    assert.ok(source.includes('word.set_clip(left, 0, width, height);'),
        'the reveal is one clip on the letter');
});

test('a Shell without the clip still greets', () => {
    const source = hello();
    assert.ok(source.includes("typeof this._letters[0]?.set_clip !== 'function'"),
        'the clip must be checked before it is used');
    assert.ok(source.includes('this._writeByFading();'),
        'and the fade must stand in when it is missing');
});

test('a stopped or finished write leaves nothing to paint and nothing behind', () => {
    const source = hello();
    assert.ok(source.includes('if (generation !== this._generation)'),
        'a completed handler from a stopped write must be ignored, or the word flashes whole as it hides');
    assert.ok(source.includes('this._writing = this._writing.filter('),
        'a written letter must leave the list, so a later scale change still re-clips the word');
});

test('the fade fallback shows the word it animates', () => {
    const source = hello();
    const start = source.indexOf('_writeByFading() {');
    const end = source.indexOf('_syncSize', start);
    assert.ok(start !== -1 && end !== -1, 'the fallback must still be there');
    assert.ok(source.slice(start, end).includes('this._showAll();'),
        'the fallback must not inherit the empty clip the stop left');
});
