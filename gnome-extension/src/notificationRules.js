// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// How tall the open island's pages are, especially Notifications with Settings → Alerts → Taller page on, kept
// apart so tests run it anywhere (tests/).

/** Settings → Alerts → Taller page (#94): the Notifications page grows by up to this many cards. */
export const MORE_CARDS = 3;
/** A card with a line of text and the gap below it (CSS px), and on Large: grown by whole cards, the page ends on
 * as much of the next card as the others' height shows, never on the sliver of one. Notchfolk's Large keeps the
 * type's size (Settings → Appearance → Size), so a card is as tall on Large as on Standard. */
export const CARD_STEP = 59;
export const LARGE_CARD_STEP = 59;
/** The page above its first card (its padding and the bar with Clear; CSS px), and on Large. */
export const ABOVE_CARDS = 38;
export const LARGE_ABOVE_CARDS = 38;

/** The Notifications page's height (CSS px) with the others `normal` tall and `cards` notifications to show: as
 * many cards more as they need past `normal`, `MORE_CARDS` at most; fewer when only `room` is left of the
 * display's top half below the open island's header, none when not even one fits. */
export function tallPageHeight(normal, room, large, cards = Infinity) {
    const step = large ? LARGE_CARD_STEP : CARD_STEP;
    const above = large ? LARGE_ABOVE_CARDS : ABOVE_CARDS;
    const needed = Math.ceil((above + cards * step - normal) / step);
    return normal + step * Math.max(0, Math.min(MORE_CARDS, needed, Math.floor((room - normal) / step)));
}

/** One page's height: Size's base plus what it holds open, with Notifications' taller/fit rules where they apply.
 * Custom pages declare `extraHeight` here or add their own room in `onPageHeight` after the assignment. */
export function resolvedPageHeight(page, normal, room = null, large = false, cards = Infinity) {
    const base = page.name === 'notifications' && room !== null
        ? tallPageHeight(normal, room, large, cards)
        : normal;
    return base + (page.extraHeight ?? 0);
}
