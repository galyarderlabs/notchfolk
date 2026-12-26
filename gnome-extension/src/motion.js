// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

export const MOTION_MS = 550;
export const MOTION_MIN_MS = 250, MOTION_MAX_MS = 1000;

const STIFFNESS = 155;
const DAMPING = 25;

export const GENTLE = {stiffness: STIFFNESS, damping: DAMPING, pace: 1};

export function setMotionTime(ms) {
    const pace = MOTION_MS / Math.min(MOTION_MAX_MS, Math.max(MOTION_MIN_MS, ms));
    Object.assign(GENTLE, {stiffness: STIFFNESS * pace * pace, damping: DAMPING * pace, pace});
}

export function paced(ms) {
    return Math.round(ms / GENTLE.pace);
}

/** What answers a touch, each with its time (ms) and Clutter's name for its curve: quick to go down, slower to come
 * back, none past its end. Fixed, whatever speed the island opens at: a button is a button at every speed. */
export const TOUCH = {
    press: {ms: 80, curve: 'EASE_OUT_QUAD'},
    release: {ms: 200, curve: 'EASE_OUT_CUBIC'},
    iconOut: {ms: 70, curve: 'EASE_IN_QUAD'},
    iconIn: {ms: 170, curve: 'EASE_OUT_CUBIC'},
    appear: {ms: 180, curve: 'EASE_OUT_CUBIC'},
    move: {ms: 220, curve: 'EASE_OUT_CUBIC'},
};

const PRESS_DEPTH = 4;
const PRESS_MOST = 0.16;
export const SWAP_SCALE = 0.6;
export const PRESS_DIM = 185;

export function pressScale(extent) {
    return 1 - Math.min(PRESS_MOST, PRESS_DEPTH / Math.max(1, extent));
}

const GLIDE_FROM = 4;
const GLIDE_AFTER_MS = 300;

export function glides(px, ms) {
    return Math.abs(px) >= GLIDE_FROM && ms >= GLIDE_AFTER_MS;
}

export function boxBetween(from, to, t) {
    const at = key => from[key] + (to[key] - from[key]) * t;
    return {x: at('x'), y: at('y'), width: at('width'), height: at('height')};
}
