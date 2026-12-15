// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The greeting is four letters, each its own widget the size of its own ink, with
// that letter's drawing stretched over it — so the word is painted by allocations
// (which every St widget paints) and nothing is clipped. Two cuts before this one
// revealed the strokes by clipping, and on the reporter's Shell the island stayed
// empty at exactly the right size. The letter files are cropped to their ink for
// this, so the crops and the code have to agree: that is what this file holds to.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const hello = () => readFileSync(resolve(root, 'gnome-extension/src/hello.js'), 'utf8');
const code = source => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const icons = name => readFileSync(resolve(root, `gnome-extension/icons/${name}`), 'utf8');

const LETTERS = ['h', 'e', 'll', 'o'];

test('the word is painted by four boxes, and never by a clip', () => {
    const source = code(hello());
    assert.ok(!source.includes('set_clip'),
        'a clip is what left the island empty: the letters must be their own allocation');
    assert.ok(source.includes('word.set_position(px(x * across), px(y * across));') &&
        source.includes('word.set_size(px(width * across), px(height * across));'),
        'each letter is placed and sized from its ink in the word');
});

// St drops a `background-size` it cannot parse, and the drawing then paints at its natural size: on the
// reporting machine that was a pill full of shifted fragments. `contain` is what the rest of this Shell's
// styling already relies on; percentages are not.
test('a letter is fitted to its box with the sizing this Shell honours', () => {
    const source = code(hello());
    assert.ok(source.includes('background-size: contain; background-repeat: no-repeat;'),
        'the drawing is fitted with contain');
    assert.ok(!/background-size:\s*[^;]*%/.test(source),
        'a percentage background-size is dropped here, and the letter paints at its natural size');
});

test('the squash is one scale on the word, not a size the CSS has to understand', () => {
    const source = code(hello());
    assert.ok(source.includes('this._word.scale_y = WORD_SQUASH;'),
        'the flatter-than-the-drawing shape is a paint transform on the container of the four letters');
    const sync = source.slice(source.indexOf('_syncSize() {'), source.indexOf('/** The width the island'));
    assert.ok(sync.includes('this._word.set_size(px(WORD_WIDTH), px(inkHeight()));'),
        'the container is the word at its own proportion, and the letters inside share that scale');
});

test('the letter files are cropped to the ink the code places them by', () => {
    const source = hello();
    const table = source.match(/const INK = \[([\s\S]*?)\n\];/);
    assert.ok(table, 'the ink table must be there');
    const crops = [...table[1].matchAll(/\[(\d+), (\d+), (\d+), (\d+)\]/g)]
        .map(([, x, y, width, height]) => [Number(x), Number(y), Number(width), Number(height)]);
    assert.equal(crops.length, LETTERS.length, 'one crop per letter');
    LETTERS.forEach((letter, i) => {
        const viewBox = icons(`notchfolk-hello-${letter}.svg`).match(/viewBox="(-?\d+) (-?\d+) (\d+) (\d+)"/);
        assert.ok(viewBox, `${letter} must carry a viewBox`);
        assert.deepEqual(viewBox.slice(1).map(Number), crops[i],
            `${letter}'s file must be cropped exactly where the greeting places it, or the word comes apart`);
    });
});

test('the letters appear one after the other, and the word is whole when nothing animates', () => {
    const source = code(hello());
    const write = source.slice(source.indexOf('_write() {'), source.indexOf('replay() {'));
    assert.ok(write.includes('delay: i * LETTER_STAGGER_MS'),
        'each letter starts after the one before it');
    assert.ok(write.includes('word.ease({'),
        'the reveal is an eased transition, the one animation primitive this Shell runs everywhere');
    const all = source.slice(source.indexOf('_showAll() {'), source.indexOf('_write() {'));
    assert.ok(all.includes('word.opacity = 255;') && all.includes('word.scale_x = word.scale_y = 1;'),
        'the resting state is the whole word: no animation left half done');
    assert.ok(all.includes('word.remove_all_transitions();'), 'and none still running');
});

test('the reveal never measures an actor that has not been laid out', () => {
    assert.ok(!/get_size\s*\(/.test(code(hello())),
        'a width read from an allocation is no width at all on the first showing');
});
