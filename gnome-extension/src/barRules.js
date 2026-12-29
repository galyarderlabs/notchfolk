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

export function isTopBar({x, y, width, height}, monitor) {
    return x >= monitor.x && x + width <= monitor.x + monitor.width && width > monitor.width / 2 &&
        Math.abs(y - monitor.y) <= height && height > 0 && height < monitor.height / 8;
}

export function clockUnderIsland({centre, monitor, island}) {
    return Math.abs(centre - monitor.x - monitor.width / 2) < island / 2;
}

export function blendsWithBar({theme, colors, light = false, opacity = 0, background = null}) {
    if (theme !== 'black')
        return false;
    if (colors)
        return !light && opacity >= 100;
    return Boolean(background) && background.alpha === 255 &&
        background.red === 0 && background.green === 0 && background.blue === 0;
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

export function statusPageAt(signs, x, y, reach = 5) {
    for (const [page, actors] of signs) {
        for (const actor of actors) {
            if (!actor?.mapped || actor.get_paint_opacity() === 0)
                continue;
            const [left, top] = actor.get_transformed_position();
            const [width, height] = actor.get_transformed_size();
            if (width > 0 && height > 0 && x >= left - reach && x <= left + width + reach &&
                y >= top - reach && y <= top + height + reach)
                return page;
        }
    }
    return null;
}

/** In the bar a sign keeps this clear of the island above and below (CSS px), however short another theme, font or
 * extension makes the bar, and is never smaller. */
export const SIGN_CLEAR = 2;
const SIGN_LEAST = 12;
/** The music bars are this much shorter than the cover (CSS px), as wide. */
const BARS_SHORTER = 4;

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

/** How many of `widths` (the items of one side of the bar, the one to keep longest first) fit in `room`: an item
 * goes with every one after it, so what stays reads in order. */
export function fitCount(widths, room) {
    let [count, used] = [0, 0];
    for (const width of widths) {
        used += width;
        if (used > room)
            break;
        count++;
    }
    return count;
}

/** Which of one side's items (`widths`, edge first, centre last) show in `room`: the edge item is an anchor and
 * always shows; the rest give way from the centre end first, since those are the ones the island covers. */
export function anchoredFit(widths, room) {
    const shown = widths.map(() => true);
    let used = widths.reduce((sum, width) => sum + width, 0);
    for (let i = widths.length - 1; i > 0 && used > room; i--) {
        shown[i] = false;
        used -= widths[i];
    }
    return shown;
}

/** Which of other extensions' items (`widths`, left to right) show in `room`, as `{from, to, hidden, pages}`: all
 * of them if they fit; else as many as fit beside a "+n" button `more` wide: the last ones (nearest the system's)
 * on `page` 0, and the ones before them a group at a time on each page after (a click on "+n"), round to the last
 * ones again, so every one of them can be reached. */
export function overflowRange(widths, room, more, page = 0) {
    const count = widths.length;
    if (fitCount(widths, room) === count)
        return {from: 0, to: count, hidden: 0, pages: 1};
    const groups = [];
    for (let to = count; to > 0;) {
        const shown = fitCount(widths.slice(0, to).reverse(), room - more);
        if (shown < 1)
            break;
        groups.push({from: to - shown, to});
        to -= shown;
    }
    // No room even for one beside "+n", or one of them wider than the room: only what leads up to it can show.
    if (!groups.length)
        return {from: count, to: count, hidden: count, pages: 1};
    const {from, to} = groups[page % groups.length];
    return {from, to, hidden: count - (to - from), pages: groups.length};
}
