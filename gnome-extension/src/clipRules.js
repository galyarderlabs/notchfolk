// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// How a clipboard card shows its image's thumbnail, kept apart so tests run it anywhere (tests/).

import {backgroundScale} from './pictureRules.js';

/** The card's picture in CSS px: `.notchfolk-clip` inside its border, as tall as the Shelf page leaves it
 * (about 105). notchfolkd makes thumbnails at twice that (THUMB_WIDTH in its clipboard.rs) or smaller. */
export const CARD_PICTURE = [136, 108];
/** Large's taller card (Settings → Size): the picture a card's thumbnail is sized for on it (see `thumbSize`).
 * notchfolkd makes no larger thumbnails yet, so the card's own serves there. */
export const LARGE_PICTURE = [166, 162];
const THUMB_SCALE = 2;

/** The `background-size` for a `width`×`height` px thumbnail at `density` screen pixels per CSS px, on a card whose
 * picture is `picture`: `cover` when it has the pixels for that, else one of its pixels per screen pixel, never
 * blown up. */
export function thumbSize(width, height, density, picture = CARD_PICTURE) {
    // An older notchfolkd's thumbnail, of no known size.
    if (!(width > 0 && height > 0))
        return 'cover';
    // Past 2× they show as at 2×: a little soft, never smaller.
    const scale = Math.min(Math.max(density, 1), THUMB_SCALE);
    const [cover] = backgroundScale('cover', picture[0] * scale, picture[1] * scale, width, height, scale);
    if (cover <= 1 + 1e-6)
        return 'cover';
    // St rounds lengths to whole CSS px: the longer side, so the image keeps its shape best.
    return width >= height ? `${Math.round(width / scale)}px` : `auto ${Math.round(height / scale)}px`;
}

/** What the clipboard tab shows: `off` while history is off; `hidden` while the screen is shared or recorded and
 * Settings → Clipboard hides the history then (the default), so whoever watches sees no copies. */
export function clipsVisibility({history, sharing, hideWhileSharing}) {
    return {off: !history, hidden: sharing && hideWhileSharing};
}

/** Settings' key that keeps the clipboard history out of sight while the screen is shared or recorded (see
 * `clipsVisibility`). */
export const HIDE_WHILE_SHARING = 'clipboard-hide-while-sharing';

export const VERTICAL_CLIPBOARD_HEIGHT = 360;

export function clipboardHeight({vertical, hasSavedValue, savedHeight, fallbackHeight}) {
    if (hasSavedValue)
        return savedHeight;
    return vertical ? VERTICAL_CLIPBOARD_HEIGHT : fallbackHeight;
}

export function pasteForInput(byKeyboard, {keyboard, mouse}) {
    return byKeyboard ? keyboard : mouse;
}

export function stepSelection(current, count, {dx = 0, dy = 0} = {}, {vertical = false, columns = 1} = {}) {
    if (count <= 0)
        return 0;
    const clamped = Math.min(count - 1, Math.max(0, current));
    const cols = vertical ? Math.max(1, columns) : 1;
    if (cols === 1)
        return Math.min(count - 1, Math.max(0, clamped + dx + dy));
    if (dx !== 0)
        return Math.min(count - 1, Math.max(0, clamped + dx));
    if (dy < 0)
        return clamped >= cols ? clamped - cols : clamped;
    if (dy > 0 && Math.floor(clamped / cols) < Math.floor((count - 1) / cols))
        return Math.min(count - 1, clamped + cols);
    return clamped;
}
