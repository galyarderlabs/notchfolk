// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import {metricFresh} from './vitalsConfig.js';
import {metricAvailable} from './vitalsScale.js';

export const TILES = [['cpu', 'CPU'], ['gpu', 'GPU'], ['memory', 'Memory'], ['disk', 'Disk']];

export function shownTiles(readings) {
    return TILES.map(([name]) => name).filter(name => readings[name]?.available === true);
}

export function tilePlaces(count, {width, height, gap}) {
    const columns = count > 2 ? 2 : 1;
    const wide = Math.floor((width - gap * (columns - 1)) / columns);
    const tall = Math.floor((height - gap) / 2);
    return Array.from({length: count}, (_, at) => {
        const column = at % columns;
        const across = column === 0 && at === count - 1;
        return {
            x: column * (width - wide),
            y: Math.floor(at / columns) * (tall + gap),
            width: across ? width : wide,
            height: tall,
        };
    });
}

const TILE = {
    standard: {ring: 28, least: 20, inset: 8, tight: 5, words: 41, beside: 68},
    large: {ring: 36, least: 26, inset: 10, tight: 6, words: 45, beside: 76},
};

export function tileParts(width, large) {
    const {ring, least, inset, tight, words, beside} = large ? TILE.large : TILE.standard;
    if (width >= 3 * inset + ring + words)
        return {x: inset, ring, words: 2 * inset + ring, beside: width >= 3 * inset + ring + beside};
    const size = Math.max(least, Math.min(ring, 2 * Math.floor((width - words - 2 * tight - 2) / 2)));
    return {x: tight, ring: size, words: 2 * tight + size, beside: false};
}

export function homeReadings(vitals, unit = 'C') {
    const shownUnit = unit === 'F' ? 'F' : 'C';
    const cpuOK = metricFresh(vitals, 'cpu') &&
        metricAvailable(vitals?.cpu_available, vitals?.cpu_percent);
    const celsius = metricFresh(vitals, 'temperature') &&
        Number.isFinite(vitals?.temperature_c) && vitals.temperature_c > 0
        ? vitals.temperature_c : null;
    const memoryOK = metricFresh(vitals, 'memory') &&
        Number.isFinite(vitals?.memory_total_bytes) && vitals.memory_total_bytes > 0 &&
        Number.isFinite(vitals?.memory_used_bytes) && vitals.memory_used_bytes >= 0;
    const gpuOK = metricFresh(vitals, 'gpu') && Number.isFinite(vitals?.gpu_percent);
    const diskOK = metricFresh(vitals, 'disk') &&
        Number.isFinite(vitals?.disk_total_bytes) && vitals.disk_total_bytes > 0 &&
        Number.isFinite(vitals?.disk_used_bytes) && vitals.disk_used_bytes >= 0;
    const memoryShare = memoryOK ? vitals.memory_used_bytes / vitals.memory_total_bytes : 0;
    const diskShare = diskOK ? vitals.disk_used_bytes / vitals.disk_total_bytes : 0;
    return {
        cpu: {
            available: cpuOK,
            share: cpuOK ? vitals.cpu_percent / 100 : 0,
            text: cpuOK ? `${Math.round(vitals.cpu_percent)}%` : '—',
            degrees: celsius === null ? null : Math.round(shownUnit === 'F' ? celsius * 9 / 5 + 32 : celsius),
            celsius,
            unit: shownUnit,
        },
        gpu: {
            available: gpuOK,
            share: gpuOK ? vitals.gpu_percent / 100 : 0,
            text: gpuOK ? `${Math.round(vitals.gpu_percent)}%` : '—',
            degrees: null,
        },
        memory: {
            available: memoryOK,
            share: memoryShare,
            text: memoryOK ? `${Math.round(memoryShare * 100)}%` : '—',
            degrees: null,
        },
        disk: {
            available: diskOK,
            share: diskShare,
            text: diskOK ? `${Math.round(diskShare * 100)}%` : '—',
            degrees: null,
        },
    };
}
