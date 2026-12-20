// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// Word-boundary ellipsis for Lines, kept apart so its rule can be tested without GNOME Shell.

/** Return `text` cut after the longest whole-word prefix that fits `lines` at `width`, with an ellipsis. `lineCount`
 * measures a candidate at that width; if no whole-word prefix fits, the original is left for Pango to ellipsize. */
export function cutAtWord(text, lines, lineCount, width) {
    const words = text.split(/(?<=\s)(?=\S)/);
    let cut = text;
    if (lineCount(text, width) > lines) {
        const fits = count => lineCount(`${words.slice(0, count).join('').trimEnd()}…`, width) <= lines;
        let [low, high] = [0, words.length - 1];
        while (low < high) {
            const mid = Math.ceil((low + high) / 2);
            if (fits(mid))
                low = mid;
            else
                high = mid - 1;
        }
        if (low > 0)
            cut = `${words.slice(0, low).join('').trimEnd()}…`;
    }
    return cut;
}
