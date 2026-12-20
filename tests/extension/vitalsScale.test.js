// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The Vitals page's rules: `node --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {
    meterDuration,
    networkLevel,
    networkPeak,
    storageLevel,
    temperatureBand,
    temperatureColor,
    temperatureLevel,
} from '../../gnome-extension/src/vitalsScale.js';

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

test('a meter glide is quick for a nudge, settled for a swing, capped however far it travels', () => {
    assert.equal(meterDuration(0.4, 0.4), 120);
    assert.equal(meterDuration(0.5, 0.6), 158);
    assert.equal(meterDuration(0.9, 0.1), 424);
    assert.equal(meterDuration(0, 1), 500);
    assert.equal(meterDuration(0, 2), 500);
    assert.equal(meterDuration(NaN, 1), 500);
    assert.equal(meterDuration(0.3, NaN), 234);
});

test('a storage bar warns as it fills: warm from 75%, hot from 90%', () => {
    assert.equal(storageLevel(0), 'calm');
    assert.equal(storageLevel(0.5), 'calm');
    assert.equal(storageLevel(0.74), 'calm');
    assert.equal(storageLevel(0.75), 'warm');
    assert.equal(storageLevel(0.89), 'warm');
    assert.equal(storageLevel(0.9), 'hot');
    assert.equal(storageLevel(1), 'hot');
    assert.equal(storageLevel(NaN), 'calm');
});

test('a temperature is levelled cool, warm, hot, or none when no sensor reads', () => {
    assert.equal(temperatureLevel(0), 'none');
    assert.equal(temperatureLevel(-5), 'none');
    assert.equal(temperatureLevel(56), 'cool');
    assert.equal(temperatureLevel(59), 'cool');
    assert.equal(temperatureLevel(60), 'warm');
    assert.equal(temperatureLevel(74), 'warm');
    assert.equal(temperatureLevel(75), 'hot');
    assert.equal(temperatureLevel(95), 'hot');
});

test('the temperature level carries its colour and its word', () => {
    assert.equal(temperatureColor(temperatureLevel(56)), '#7dd87d');
    assert.equal(temperatureColor(temperatureLevel(60)), '#ffb748');
    assert.equal(temperatureColor(temperatureLevel(75)), '#ff6961');
    assert.equal(temperatureColor(temperatureLevel(0)), null);
    assert.equal(temperatureBand(temperatureLevel(56)), 'Cool');
    assert.equal(temperatureBand(temperatureLevel(60)), 'Warm');
    assert.equal(temperatureBand(temperatureLevel(75)), 'Hot');
    assert.equal(temperatureBand(temperatureLevel(0)), 'No sensor');
});
