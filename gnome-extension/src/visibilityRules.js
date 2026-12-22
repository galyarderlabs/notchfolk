// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian

// When the closed island auto-hides: no GNOME imports, so it can be tested without a shell.

/** Whether a full-screen app takes a display from the island: windows shown (not the overview), the app full screen
 * there, and no top bar over it: one another extension shows there. */
export function fullscreenTakes({windowsShown, inFullscreen, onBar, barHidden}) {
    return windowsShown && inFullscreen && (!onBar || barHidden);
}

/** When the closed island on screen hides ('now', 'later' after Settings' wait, or false) for `mode` (off, always,
 * top-bar or windows); at once over a full-screen app, unless `revealInFullscreen` holds it shown while `hovered`. */
export function autoHide({mode, presentation, visible, hovered, fullscreen, revealInFullscreen = false, barHidden, windowAtTop}) {
    if (!visible || presentation !== 'compact')
        return false;
    if (fullscreen)
        return revealInFullscreen && hovered ? false : 'now';
    if (mode === 'top-bar' && barHidden)
        return 'now';
    if (hovered)
        return false;
    if (mode === 'always' || (mode === 'windows' && windowAtTop))
        return 'later';
    return false;
}

/** How much of the hidden island's top takes the pointer to bring it back, in px: none over a full-screen app (the
 * top edge is the app's, #128: a push against it brings the island back instead), none with a hidden bar. */
export function revealBand({mode, fullscreen, barHeight, edge}) {
    if (fullscreen || mode === 'top-bar')
        return 0;
    return Math.max(barHeight, edge);
}

/** Whether the island grows out of a black top bar on a display with the bar (`onBar`): never a pill, which floats,
 * nor while the bar is away (under a full-screen app, say) — the band above its shoulders goes and comes back with
 * the bar, rather than staying as a black block with no bar behind it. */
export function blendsIntoBar({onBar, blendsIn, pill, barHidden}) {
    return onBar && blendsIn && !pill && !barHidden;
}

/** Whether the hidden island rests as a small tab at the top edge (`rest` is Settings → Rest as): never over a
 * full-screen app, whose top edge the tab would cover. */
export function restsAsTab(rest, overFullscreen) {
    return rest === 'tab' && !overFullscreen;
}

/** The standalone island's hover target follows its settled width on its own display. */
export function atIslandEdge(monitor, width, depth, x, y) {
    return y >= monitor.y && y < monitor.y + depth &&
        Math.abs(x - (monitor.x + monitor.width / 2)) < width / 2;
}
