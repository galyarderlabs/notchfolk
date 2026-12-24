// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

function rateOf(nowPlaying) {
    return nowPlaying.rate ?? 1;
}

export function positionMsAt(nowPlaying, atMs) {
    if (!nowPlaying?.available)
        return 0;
    let position = nowPlaying.position_us / 1000;
    if (nowPlaying.status === 'Playing')
        position += (atMs - nowPlaying.sampled_at_ms) * rateOf(nowPlaying);
    const length = nowPlaying.length_us / 1000;
    return length > 0 ? Math.min(Math.max(position, 0), length) : Math.max(position, 0);
}

export function lengthMs(nowPlaying) {
    return (nowPlaying?.length_us ?? 0) / 1000;
}

export function lineIndexAt(lines, position) {
    let low = 0;
    let high = lines.length - 1;
    let found = -1;
    while (low <= high) {
        const middle = (low + high) >> 1;
        if (lines[middle].time_ms <= position) {
            found = middle;
            low = middle + 1;
        } else {
            high = middle - 1;
        }
    }
    return found;
}

export function msUntilLineAt(nowPlaying, lines, index, atMs) {
    const next = lines[index + 1];
    const rate = rateOf(nowPlaying);
    if (!next || !(rate > 0))
        return null;
    return Math.max(0, (next.time_ms - positionMsAt(nowPlaying, atMs)) / rate);
}

export function msUntilSecondTurnsAt(nowPlaying, atMs) {
    const rate = rateOf(nowPlaying);
    if (!(rate > 0))
        return null;
    const position = positionMsAt(nowPlaying, atMs);
    const left = lengthMs(nowPlaying) - position;
    return Math.min(1000 - position % 1000, left > 0 ? left % 1000 || 1000 : Infinity) / rate;
}
