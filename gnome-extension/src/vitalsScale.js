// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The Vitals page's rules, kept apart so tests run them anywhere (tests/): how long a meter
// glides, how a temperature and a storage bar are levelled for their colour, and how the network
// graph scales. The rates the daemon publishes have no fixed maximum to measure against, so the
// graph scales each sample against the busiest recent one; the figures beside the graph stay
// absolute.

/** How long (ms) a meter glides from one share to another: a nudge is quick, a full swing settles,
 * and neither waits out a long sample interval — the bar arrives, then holds until the next sample. */
export function meterDuration(from, to) {
    const delta = Math.abs((Number.isFinite(to) ? to : 0) - (Number.isFinite(from) ? from : 0));
    return Math.round(120 + 380 * Math.min(1, delta));
}

/** How full a storage bar is, for its colour: 'calm' below 75%, 'warm' from 75, 'hot' from 90 — the
 * bar that is filling up says so at a glance. */
export function storageLevel(share) {
    if (!(share >= 0.75))
        return 'calm';
    return share >= 0.9 ? 'hot' : 'warm';
}

/** How hot a temperature (°C) is, for its colour and its word: 'none' when no sensor reads (0 or
 * below), 'cool' below 60, 'warm' from 60, 'hot' from 75. The temperature has no meter of its own,
 * so this is its only warning. */
export function temperatureLevel(celsius) {
    if (celsius <= 0)
        return 'none';
    if (celsius >= 75)
        return 'hot';
    if (celsius >= 60)
        return 'warm';
    return 'cool';
}

/** A temperature level's colour: green, amber, red — the one vital that can hurt; null when there
 * is no reading to colour. */
export function temperatureColor(level) {
    if (level === 'hot')
        return '#ff6961';
    if (level === 'warm')
        return '#ffb748';
    if (level === 'cool')
        return '#7dd87d';
    return null;
}

/** A temperature level in words, so the colour is never the only signal. */
export function temperatureBand(level) {
    if (level === 'hot')
        return 'Hot';
    if (level === 'warm')
        return 'Warm';
    if (level === 'cool')
        return 'Cool';
    return 'No sensor';
}

/** The busiest rate in a rolling window of samples (0 when none is usable). */
export function networkPeak(samples) {
    let peak = 0;
    for (const sample of samples) {
        if (Number.isFinite(sample) && sample > peak)
            peak = sample;
    }
    return peak;
}

/** A rate as a share of the window's peak (0..1): the graph is relative to recent traffic, which has no
 * fixed maximum; 0 when the rate or the peak is unusable. */
export function networkLevel(rate, peak) {
    if (!Number.isFinite(rate) || !Number.isFinite(peak) || !(peak > 0) || !(rate > 0))
        return 0;
    return Math.min(1, rate / peak);
}

export function metricAvailable(flag, value) {
    return flag === undefined ? Number.isFinite(value) : flag === true && Number.isFinite(value);
}

export const NETWORK_SCALE_FLOOR = 64 * 1024;

export function networkScale(samples) {
    return Math.max(NETWORK_SCALE_FLOOR, networkPeak(samples));
}

export const FAN_SCALE_FLOOR = 1000;

export function fanScale(samples) {
    return Math.max(FAN_SCALE_FLOOR, networkPeak(samples));
}

export function fanLevel(rpm, peak) {
    return networkLevel(rpm, peak);
}

export function formatFanRpm(rpm) {
    return Number.isInteger(rpm) && rpm >= 0 ? `${rpm} RPM` : 'Not available';
}

export function fanGraphLines(history, newest, span = 60000) {
    const peak = fanScale(history.map(point => point.value));
    return history.map(point => [
        1 - (newest - point.at) / span,
        fanLevel(point.value, peak),
    ]);
}

export function loadLevel(share) {
    if (!(share >= 0.7))
        return 'calm';
    return share >= 0.9 ? 'hot' : 'warm';
}

export function cpuTemperatureLevel(degrees) {
    if (!(degrees >= 80))
        return 'calm';
    return degrees >= 95 ? 'hot' : 'warm';
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

export function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0)
        return '—';
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
        value /= 1024;
        unit++;
    }
    const digits = unit === 0 || value >= 100 ? 0 : 1;
    return `${value.toFixed(digits)} ${BYTE_UNITS[unit]}`;
}

export function formatBytesOf(used, total) {
    const whole = formatBytes(total);
    if (whole === '—' || !Number.isFinite(used) || used < 0)
        return '—';
    const unit = whole.split(' ')[1];
    const value = used / 1024 ** BYTE_UNITS.indexOf(unit);
    return `${value.toFixed(unit === 'B' || value >= 100 ? 0 : 1)} / ${whole}`;
}

export function formatRate(bytesPerSecond) {
    const size = formatBytes(bytesPerSecond);
    return size === '—' ? size : `${size}/s`;
}

export function pushHistory(history, value, at, intervalSeconds) {
    if (!Number.isFinite(at))
        return history;
    const interval = [1, 2, 5, 10].includes(intervalSeconds) ? intervalSeconds : 2;
    const capacity = Math.round(60000 / (interval * 1000));
    const recent = history.filter(point => Number.isFinite(point?.at) && Number.isFinite(point?.value) &&
        point.value >= 0 && at >= point.at && at - point.at <= 60000);
    if (Number.isFinite(value) && value >= 0)
        recent.push({at, value});
    return recent.slice(-capacity);
}
