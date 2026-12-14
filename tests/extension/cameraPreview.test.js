// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The live preview, as it failed on a real machine: the page opened, the shutter
// worked, and the picture never came while the page had nothing to say about it.
// Three things must hold for a frame to reach the screen — the page has a path
// the daemon answered with, the frame is uploaded in the shape this Shell's
// St.ImageContent takes, and a frame is re-read whenever the JPEG is rewritten
// (eight times a second, not once).

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const page = () => readFileSync(resolve(root, 'gnome-extension/src/pages/camera.js'), 'utf8');
const widgets = () => readFileSync(resolve(root, 'gnome-extension/src/widgets.js'), 'utf8');

test('the page reads the JPEG the daemon answered with, not the state alone', () => {
    const source = page();
    assert.ok(source.includes('this._path = result;'),
        'StartPreview answers the path it is writing: keeping it means a missed property is not a black page');
    assert.ok(source.includes('this._path ?? this.daemon.state.camera?.preview_path ?? null'),
        'the answer comes first, the state is the fallback');
    assert.ok(source.includes('this._path = null;'),
        'the page going off screen drops it with the preview it names');
});

test('a tick with no preview to read says so, and keeps asking', () => {
    const source = page();
    const start = source.indexOf('const path = this._path ??');
    const end = source.indexOf('const key = coverKey(path);', start);
    const block = source.slice(start, end);
    assert.ok(block.includes("this._stallPreview('The camera started no preview');"),
        'a black page with no words was the report; the reason must be readable');
    assert.ok(block.includes("this.later('preview', PREVIEW_MS, () => this._tickPreview());"),
        'and the ticks must go on, or a preview that starts late is never read');
});

// GNOME Shell 48 made the first argument of both uploads a Cogl.Context: six arguments from
// 48 on, five on 46 and 47. Passing the wrong one is a TypeError on every frame.
test('a frame is uploaded in the shape this Shell takes', () => {
    const source = page();
    assert.ok(source.includes("['set_bytes', [context, bytes, format, width, height, rowstride]]"),
        'Shell 48 and later take the context first');
    assert.ok(source.includes("['set_bytes', [bytes, format, width, height, rowstride]]"),
        'Shell 46 and 47 take none');
    assert.ok(source.includes("['set_data', [pixels, format, width, height, rowstride]]"),
        'and the raw pixels stand in where set_bytes is not there');
    assert.ok(source.includes('this._liveImage.set_preferred_width(width);'),
        'the content reports no size of its own: without it the actor allocates 0x0 and paints nothing');
});

test('a preview frame rewritten eight times a second is read eight times', () => {
    const source = widgets();
    const start = source.indexOf('function fileKey(path)');
    const block = source.slice(start, source.indexOf('export function coverKey', start));
    assert.ok(block.includes('time::modified-usec'),
        'whole seconds made seven frames of every eight look like the one before them');
    assert.ok(block.includes("info.get_attribute_uint64('time::modified') * 1000000"),
        'and a file system without sub-second times still reads the same as before');
});

test('an empty or absent frame is not called a decode error', () => {
    const source = page();
    assert.ok(source.includes('if (!this._hasFrame(path))'),
        'the page must look at the file before it decodes it');
    const start = source.indexOf('_hasFrame(path) {');
    const block = source.slice(start, source.indexOf('_stallPreview(cause) {', start));
    assert.ok(block.includes("query_info('standard::size'") && block.includes('return info.get_size() > 0;'),
        'a frame is there when it has something in it: an empty JPEG is a silent camera');
    assert.ok(source.includes("this._stallPreview(this.daemon.state.camera?.error || 'The camera wrote no frame');"),
        "and the daemon's own words come first when it has any");
});
