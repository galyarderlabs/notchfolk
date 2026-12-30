// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

const GLASS_FALLBACKS = [[153, 177, 204], [198, 165, 229], [224, 118, 126]];
const PLAIN = [255, 255, 255];

export function iconColor(pixels, width, height, rowstride) {
    let [red, green, blue, weight] = [0, 0, 0, 0];
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const at = y * rowstride + x * 4;
            const [r, g, b, alpha] = [pixels[at], pixels[at + 1], pixels[at + 2], pixels[at + 3]];
            const most = Math.max(r, g, b);
            const vivid = most - Math.min(r, g, b);
            if (alpha < 128 || vivid < 40 || most < 60)
                continue;
            red += r * vivid;
            green += g * vivid;
            blue += b * vivid;
            weight += vivid;
        }
    }
    if (!weight)
        return null;
    const color = [red, green, blue].map(sum => sum / weight);
    const lift = Math.max(1, 200 / Math.max(...color));
    return color.map(channel => Math.min(255, Math.round(channel * lift)));
}

export function barColor(color, place, glass) {
    if (glass && place >= 4)
        return 'rgba(255, 255, 255, 0.45)';
    const rgb = glass && place > 0
        ? color?.map(channel => Math.round(channel * 0.64 + 255 * 0.36)) ?? GLASS_FALLBACKS[place - 1]
        : glass ? PLAIN : color ?? PLAIN;
    const [red, green, blue] = rgb;
    return `rgb(${red}, ${green}, ${blue})`;
}
