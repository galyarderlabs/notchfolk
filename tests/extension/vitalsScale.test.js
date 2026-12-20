// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The network graph's scaling: `node --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {networkLevel, networkPeak} from '../../gnome-extension/src/vitalsScale.js';

test('the graph scales to the busiest recent sample', () => {
    assert.equal(networkPeak([]), 0);
    assert.equal(networkPeak([5, 20, 3]), 20);
    assert.equal(networkPeak([0, 0]), 0);
    // Nonsense samples are ignored, not allowed to set the scale.
    assert.equal(networkPeak([NaN, 4, -1, Infinity]), 4);
});

test('a rate is a share of the peak, capped at the peak', () => {
    assert.equal(networkLevel(50, 100), 0.5);
    assert.equal(networkLevel(100, 100), 1);
    assert.equal(networkLevel(150, 100), 1);
    assert.equal(networkLevel(0, 100), 0);
});

test('no peak or no rate reads as the baseline, not a division by zero', () => {
    assert.equal(networkLevel(10, 0), 0);
    assert.equal(networkLevel(NaN, 100), 0);
    assert.equal(networkLevel(10, NaN), 0);
    assert.equal(networkLevel(-5, 100), 0);
});
