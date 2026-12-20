// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

import {cutAtWord} from '../../gnome-extension/src/linesRules.js';

const lengthLines = (text, width) => Math.ceil(text.length / width);

test('text that already fits is left whole and measured once', () => {
    let calls = 0;
    const lineCount = (text, width) => {
        calls++;
        return lengthLines(text, width);
    };
    assert.equal(cutAtWord('one two', 1, lineCount, 20), 'one two');
    assert.equal(calls, 1);
});

test('the ellipsis follows the longest whole-word prefix that fits', () => {
    assert.equal(cutAtWord('one two three four', 1, lengthLines, 10), 'one two…');
});

test('trailing whitespace is trimmed without flattening internal whitespace', () => {
    const cut = cutAtWord('one  two\nthree four', 1, lengthLines, 10);
    assert.equal(cut, 'one  two…');
    assert.ok(!cut.includes('\n'));
});

test('a single word too long for the lines is left for Pango', () => {
    let calls = 0;
    const lineCount = (text, width) => {
        calls++;
        return lengthLines(text, width);
    };
    assert.equal(cutAtWord('extraordinary', 1, lineCount, 5), 'extraordinary');
    assert.equal(calls, 1, 'no prefix search is needed for one word');
});

test('the prefix search measures logarithmically, not once per word', () => {
    const text = Array.from({length: 32}, (_, i) => `w${i}`).join(' ');
    let calls = 0;
    const lineCount = (candidate, width) => {
        calls++;
        return lengthLines(candidate, width);
    };
    const cut = cutAtWord(text, 1, lineCount, 20);
    assert.ok(cut.endsWith('…'));
    assert.ok(calls <= 1 + Math.ceil(Math.log2(32)), `${calls} measurements for 32 words`);
});

test('Lines keeps the final idle lifecycle and resource-scale measurement', () => {
    const source = readFileSync(new URL('../../gnome-extension/src/widgets.js', import.meta.url), 'utf8');
    assert.ok(source.includes('this._endAtWord(Math.floor(content.get_width()));'));
    assert.ok(source.includes('cutAtWord(this._whole, this._lines,'));
    assert.ok(source.includes('GLib.idle_add(GLib.PRIORITY_HIGH_IDLE'));
    assert.ok(source.includes('GLib.source_remove(this._cutSource)'));
    assert.ok(source.includes('const layout = text.get_layout().copy();'));
    assert.ok(source.includes('width * text.get_resource_scale() * Pango.SCALE'));
    assert.ok(!source.includes('create_pango_layout'));
});
