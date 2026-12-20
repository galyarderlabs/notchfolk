// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The network graph's scaling, kept apart so tests run it anywhere (tests/). The rates the daemon
// publishes have no fixed maximum to measure against, so the graph scales each sample against the
// busiest recent one; the figures beside the graph stay absolute.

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
