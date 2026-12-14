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
    assert.ok(source.includes('word.set_clip(left, 0, width, this._wordHeight);'),
        'the reveal is one clip on the letter');
});

// The greeting is written the moment it is mapped, and a mapped actor has not been allocated yet: `get_size()`
// answers [0, 0] there, so every clip came out with no width and the word painted nothing at all — the pill
// showed, empty, until a second showing (already allocated) filled it. The box must come from the size this view
// gave the letters.
test('the reveal never measures an actor that has not been laid out', () => {
    const source = hello();
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.ok(!/get_size\s*\(/.test(code),
        'a clip width read from the allocation is no width at all on the first showing');
    assert.ok(source.includes('this._wordWidth = px(WORD_WIDTH);') &&
        source.includes('this._wordHeight = px(wordHeight());'),
        'the size this view sets is the size the reveal is drawn from');
    assert.ok(source.includes('this._clip(word, 0, this._wordWidth);'),
        'the still showing paints the whole word it set');
});

// Measured from the drawings: where each letter's ink sits across the word's width.
const INK_MEASURED = [[0.017, 0.307], [0.281, 0.499], [0.483, 0.804], [0.748, 0.983]];

test('a letter is revealed across its own ink, and never cut by it', () => {
    const source = hello();
    const match = source.match(/const INK = \[(.*?)\];/s);
    assert.ok(match, 'the reveal windows must be there');
    const windows = [...match[1].matchAll(/\[([\d.]+), ([\d.]+)\]/g)]
        .map(([, from, to]) => [Number(from), Number(to)]);
    assert.equal(windows.length, INK_MEASURED.length, 'one window per letter');
    windows.forEach(([from, to], i) => {
        const [inkFrom, inkTo] = INK_MEASURED[i];
        assert.ok(from <= inkFrom + 1e-9 && to >= inkTo - 1e-9,
            `letter ${i}'s window [${from}, ${to}] must cover its ink [${inkFrom}, ${inkTo}] whole, or its first ` +
            'or last stroke is clipped away once the letter is written');
    });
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

test('a stopped fade leaves no letter faded or shrunk behind it', () => {
    const source = hello();
    const start = source.indexOf('_stopWriting() {');
    const end = source.indexOf('_clip(', start);
    const stop = source.slice(start, end);
    assert.ok(stop.includes('word.opacity = 255;') && stop.includes('word.scale_x = word.scale_y = 1;'),
        'the fade sets opacity and scale; stopping it must put both back, or the next showing inherits nothing');
});

test('the fade fallback shows the word it animates', () => {
    const source = hello();
    const start = source.indexOf('_writeByFading() {');
    const end = source.indexOf('_syncSize', start);
    assert.ok(start !== -1 && end !== -1, 'the fallback must still be there');
    assert.ok(source.slice(start, end).includes('this._showAll();'),
        'the fallback must not inherit the empty clip the stop left');
});
