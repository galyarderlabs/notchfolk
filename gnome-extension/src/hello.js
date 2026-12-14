// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The greeting: Apple's "hello" on first load, like unboxing an iPhone or a Mac.
// The word is a drawing, not a font: no Shell extension can load a bundled font
// on every GNOME it runs on (St has no @font-face, fontconfig has no GJS binding,
// and Pango's add_font_file needs Pango 1.55, GNOME 47+, while Notchfolk runs on
// 46 too), so the word is Dancing Script Bold (OFL, see NOTICE-dancing-script.txt)
// drawn as paths into one file per letter (notchfolk-hello-h.svg, -e.svg, -ll.svg,
// -o.svg), each cropped to its own ink, and the whole word in notchfolk-hello.svg.
//
// Each letter is one widget the width of its own ink, with its drawing stretched
// over that box: placed at its ink's own place in the word, the four spell it.
// The reveal is a fade and a small growth, one letter after the other — nothing
// is clipped anywhere. Two cuts before this one revealed the strokes by clipping
// (`Clutter.Actor.set_clip`, then a box widened over the drawing), and on the
// machine that reported it the island stayed empty at exactly the right size:
// the letters are now painted by their own allocation, which every St widget
// paints, and the word is whole before anything animates.

import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {onUiScale, px} from './compat.js';

/** The wordmark's width in CSS pixels; its height follows the drawing (1732:824). */
const WORD_WIDTH = 320;
/** The drawing is this much shorter than its own proportion: at 1732:824 the script reads tall and narrow in the
 * island, and the greeting wants to sit wide. */
const WORD_SQUASH = 0.72;
/** Room round the wordmark, as much on every side. */
const PADDING = 16;
/** How long one letter takes to appear (ms): slow enough to read as a hand, not as a flash. */
const LETTER_MS = 480;
/** How long after the previous letter the next one starts (ms): the four take ~1.1 s in all. */
const LETTER_STAGGER_MS = 200;
/** The letters of the word, left to right; "ll" is one cursive stroke. */
const LETTERS = ['h', 'e', 'll', 'o'];
/** The drawing's own width: every letter file's crop is a window into it. */
const VIEW_WIDTH = 1732;
/** The drawing's own height. */
const VIEW_HEIGHT = 824;
/** Where each letter's ink sits in the drawing, as `[x, y, width, height]` in the drawing's own units — the
 * crop each letter's own file carries in its `viewBox`, so a letter box shows that letter and nothing to
 * clip. Measured from the four drawings; the whole word is these four, placed. */
const INK = [
    [26, 32, 510, 760],
    [482, 386, 387, 412],
    [832, 26, 564, 758],
    [1292, 394, 414, 392],
];

/** The wordmark's height, squashed from the drawing's own proportion. */
function wordHeight() {
    return Math.round(WORD_WIDTH * VIEW_HEIGHT / VIEW_WIDTH * WORD_SQUASH);
}

/** "hello", centred, its letters appearing one after the other as it shows. */
export const HelloView = GObject.registerClass({
}, class HelloView extends St.Widget {
    /** `uri` is the file:// URI of the whole-word drawing; the letters live beside it. */
    _init(uri) {
        // Fixed layout: each letter is placed by its own ink, so the four spell the word.
        super._init({style_class: 'notchfolk-hello', layout_manager: new Clutter.FixedLayout()});
        const dir = uri.slice(0, uri.lastIndexOf('/') + 1);
        this._letters = LETTERS.map(letter => {
            const word = new St.Widget({style_class: 'notchfolk-hello-word'});
            word.style = `background-image: url("${`${dir}notchfolk-hello-${letter}.svg`.replace(/"/g, '%22')}"); ` +
                'background-size: 100% 100%; background-repeat: no-repeat;';
            this.add_child(word);
            return word;
        });
        this._syncSize();
        onUiScale(this, () => this._syncSize());
        // As it shows, the letters come in one after the other; hidden again, the word goes back to whole,
        // so the next showing can say it anew.
        this.connect('notify::mapped', () => {
            this._showAll();
            if (this.mapped && St.Settings.get().enable_animations)
                this._write();
        });
        this.connect('destroy', () => this._showAll());
    }

    /** Every letter shown whole, with no animation left running: the state the greeting rests in. */
    _showAll() {
        for (const word of this._letters) {
            word.remove_all_transitions();
            word.opacity = 255;
            word.scale_x = word.scale_y = 1;
        }
    }

    /** Shows the word: each letter fades in and grows into place, `LETTER_STAGGER_MS` after the one before. */
    _write() {
        this._letters.forEach((word, i) => {
            word.remove_all_transitions();
            word.set_pivot_point(0.5, 0.5);
            word.opacity = 0;
            word.scale_x = word.scale_y = 0.92;
            word.ease({
                opacity: 255,
                scale_x: 1,
                scale_y: 1,
                duration: LETTER_MS,
                delay: i * LETTER_STAGGER_MS,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            });
        });
    }

    /** Shows the word again, for a showing that is already up (Settings' Show, pressed twice). */
    replay() {
        if (!this.mapped)
            return;
        this._showAll();
        if (St.Settings.get().enable_animations)
            this._write();
    }

    /** Each letter's box: its place in the word, and its own size, in stage pixels. */
    _syncSize() {
        const across = WORD_WIDTH / VIEW_WIDTH;
        const down = wordHeight() / VIEW_HEIGHT;
        this._letters.forEach((word, i) => {
            const [x, y, width, height] = INK[i];
            word.set_position(px(PADDING + x * across), px(PADDING + y * down));
            word.set_size(px(width * across), px(height * down));
        });
    }

    /** The width the island should have for the greeting. */
    get preferredWidth() {
        return px(WORD_WIDTH + 2 * PADDING);
    }

    /** The height below the top bar the greeting needs. */
    get preferredHeight() {
        return px(wordHeight() + 2 * PADDING);
    }
});
