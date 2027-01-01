// SPDX-License-Identifier: GPL-3.0-or-later

export const PHOTO_SOURCE = 'desktop-widget-photo-source';
export const PHOTO_INTERVAL_MS = 10 * 60 * 1000;
// One collator for the process: photoNames runs on every folder listing.
const PHOTO_COLLATOR = new Intl.Collator(undefined, {numeric: true});

export function photoNames(names) {
    return names.filter(name => !name.startsWith('.') && /\.(avif|bmp|gif|hei[cf]|jpe?g|png|tiff?|webp)$/i.test(name))
        .sort(PHOTO_COLLATOR.compare);
}

export function photoRotation(paths, now) {
    const next = paths.length ? Math.floor(now / PHOTO_INTERVAL_MS) % paths.length : 0;
    return [...paths.slice(next), ...paths.slice(0, next)];
}

/** The first candidate whose thumbnail loads; one corrupt or unsupported image is skipped, not fatal. */
export async function firstReadablePhoto(paths, thumbnailFor, isCancelled = () => false) {
    for (const candidate of paths) {
        if (isCancelled())
            return null;
        let thumbnail = null;
        try {
            thumbnail = await thumbnailFor(candidate);
        } catch {
            // Unreadable candidate: rotation moves on to the next image.
        }
        if (thumbnail)
            return {path: candidate, thumbnail};
    }
    return null;
}
