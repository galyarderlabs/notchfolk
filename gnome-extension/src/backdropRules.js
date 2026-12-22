// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

export const LIGHT_ABOVE = 0.62;
export const DARK_BELOW = 0.54;

export function barStrip(image, monitor, barHeight, mode) {
    if (!(image?.width > 0 && image.height > 0 && monitor?.width > 0 && monitor.height > 0 && barHeight > 0))
        return null;
    const fit = {
        zoom: Math.max(monitor.width / image.width, monitor.height / image.height),
        spanned: Math.max(monitor.width / image.width, monitor.height / image.height),
        scaled: Math.min(monitor.width / image.width, monitor.height / image.height),
        centered: 1,
    };
    let left, right, top, bottom;
    if (mode === 'stretched') {
        [left, right, top, bottom] = [0, image.width, 0, barHeight * image.height / monitor.height];
    } else if (mode in fit) {
        const scale = fit[mode];
        const x0 = (image.width - monitor.width / scale) / 2;
        const y0 = (image.height - monitor.height / scale) / 2;
        [left, right, top, bottom] = [x0, x0 + monitor.width / scale, y0, y0 + barHeight / scale];
    } else {
        return null;
    }
    left = Math.max(0, left);
    top = Math.max(0, top);
    right = Math.min(image.width, right);
    bottom = Math.min(image.height, bottom);
    return right - left > 0 && bottom - top > 0 ? {x: left, y: top, width: right - left, height: bottom - top} : null;
}

export function meanLuminance(pixels, {width, height, rowstride, channels}, strip) {
    const x0 = Math.min(width - 1, Math.floor(strip.x));
    const y0 = Math.min(height - 1, Math.floor(strip.y));
    const x1 = Math.max(x0 + 1, Math.min(width, Math.ceil(strip.x + strip.width)));
    const y1 = Math.max(y0 + 1, Math.min(height, Math.ceil(strip.y + strip.height)));
    let sum = 0;
    for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
            const at = y * rowstride + x * channels;
            sum += 0.2126 * pixels[at] + 0.7152 * pixels[at + 1] + 0.0722 * pixels[at + 2];
        }
    }
    return sum / ((x1 - x0) * (y1 - y0) * 255);
}

export function isLight(luminance, was = false) {
    return luminance > (was ? DARK_BELOW : LIGHT_ABOVE);
}
