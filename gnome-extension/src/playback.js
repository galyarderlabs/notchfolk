// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// Helpers for the daemon's `NowPlaying` and `Lyrics` state.

import {DesktopAppInfo} from './appInfo.js';
import {nowMs} from './format.js';
import {msUntilLineAt, msUntilSecondTurnsAt, positionMsAt} from './playbackRules.js';

export {lengthMs, lineIndexAt} from './playbackRules.js';

/** Whether a player is up and playing right now. */
export function isPlaying(nowPlaying) {
    return nowPlaying?.available && nowPlaying.status === 'Playing';
}

/** Whether a player is up with a titled track, playing or paused. */
export function hasTrack(nowPlaying) {
    return nowPlaying?.available && Boolean(nowPlaying.title);
}

/** Whether the closed island shows it: a track, but not a browser's video or voice note that is over. */
export function showsClosed(nowPlaying) {
    return hasTrack(nowPlaying) && !nowPlaying.resting;
}

/** The playback position now (ms), advanced in real time from the daemon's last sample while playing. */
export function positionMs(nowPlaying) {
    return positionMsAt(nowPlaying, nowMs());
}

/** Milliseconds until the line after `index` starts at the current playback speed, or null if none (or stalled). */
export function msUntilLine(nowPlaying, lines, index) {
    return msUntilLineAt(nowPlaying, lines, index, nowMs());
}

/** Milliseconds until the elapsed or remaining whole second shown turns at the current speed, or null if stalled. */
export function msUntilSecondTurns(nowPlaying) {
    return msUntilSecondTurnsAt(nowPlaying, nowMs());
}

/** The playing app per player, looked up once: `desktop_entry|identity`. */
const playerApps = new Map();
/** Players remembered at most; the oldest goes first. */
const MAX_PLAYER_APPS = 20;

/** The playing app, from the player's desktop entry or else its name (Chrome gives only "Chrome"); or null. */
export function playerApp({desktop_entry: entry, identity}) {
    const key = `${entry}|${identity}`;
    if (!playerApps.has(key)) {
        const ids = [];
        if (entry)
            ids.push(`${entry}.desktop`);
        if (identity)
            ids.push(...DesktopAppInfo.search(identity).flat());
        let app = null;
        for (const id of ids) {
            app = DesktopAppInfo.new(id);
            if (app)
                break;
        }
        if (playerApps.size >= MAX_PLAYER_APPS)
            playerApps.delete(playerApps.keys().next().value);
        playerApps.set(key, app);
    }
    return playerApps.get(key);
}
