// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {test} from 'node:test';

import {TILES, homeReadings, shownTiles, tileParts, tilePlaces} from '../../gnome-extension/src/vitalsTileRules.js';
import {cpuTemperatureLevel, loadLevel, storageLevel} from '../../gnome-extension/src/vitalsScale.js';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const available = {available: true, share: 0.5, text: '50%'};
const unavailable = {available: false, share: 0, text: '—'};
const vitals = {
    sampled_metrics: ['cpu', 'memory', 'temperature', 'disk', 'gpu'],
    cpu_available: true,
    cpu_percent: 72,
    temperature_c: 80,
    memory_total_bytes: 200,
    memory_used_bytes: 100,
    gpu_percent: 90,
    disk_total_bytes: 400,
    disk_used_bytes: 300,
};

test('tiles use CPU, GPU, memory, disk order and omit only unavailable readings', () => {
    assert.deepEqual(TILES, [['cpu', 'CPU'], ['gpu', 'GPU'], ['memory', 'Memory'], ['disk', 'Disk']]);
    assert.deepEqual(shownTiles({cpu: available, gpu: available, memory: available, disk: available}),
        ['cpu', 'gpu', 'memory', 'disk']);
    assert.deepEqual(shownTiles({cpu: available, gpu: unavailable, memory: available, disk: available}),
        ['cpu', 'memory', 'disk']);
    assert.deepEqual(shownTiles({cpu: null, gpu: unavailable, memory: null, disk: unavailable}), []);
});

test('four tiles go two by two, three close up with the last across, and one or two use one column', () => {
    const rows = count => {
        const places = tilePlaces(count, {width: 148, height: 94, gap: 6});
        return [...new Set(places.map(place => place.y))]
            .map(y => places.filter(place => place.y === y).length);
    };
    assert.deepEqual([1, 2, 3, 4].map(rows), [[1], [1, 1], [2, 1], [2, 2]]);
    assert.deepEqual(tilePlaces(3, {width: 148, height: 94, gap: 6}), [
        {x: 0, y: 0, width: 71, height: 44},
        {x: 77, y: 0, width: 71, height: 44},
        {x: 0, y: 50, width: 148, height: 44},
    ]);
    for (const [width, height, gap] of [[148, 94, 6], [161, 94, 6], [333, 151, 6], [241, 141, 9]]) {
        for (let count = 0; count <= 4; count++) {
            const places = tilePlaces(count, {width, height, gap});
            assert.equal(places.length, count);
            for (const place of places) {
                assert.ok(Object.values(place).every(Number.isInteger));
                assert.equal(place.height, Math.floor((height - gap) / 2));
                assert.ok(place.x >= 0 && place.x + place.width <= width);
                assert.ok(place.y >= 0 && place.y + place.height <= height);
            }
        }
    }
});

test('Standard and Large tile parts preserve whole words and yield the ring in tight widths', () => {
    assert.deepEqual(tileParts(140, false), {x: 8, ring: 28, words: 44, beside: true});
    assert.deepEqual(tileParts(94, false), {x: 8, ring: 28, words: 44, beside: false});
    assert.deepEqual(tileParts(153, true), {x: 10, ring: 36, words: 56, beside: true});
    assert.deepEqual(tileParts(77, false), {x: 5, ring: 24, words: 34, beside: false});
    for (const [large, words] of [[false, 41], [true, 45]]) {
        for (let width = large ? 84 : 71; width < 340; width++) {
            const parts = tileParts(width, large);
            assert.ok(parts.x + parts.ring < parts.words);
            assert.ok(width - parts.words >= words, `${width}: ${width - parts.words} for the words`);
        }
    }
});

test('Home readings come only from fresh daemon metrics and retain their absolute shares', () => {
    const readings = homeReadings(vitals);
    assert.deepEqual(shownTiles(readings), ['cpu', 'gpu', 'memory', 'disk']);
    assert.deepEqual(readings.cpu, {
        available: true, share: 0.72, text: '72%', degrees: 80, celsius: 80, unit: 'C',
    });
    assert.equal(readings.gpu.share, 0.9);
    assert.equal(readings.gpu.text, '90%');
    assert.equal(readings.memory.share, 0.5);
    assert.equal(readings.memory.text, '50%');
    assert.equal(readings.disk.share, 0.75);
    assert.equal(readings.disk.text, '75%');

    const stale = homeReadings({...vitals, sampled_metrics: ['cpu']});
    assert.equal(stale.cpu.available, true);
    assert.equal(stale.cpu.degrees, null);
    assert.equal(stale.cpu.celsius, null);
    assert.equal(stale.gpu.available, false);
    assert.equal(stale.memory.available, false);
    assert.equal(stale.disk.available, false);
    assert.deepEqual(shownTiles(stale), ['cpu']);
    assert.deepEqual(shownTiles(homeReadings(null)), []);
});

