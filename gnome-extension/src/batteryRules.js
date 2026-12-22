// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

/** At or under this percentage a battery is low: its fill turns red unless it is charging. */
export const LOW_BATTERY = 20;

/** The sizes it is drawn at, body [width, height] in CSS px (the cap comes beside it): the Devices page, and Home's
 * Devices card. */
export const BATTERY_SIZES = {
    devices: [30, 14],
    home: [26, 12],
};

/** The fill's colour by state, [r, g, b, a] in 0..1. */
export const BATTERY_COLORS = {
    charging: [0x30 / 255, 0xd1 / 255, 0x58 / 255, 1],
    low: [1, 0x45 / 255, 0x3a / 255, 1],
    normal: [1, 1, 1, 0.92],
};

/** The outline and the cap while not full. */
export const BATTERY_OUTLINE = [1, 1, 1, 0.4];

/** The whole percentage shown for a reported level, 0 to 100; null for none (then nothing is shown). */
export function shownPercent(value) {
    if (value === null || value === undefined || !Number.isFinite(Number(value)))
        return null;
    return Math.min(100, Math.max(0, Math.round(Number(value))));
}

/** Which colour the fill takes: charging, low (and not charging), or normal. */
export function batteryState(percent, charging) {
    if (charging)
        return 'charging';
    return percent <= LOW_BATTERY ? 'low' : 'normal';
}

/** What a screen reader says for it. */
export function batteryName(percent, charging) {
    return `Battery ${percent}%${charging ? ', charging' : ''}`;
}

/** Where everything goes for a body `width` × `height` CSS px holding `percent`: the outline's line, the body's
 * corners, the inside the level fills (`fill` wide), the cap, the number's size and the actor's whole width. */
export function batteryGeometry(width, height, percent) {
    const line = 1.5;
    const radius = 0.3 * height;
    const inner = {x: line, y: line, width: width - 2 * line, height: height - 2 * line, radius: Math.max(0, radius - line)};
    const capWidth = Math.max(1.5, 0.1 * height);
    const capHeight = 0.38 * height;
    const cap = {x: width + 1, y: (height - capHeight) / 2, width: capWidth, height: capHeight};
    return {
        line,
        radius,
        inner,
        fill: inner.width * percent / 100,
        full: percent >= 100,
        cap,
        fontSize: 0.62 * height,
        total: cap.x + cap.width,
    };
}

/** The absolute M/L form of icons/notchfolk-bolt.svg's simple polygon. Its ink bounds in the 16 px box are
 * x=3.6..12.4 and y=1..15; the original SVG uses relative h/l/H commands between these absolute points. */
const BOLT = 'M9.2 1L3.6 9.1L7.2 9.1L6.6 15L12.4 6.7L8.7 6.7Z';
const BOLT_BOX = {x: 3.6, y: 1, width: 8.8, height: 14};

/** The bolt as drawing steps (['M', x, y], ['L', x, y], ['Z']), `height` tall with its top-left at `x`, `y`;
 * its width is `boltWidth(height)`. */
export function boltPath(x, y, height) {
    const k = height / BOLT_BOX.height;
    const at = (px, py) => [x + (px - BOLT_BOX.x) * k, y + (py - BOLT_BOX.y) * k];
    const steps = [];
    for (const [, op, args] of BOLT.matchAll(/([MLZ])([^MLZ]*)/g)) {
        const n = args.trim() ? args.trim().split(/[\s,]+/).map(Number) : [];
        steps.push(op === 'Z' ? ['Z'] : [op, ...at(n[0], n[1])]);
    }
    return steps;
}

/** Adds the NotchFolk bolt to a Cairo-like context at `x`, `y`, `height` tall. */
export function drawBolt(cr, x, y, height) {
    for (const [op, ...args] of boltPath(x, y, height)) {
        if (op === 'M')
            cr.moveTo(...args);
        else if (op === 'L')
            cr.lineTo(...args);
        else
            cr.closePath();
    }
}

/** How wide the bolt is when `height` tall. */
export function boltWidth(height) {
    return BOLT_BOX.width * height / BOLT_BOX.height;
}
