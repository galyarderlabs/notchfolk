// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {bottomQuarter} from '../../gnome-extension/src/edgeLayouts.js';

test('bottom quarters tile into the current monitor work area on a mixed virtual desktop', () => {
    const monitor = {x: -1280, y: 160, width: 1280, height: 720};
    const workArea = {x: -1280, y: 190, width: 1279, height: 671};
    assert.deepEqual(bottomQuarter(monitor, workArea, -1200, 877),
        {x: -1280, y: 525, width: 639, height: 336});
    assert.deepEqual(bottomQuarter(monitor, workArea, -100, 877),
        {x: -641, y: 525, width: 640, height: 336});
    assert.equal(bottomQuarter(monitor, workArea, -1200, 600), null);
    assert.equal(bottomQuarter(monitor, workArea, -640, 877), null);
    assert.equal(bottomQuarter(monitor, workArea, -1280, 877), null);
    assert.equal(bottomQuarter(monitor, workArea, -3, 877), null);
});
