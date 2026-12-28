// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The time of day as GNOME's own clock keeps it: each minute (each second with GNOME's "seconds" on), on waking
// from suspend, and when the time zone or the 12/24-hour setting changes. One clock for the whole island, made while
// anything watches it. A shared timer supplies seconds when GNOME's seconds are off.

import GLib from 'gi://GLib';
import GnomeDesktop from 'gi://GnomeDesktop';

import {gnomeShowsSeconds, showsSeconds} from './format.js';

let clock = null;
let clockChanged = 0;
let ticker = 0;
const callbacks = new Map();

/** Calls `callback` whenever the time shown should change; returns how to stop. */
export function watchClock(callback, {seconds = false} = {}) {
    if (!clock) {
        clock = new GnomeDesktop.WallClock({time_only: true});
        // GNOME's seconds turned on or off: its clock tells, and Notchfolk's timer follows.
        clockChanged = clock.connect('notify::clock', () => syncTicker());
    }
    callbacks.set(callback, seconds);
    const id = clock.connect('notify::clock', () => callback());
    syncTicker();
    let stopped = false;
    return () => {
        if (stopped)
            return;
        stopped = true;
        callbacks.delete(callback);
        clock.disconnect(id);
        if (callbacks.size === 0) {
            clock.disconnect(clockChanged);
            clock.run_dispose();
            clock = null;
        }
        syncTicker();
    };
}

/** Shows every clock again now: Notchfolk's own clock settings changed. */
export function refreshClocks() {
    syncTicker();
    [...callbacks.keys()].forEach(callback => callback());
}

/** Notchfolk's own each-second timer, only while seconds show and GNOME's clock calls each minute alone. */
function syncTicker() {
    const wanted = callbacks.size > 0 && !gnomeShowsSeconds() &&
        (showsSeconds() || [...callbacks.values()].some(Boolean));
    if (wanted === Boolean(ticker))
        return;
    if (wanted) {
        tickAtNextSecond();
    } else {
        GLib.source_remove(ticker);
        ticker = 0;
    }
}

/** At the next whole second, as GNOME's clock ticks: every clock called, then the second after. */
function tickAtNextSecond() {
    const ms = 1000 - Math.floor(GLib.get_real_time() / 1000) % 1000;
    ticker = GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
        ticker = 0;
        const showSeconds = showsSeconds();
        for (const [callback, seconds] of [...callbacks]) {
            if (showSeconds || seconds)
                callback();
        }
        syncTicker();
        return GLib.SOURCE_REMOVE;
    });
}
