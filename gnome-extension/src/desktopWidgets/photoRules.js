// SPDX-License-Identifier: GPL-3.0-or-later

export const PHOTO_SOURCE = 'desktop-widget-photo-source';
export const PHOTO_INTERVAL_MS = 10 * 60 * 1000;

export function photoNames(names) {
    return names.filter(name => !name.startsWith('.') && /\.(avif|bmp|gif|hei[cf]|jpe?g|png|tiff?|webp)$/i.test(name))
        .sort((a, b) => a.localeCompare(b, undefined, {numeric: true}));
}

export function photoRotation(paths, now) {
    const next = paths.length ? Math.floor(now / PHOTO_INTERVAL_MS) % paths.length : 0;
    return [...paths.slice(next), ...paths.slice(0, next)];
}
