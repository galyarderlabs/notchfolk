// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {PHOTO_INTERVAL_MS, photoNames, photoRotation} from '../../gnome-extension/src/desktopWidgets/photoRules.js';

test('folder rotation ignores hidden files and sorts picture names naturally', () => {
    assert.deepEqual(photoNames(['shot10.jpg', 'readme.txt', 'shot2.JPG', '.private.png', 'frame.webp']),
        ['frame.webp', 'shot2.JPG', 'shot10.jpg']);
});

test('rotation stays on the same photo within a slot, including after reopening the widget', () => {
    const paths = ['a', 'b', 'c'];
    assert.deepEqual(photoRotation(paths, PHOTO_INTERVAL_MS + 1), ['b', 'c', 'a']);
    assert.deepEqual(photoRotation(paths, 2 * PHOTO_INTERVAL_MS - 1), ['b', 'c', 'a']);
    assert.deepEqual(photoRotation(paths, 3 * PHOTO_INTERVAL_MS), paths);
    assert.deepEqual(photoRotation([], PHOTO_INTERVAL_MS), []);
});
