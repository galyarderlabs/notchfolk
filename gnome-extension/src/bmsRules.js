// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

export const BMS_UUID = 'blur-my-shell@aunetx';
const DEFAULT_PIPELINE = 'pipeline_default';
const RADIUS = 30;
const BRIGHTNESS = 0.6;
const MAX_RADIUS = 48;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function panelPipeline(panel, dark) {
    const auto = panel['pipeline-auto-mode'] && (dark ? panel['pipeline-dark'] : panel['pipeline-light']);
    return auto || panel.pipeline || DEFAULT_PIPELINE;
}

const number = value => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const rgba = value => (Array.isArray(value) && value.length >= 3 && value.slice(0, 4).every(part => number(part) !== null)
    ? [...value.slice(0, 3).map(part => clamp(part, 0, 1)), clamp(value[3] ?? 1, 0, 1)] : null);

export function followedLook(effects) {
    let radius = null, brightness = null, color = null;
    for (const effect of Array.isArray(effects) ? effects : []) {
        const params = effect?.params ?? {};
        radius ??= number(params.unscaled_radius) ?? number(params.radius) ?? number(params.blur_radius);
        brightness ??= number(params.brightness);
        color ??= rgba(params.color) ?? rgba(params.tint_color);
    }
    return {
        radius: clamp(radius ?? RADIUS, 0, MAX_RADIUS),
        brightness: clamp(brightness ?? BRIGHTNESS, 0, 1),
        color: color && color[3] > 0 ? color : null,
    };
}

export function legacyLook(root, panel) {
    const from = panel.customize ? panel : root;
    return followedLook([{params: {radius: from.sigma, brightness: from.brightness}}]);
}

export function sameLook(a, b) {
    if (!a || !b)
        return a === b;
    return a.radius === b.radius && a.brightness === b.brightness && String(a.color) === String(b.color);
}
