// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {
    LEGACY_METRICS,
    METRICS,
    fanReadings,
    metricFresh,
    requiredMetrics,
    sampledMetrics,
    vitalsConfig,
} from '../../gnome-extension/src/vitalsConfig.js';

test('legacy and current metric IDs stay separate and deterministic', () => {
    assert.deepEqual(LEGACY_METRICS, [
        'cpu', 'memory', 'swap', 'temperature', 'network', 'disk',
        'uptime', 'load', 'processes', 'cpu_frequency', 'gpu',
    ]);
    assert.deepEqual(METRICS, [...LEGACY_METRICS, 'fan']);
    assert.notStrictEqual(METRICS, LEGACY_METRICS);
});

test('the full page requests More, enabled cards, CPU heat, and fan independently', () => {
    assert.deepEqual(requiredMetrics({page: true}), [
        'swap', 'disk', 'uptime', 'load', 'processes', 'cpu_frequency',
    ]);
    assert.deepEqual(requiredMetrics({
        page: true,
        flags: {cpu: true, gpu: true, memory: true, network: true},
        fan: true,
    }), METRICS);
    assert.deepEqual(requiredMetrics({page: true, flags: {cpu: true}}), [
        'cpu', 'swap', 'temperature', 'disk', 'uptime', 'load', 'processes', 'cpu_frequency',
    ]);
});

test('Home and closed-island consumers union in metric order without duplicates', () => {
    assert.deepEqual(requiredMetrics({home: 'bars'}), ['cpu', 'memory', 'temperature']);
    assert.deepEqual(requiredMetrics({home: 'tiles'}), [
        'cpu', 'memory', 'temperature', 'disk', 'gpu',
    ]);
    assert.deepEqual(requiredMetrics({closed: 'cpu'}), ['cpu']);
    assert.deepEqual(requiredMetrics({closed: 'temperature'}), ['temperature']);
    assert.deepEqual(requiredMetrics({
        page: true,
        flags: {cpu: true},
        home: 'tiles',
        closed: 'temperature',
    }), [
        'cpu', 'memory', 'swap', 'temperature', 'disk',
        'uptime', 'load', 'processes', 'cpu_frequency', 'gpu',
    ]);
});

test('no visible consumer requests nothing even when flags and fan are on', () => {
    assert.deepEqual(requiredMetrics(), []);
    assert.deepEqual(requiredMetrics({
        page: false,
        home: null,
        closed: 'none',
        flags: {cpu: true, gpu: true, memory: true, network: true},
        fan: true,
    }), []);
});

test('config serialization filters order and duplicates, falls back to two seconds, and omits disabled metrics', () => {
    assert.deepEqual(JSON.parse(vitalsConfig({
        enabled: true,
        intervalSeconds: 5,
        metrics: ['gpu', 'cpu', 'fan', 'cpu'],
    })), {enabled: true, interval_seconds: 5, metrics: ['cpu', 'gpu', 'fan']});
    assert.deepEqual(JSON.parse(vitalsConfig({
        enabled: true,
        intervalSeconds: 3,
        metrics: ['memory'],
    })), {enabled: true, interval_seconds: 2, metrics: ['memory']});
    assert.deepEqual(JSON.parse(vitalsConfig({
        enabled: false,
        intervalSeconds: 99,
        metrics: [],
    })), {enabled: false, interval_seconds: 2});
});

test('absent sampled_metrics is the legacy eleven, while a present list is exact', () => {
    const legacy = sampledMetrics({});
    assert.deepEqual([...legacy], LEGACY_METRICS);
    assert.equal(metricFresh({}, 'cpu'), true);
    assert.equal(metricFresh({}, 'fan'), false);

    const current = {sampled_metrics: ['cpu', 'fan']};
    assert.equal(metricFresh(current, 'cpu'), true);
    assert.equal(metricFresh(current, 'fan'), true);
    assert.equal(metricFresh(current, 'memory'), false);
    assert.equal(metricFresh({sampled_metrics: []}, 'cpu'), false);
});

test('fan readings distinguish older peers, no channels, and returned channels', () => {
    const fans = [{id: 'hwmon0-fan1', label: 'CPU fan', rpm: 0}];
    assert.equal(fanReadings({fans}), null, 'an older daemon cannot make fan data fresh');
    assert.equal(fanReadings({sampled_metrics: ['cpu'], fans}), null);
    assert.equal(fanReadings({sampled_metrics: ['fan'], fans: null}), null);
    assert.deepEqual(fanReadings({sampled_metrics: ['fan'], fans: []}), []);
    assert.deepEqual(fanReadings({sampled_metrics: ['fan'], fans}), fans);
    assert.deepEqual(fanReadings({sampled_metrics: ['fan'], fans: [{...fans[0], rpm: null}]}), [
        {id: 'hwmon0-fan1', label: 'CPU fan', rpm: null},
    ]);
});

test('fan is requested only by the visible full page, never by Home or the closed island', () => {
    assert.ok(requiredMetrics({page: true, fan: true}).includes('fan'));
    assert.ok(!requiredMetrics({page: true, fan: false}).includes('fan'));
    assert.deepEqual(requiredMetrics({home: 'bars', fan: true}), ['cpu', 'memory', 'temperature']);
    assert.deepEqual(requiredMetrics({home: 'tiles', fan: true}), [
        'cpu', 'memory', 'temperature', 'disk', 'gpu',
    ]);
    assert.deepEqual(requiredMetrics({closed: 'cpu', fan: true}), ['cpu']);
    assert.deepEqual(requiredMetrics({closed: 'temperature', fan: true}), ['temperature']);
});

test('a desktop vitals card requests CPU, memory and disk alongside existing consumers', () => {
    assert.deepEqual(requiredMetrics({desktop: true}), ['cpu', 'memory', 'disk']);
    assert.deepEqual(requiredMetrics({desktop: true, home: 'bars'}), ['cpu', 'memory', 'temperature', 'disk']);
});
