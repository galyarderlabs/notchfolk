// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian

// The timer's typed lengths, kept apart so tests run it anywhere (tests/).

import * as Palette from './palette.js';

/** The minutes typed in `text`, kept to `min`..`max`; null when it holds no number. */
export function typedMinutes(text, min, max) {
    const trimmed = String(text).trim();
    if (!/^\d+$/.test(trimmed))
        return null;
    return Math.min(max, Math.max(min, Number.parseInt(trimmed, 10)));
}

/** The share of the phase still to run at `nowMs`, 0..1, counted from its end while it runs (notchfolkd's State). */
export function leftOf(state, nowMs) {
    if (!state || !(state.duration_ms > 0))
        return 0;
    const remaining = state.running ? state.ends_at_ms - nowMs : state.remaining_ms;
    return Math.min(1, Math.max(0, remaining / state.duration_ms));
}

/** The phase's colour: orange while focusing on Black, white on a translucent look, and green on every break. */
export function timerColor(phase, translucent = false) {
    if (phase !== 'focus' && phase !== 'idle')
        return Palette.GREEN;
    return translucent ? Palette.WHITE : Palette.ORANGE;
}
