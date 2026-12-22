// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian

// The timer's typed lengths, kept apart so tests run it anywhere (tests/).

import * as Palette from './palette.js';

export const LENGTHS = [
    {key: 'focus_minutes', label: 'Work', min: 1, max: 180, held: true,
        field: 'Set work minutes', less: 'Shorter work', more: 'Longer work'},
    {key: 'short_break_minutes', label: 'Break', min: 1, max: 60, held: true,
        field: 'Set break minutes', less: 'Shorter break', more: 'Longer break'},
    {key: 'long_break_minutes', label: 'Long break', min: 1, max: 120, held: true,
        field: 'Set long break minutes', less: 'Shorter long break', more: 'Longer long break'},
    {key: 'sessions_before_long_break', label: 'Sessions', min: 1, max: 12, held: false,
        field: 'Set sessions before a long break', less: 'Fewer sessions', more: 'More sessions'},
];

export const SWITCHES = [
    {key: 'auto_start_breaks', label: 'Auto-start breaks'},
    {key: 'auto_start_focus', label: 'Auto-start focus'},
];

export const PRESETS = [
    {focus_minutes: 25, short_break_minutes: 5},
    {focus_minutes: 50, short_break_minutes: 10},
    {focus_minutes: 90, short_break_minutes: 15},
];

export function presetName(preset) {
    return `${preset.focus_minutes} / ${preset.short_break_minutes}`;
}

export function presetOf(config) {
    return PRESETS.findIndex(preset => Object.keys(preset).every(key => config?.[key] === preset[key]));
}

export function roundOf(state) {
    const total = Math.max(1, state?.sessions_before_long_break ?? 4);
    const done = Math.min(total, Math.max(0, state?.completed_sessions ?? 0));
    const working = !state || state.phase === 'idle' || state.phase === 'focus';
    return {total, done, working, now: Math.min(total, working ? done + 1 : Math.max(1, done))};
}

export function roundNote(state, config, endsAt) {
    const idle = !state || state.phase === 'idle';
    if (idle) {
        if (!config)
            return '';
        return `${config.focus_minutes} min focus · ${config.short_break_minutes} min break`;
    }
    const what = state.phase === 'focus'
        ? config ? `${config.short_break_minutes} min break next` : 'Focus'
        : state.phase === 'long_break' ? 'Long break' : 'Break';
    return `${what} · ${state.running && endsAt ? `ends ${endsAt}` : 'paused'}`;
}

export function stepped(length, value, step) {
    return Math.min(length.max, Math.max(length.min, (value ?? length.min) + step));
}

export function heldNow(length, phase) {
    return length.held && Boolean(phase) && phase !== 'idle';
}

export function canStep(length, value, step) {
    return value === undefined || value === null ? false : stepped(length, value, step) !== value;
}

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
