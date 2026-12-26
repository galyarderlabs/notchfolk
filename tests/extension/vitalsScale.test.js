// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The Vitals page's rules: `node --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {
    FAN_SCALE_FLOOR,
    cpuTemperatureLevel,
    fanGraphLines,
    fanLevel,
    fanScale,
    formatBytes,
    formatBytesOf,
    formatFanRpm,
    formatRate,
    loadLevel,
    metricAvailable,
    meterDuration,
    networkLevel,
    networkPeak,
    networkScale,
    pushHistory,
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

test('byte counts and rates use binary units and reject invalid values', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(512), '512 B');
    assert.equal(formatBytes(1024), '1.0 KB');
    assert.equal(formatBytes(1536), '1.5 KB');
    assert.equal(formatBytes(15.5 * 1024 ** 3), '15.5 GB');
    assert.equal(formatBytes(-1), '—');
    assert.equal(formatBytes(NaN), '—');
    assert.equal(formatRate(1024), '1.0 KB/s');
    assert.equal(formatRate(-1), '—');
    assert.equal(formatBytesOf(4.9 * 1024 ** 3, 15.5 * 1024 ** 3), '4.9 / 15.5 GB');
    assert.equal(formatBytesOf(512 * 1024 ** 2, 2 * 1024 ** 3), '0.5 / 2.0 GB');
    assert.equal(formatBytesOf(1, NaN), '—');
});

test('the network scale never drops below 64 KiB/s', () => {
    assert.equal(networkScale([]), 64 * 1024);
    assert.equal(networkScale([303, 115, 0]), 64 * 1024);
    assert.equal(networkScale([2 * 1024 ** 2, 10]), 2 * 1024 ** 2);
    assert.ok(networkLevel(303, networkScale([303, 115])) < 0.01);
});

test('ported load and CPU temperature thresholds stay separate from More metrics', () => {
    assert.equal(loadLevel(0.69), 'calm');
    assert.equal(loadLevel(0.7), 'warm');
    assert.equal(loadLevel(0.9), 'hot');
    assert.equal(loadLevel(NaN), 'calm');
    assert.equal(cpuTemperatureLevel(79), 'calm');
    assert.equal(cpuTemperatureLevel(80), 'warm');
    assert.equal(cpuTemperatureLevel(95), 'hot');
    assert.equal(cpuTemperatureLevel(NaN), 'calm');
    assert.equal(storageLevel(0.75), 'warm');
    assert.equal(temperatureLevel(60), 'warm');
});

test('timestamped history holds sixty seconds at every supported interval', () => {
    for (const [interval, count] of [[1, 60], [2, 30], [5, 12], [10, 6]]) {
        let history = [];
        for (let index = 0; index < count + 5; index++)
            history = pushHistory(history, index, index * interval * 1000, interval);
        assert.equal(history.length, count, `${interval}s interval`);
        assert.equal(history.at(-1).value, count + 4);
        assert.ok(history[0].at >= (count + 4) * interval * 1000 - 60000);
    }
});

test('history clears only after a gap over sixty seconds and omits invalid samples', () => {
    const first = pushHistory([], 10, 0, 2);
    assert.equal(pushHistory(first, 20, 60000, 2).length, 2);
    assert.deepEqual(pushHistory(first, 20, 60001, 2), [{at: 60001, value: 20}]);
    assert.deepEqual(pushHistory(first, NaN, 2000, 2), first);
    assert.deepEqual(pushHistory(first, 20, NaN, 2), first);
});

test('availability distinguishes an idle zero from an invalid sample and supports older daemons', () => {
    assert.equal(metricAvailable(true, 0), true);
    assert.equal(metricAvailable(false, 0), false);
    assert.equal(metricAvailable(true, NaN), false);
    assert.equal(metricAvailable(undefined, 0), true);
    assert.equal(metricAvailable(undefined, NaN), false);
    assert.equal(metricAvailable(undefined, null), false);
    assert.equal(metricAvailable(true, null), false);
});

test('fan scale uses the recent peak with a 1000 RPM floor', () => {
    assert.equal(FAN_SCALE_FLOOR, 1000);
    assert.equal(fanScale([]), 1000);
    assert.equal(fanScale([0, 500]), 1000);
    assert.equal(fanScale([800, 1200]), 1200);
    assert.equal(fanLevel(500, fanScale([500])), 0.5);
    assert.equal(fanLevel(0, 1000), 0);
    assert.equal(fanLevel(1500, 1000), 1);
    assert.equal(fanLevel(NaN, 1000), 0);
});

test('fan RPM formatting distinguishes a stopped fan from an unavailable reading', () => {
    assert.equal(formatFanRpm(0), '0 RPM');
    assert.equal(formatFanRpm(1240), '1240 RPM');
    for (const rpm of [null, undefined, NaN, Infinity, -1, 1.5, '1000'])
        assert.equal(formatFanRpm(rpm), 'Not available');
});

test('fan graph lines keep absolute RPM relative to the recent peak and time span', () => {
    const lines = fanGraphLines([
        {at: 0, value: 0},
        {at: 30000, value: 500},
        {at: 60000, value: 1000},
    ], 60000);
    assert.deepEqual(lines, [[0, 0], [0.5, 0.5], [1, 1]]);
    const quiet = fanGraphLines([{at: 1000, value: 100}], 1000);
    assert.deepEqual(quiet, [[1, 0.1]], 'a quiet fan is not amplified to full scale');
});

test('fan histories keep independent IDs at every supported interval', () => {
    for (const [interval, count] of [[1, 60], [2, 30], [5, 12], [10, 6]]) {
        const histories = new Map([['hwmon0-fan1', []], ['hwmon1-fan1', []]]);
        for (let index = 0; index < count + 5; index++) {
            for (const [id, history] of histories)
                histories.set(id, pushHistory(history, id === 'hwmon0-fan1' ? index : 1000 + index,
                    index * interval * 1000, interval));
        }
        for (const [id, history] of histories) {
            assert.equal(history.length, count, `${id} at ${interval}s`);
            assert.equal(history.at(-1).value, id === 'hwmon0-fan1' ? count + 4 : 1000 + count + 4);
        }
    }
});

test('fan history records valid zero, omits invalid samples, and clears a gap over sixty seconds', () => {
    let history = pushHistory([], 0, 0, 2);
    history = pushHistory(history, NaN, 1000, 2);
    assert.equal(history.length, 1);
    assert.equal(history[0].value, 0);
    history = pushHistory(history, 800, 60001, 2);
    assert.deepEqual(history, [{at: 60001, value: 800}]);
    assert.deepEqual(pushHistory(history, NaN, 120002, 2), []);
});
