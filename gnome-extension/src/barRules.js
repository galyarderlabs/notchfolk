// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// Where the top bar is, the room the island keeps in it, and which activities Split pills moves out, beside other
// extensions that move, hide or fill the bar: no GNOME imports, so it can be tested without a shell.

/** Whether the bar (its box at `x`, `y`) runs along the top of `monitor` ({x, y, width, height}): where GNOME puts
 * it, or above, slid out of sight for a moment (Hide Top Bar). Not moved to the bottom half (to the bottom of the
 * screen, say), nor kept for the overview alone (`overviewOnly`, as Just Perfection hides it). */
export function alongTop({monitor, x, y, overviewOnly = false}) {
    if (!monitor)
        return true;
    return !overviewOnly && y < monitor.y + monitor.height / 2 && x >= monitor.x && x < monitor.x + monitor.width;
}

/** The width to keep in the bar's centre box for the island, `island` px wide with its shoulders, when the box's
 * other items (another extension's) take `before` px left of that room and `after` px right of it. GNOME centres the
 * whole box, the island is centred on the display: the room grows on the lighter side by the difference, so the
 * island's place stays all of it and the items line up beside it. */
export function centreRoom(island, before, after) {
    return island + Math.abs(before - after);
}

/** The activities that take Split pills capsules, in priority order and at most two. The first activity stays with
 * the clock, except a timer on its own, which takes a capsule too; without Split pills, none leaves the main pill. */
export function capsuleActivities(activities, splitting) {
    if (!splitting)
        return [];
    const start = activities[0] === 'timer' ? 0 : 1;
    return activities.slice(start, start + 2);
}

/** In the bar a sign keeps this clear of the island above and below (CSS px), however short another theme, font or
 * extension makes the bar, and is never smaller. */
export const SIGN_CLEAR = 2;
const SIGN_LEAST = 12;
/** The music bars are this much shorter than the cover (CSS px), as wide. */
const BARS_SHORTER = 8;

/** `sizes` (CSS px) for an island whose body (where the signs sit) is `body` stage px tall at `scale` stage px to a
 * CSS px: the cover whole stage pixels, no taller than the body leaves clear of its edge, and as odd or even as the
 * body, so it is centred to the pixel; the timer's ring and the bars as wide as the cover, the bars shorter by
 * BARS_SHORTER (an even number of stage px); the assistant as much smaller as the cover is. */
export function fitSigns(sizes, body, scale = 1) {
    const height = Math.round(body);
    const least = Math.ceil(SIGN_LEAST * scale);
    let art = Math.max(least, Math.min(Math.round(sizes.art * scale), Math.floor(height - 2 * SIGN_CLEAR * scale)));
    if ((height - art) % 2)
        art -= art > least ? 1 : -1;
    const shorter = 2 * Math.round(BARS_SHORTER * scale / 2);
    const share = art / scale / sizes.art;
    const same = share === 1;
    // An icon (the moon, a call's phone) as odd or even as the body too, a pixel smaller if need be.
    const icon = size => {
        const stage = Math.round(size * scale);
        return (stage - (height - stage) % 2) / scale;
    };
    return {
        ...sizes,
        moon: icon(sizes.moon),
        call: icon(sizes.call),
        art: art / scale,
        artRadius: same ? sizes.artRadius : Math.max(3, Math.round(sizes.artRadius * share)),
        ring: art / scale,
        bars: (art - shorter) / scale,
        bot: same ? sizes.bot : Math.round(sizes.bot * share * 2) / 2,
    };
}
