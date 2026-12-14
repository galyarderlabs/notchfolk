// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian

// St.ImageContent reports only an explicit preferred size (default -1), and
// set_data never sets it — so a preview that decodes and sets its data
// without setting the preferred size paints nothing, with no error and no
// hint. The page must set it from every frame it shows, and BEFORE set_data:
// that call is what invalidates the size, so the actor re-reads it then;
// setting it after leaves the actor at 0x0, and a later frame the same size
// invalidates nothing.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

test('camera preview sets the image preferred size from each frame, before it uploads it', () => {
    const source = readFileSync(resolve(root, 'gnome-extension/src/pages/camera.js'), 'utf8');
    const uploadAt = source.indexOf('_upload(pixbuf) {');
    assert.ok(uploadAt !== -1, 'camera.js must have the one place a frame is uploaded');
    const block = source.slice(uploadAt, source.indexOf('_coglContext() {', uploadAt));
    const widthAt = block.indexOf('set_preferred_width(width)');
    const heightAt = block.indexOf('set_preferred_height(height)');
    const shapesAt = block.indexOf('const shapes = [');
    assert.ok(widthAt !== -1, 'the preferred width must come from the decoded frame');
    assert.ok(heightAt !== -1, 'the preferred height must come from the decoded frame');
    assert.ok(shapesAt !== -1, 'the upload must go through the shapes this Shell takes');
    assert.ok(widthAt < shapesAt && heightAt < shapesAt,
        'the preferred size must be set before an upload invalidates it');
});
