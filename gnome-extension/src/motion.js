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