test('older daemons use legacy freshness while invalid availability values stay omitted', () => {
    const legacy = { ...vitals };
    delete legacy.sampled_metrics;
    assert.deepEqual(shownTiles(homeReadings(legacy)), ['cpu', 'gpu', 'memory', 'disk']);
    const invalid = homeReadings({
        ...vitals,
        cpu_available: false,
        memory_total_bytes: 0,
        gpu_percent: null,
        disk_used_bytes: -1,
    });
    assert.deepEqual(shownTiles(invalid), []);
});

test('Fahrenheit changes display only, heat thresholds use raw Celsius, and invalid units fall back to C', () => {
    const fahrenheit = homeReadings(vitals, 'F');
    assert.equal(fahrenheit.cpu.degrees, 176);
    assert.equal(fahrenheit.cpu.celsius, 80);
    assert.equal(fahrenheit.cpu.unit, 'F');
    assert.equal(cpuTemperatureLevel(fahrenheit.cpu.celsius), 'warm');
    assert.equal(cpuTemperatureLevel(fahrenheit.cpu.degrees), 'hot');
    const fallback = homeReadings(vitals, 'K');
    assert.equal(fallback.cpu.degrees, 80);
    assert.equal(fallback.cpu.unit, 'C');
});

test('Notchfolk load, storage, and CPU heat thresholds remain independent', () => {
    assert.deepEqual([0, 0.69, 0.7, 0.89, 0.9, 1].map(loadLevel),
        ['calm', 'calm', 'warm', 'warm', 'hot', 'hot']);
    assert.deepEqual([0, 0.74, 0.75, 0.89, 0.9, 1].map(storageLevel),
        ['calm', 'calm', 'warm', 'warm', 'hot', 'hot']);
    assert.deepEqual([0, 79, 80, 94, 95, 110].map(cpuTemperatureLevel),
        ['calm', 'calm', 'warm', 'warm', 'hot', 'hot']);
});

test('the generated renderer keeps Notchfolk identity and passes raw Celsius to the heat threshold', () => {
    const renderer = read('src/pages/vitalsTiles.js');
    assert.match(renderer, /export const VitalsTiles = GObject\.registerClass\(/);
    assert.ok(renderer.includes('update({share, text, degrees = null, celsius = degrees, unit = \'C\'})'));
    assert.ok(renderer.includes('cpuTemperatureLevel(celsius)'));
    assert.ok(renderer.includes('`${degrees}°${unit}`'));
    assert.doesNotMatch(renderer, /systemMonitor|systemTileRules|isle|Isle|diskLevel|\btemperatureLevel\b/);
    assert.ok(renderer.includes('// Copyright (C) 2026 Galyarder Labs'));
    for (const name of ['cpu', 'gpu', 'memory', 'disk']) {
        const path = new URL(`../../gnome-extension/icons/notchfolk-${name}.svg`, import.meta.url);
        assert.ok(existsSync(path), `missing notchfolk-${name}.svg`);
        assert.doesNotMatch(readFileSync(path, 'utf8'), /isle|Isle/);
    }
});

test('tile colors and Standard, Large, and translucent CSS use the approved Vitals palette', () => {
    const palette = read('src/palette.js');
    assert.ok(palette.includes("export const YELLOW = rgb('ffb748');"));
    assert.ok(palette.includes("export const HOT = rgb('ff6961');"));
    const css = read('stylesheet.css');
    assert.ok(css.includes('.notchfolk-home-tile {'));
    assert.ok(css.includes('.notchfolk-home-tile-name.warm { color: #ffb748; }'));
    assert.ok(css.includes('.notchfolk-home-tile-name.hot { color: #ff6961; }'));
    assert.ok(css.includes('.notchfolk-page.notchfolk-large .notchfolk-home-tile-figure { font-size: 14.5px; }'));
    assert.ok(css.includes('.notchfolk-page.notchfolk-large .notchfolk-home-tile-name { font-size: 11px; }'));
    assert.ok(css.includes('#notchfolkIsland.notchfolk-translucent .notchfolk-home-tile-name'));
});
