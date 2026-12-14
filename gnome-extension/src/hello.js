// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The greeting: Apple's "hello" on first load, like unboxing an iPhone or a Mac.
// The word is a drawing, not a font: no Shell extension can load a bundled font
// on every GNOME it runs on (St has no @font-face, fontconfig has no GJS binding,
// and Pango's add_font_file needs Pango 1.55, GNOME 47+, while Notchfolk runs on
// 46 too), so the word is Dancing Script Bold (OFL, see NOTICE-dancing-script.txt)
// drawn as paths into icons/notchfolk-hello.svg — one file per letter
// (notchfolk-hello-h.svg, -e.svg, -ll.svg, -o.svg), each with the same viewBox,
// so the four letters stacked on top of each other spell the word exactly.

import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {onUiScale, px} from './compat.js';

/** The wordmark's width in CSS pixels; its height follows the drawing (1732:824). */
const WORD_WIDTH = 280;
/** The drawing is this much shorter than its own proportion: at 1732:824 the script reads tall and narrow in the
 * island, and the greeting wants to sit wide. */
const WORD_SQUASH = 0.72;
/** Room round the wordmark, as much on every side. */
const PADDING = 16;
/** How long one letter takes to be written (ms): slow enough to read as a hand, not as a flash. */
const LETTER_MS = 480;
/** How long after the previous letter the next one starts (ms): the four take ~1.1 s in all. */
const LETTER_STAGGER_MS = 200;
/** The letters of the word, left to right; "ll" is one cursive stroke. */
const LETTERS = ['h', 'e', 'll', 'o'];
/** Where each letter's ink sits in the drawing, as a fraction of its width. Every file shares the whole word's
 * viewBox, so a letter's box is the word's width with the letter drawn somewhere inside it: these only shape the
 * reveal, and are generous at both ends so no stroke is ever cut — measured, the four sit at [0.017, 0.307],
 * [0.281, 0.499], [0.483, 0.804] and [0.748, 0.983] of the width. */
const INK = [[0, 0.32], [0.26, 0.52], [0.46, 0.82], [0.73, 1]];

/** The wordmark's height, squashed from the drawing's own proportion. */
function wordHeight() {
    return Math.round(WORD_WIDTH * 824 / 1732 * WORD_SQUASH);
}

/** "hello", centred, its letters fading and growing in one by one as it shows. */
export const HelloView = GObject.registerClass({
}, class HelloView extends St.Widget {
    /** `uri` is the file:// URI of the whole-word drawing; the letters live beside it. */
    _init(uri) {
        super._init({style_class: 'notchfolk-hello', layout_manager: new Clutter.BinLayout()});
        const dir = uri.slice(0, uri.lastIndexOf('/') + 1);
        this._letters = LETTERS.map(letter => {
            const word = new St.Widget({
                style_class: 'notchfolk-hello-word',
                x_align: Clutter.ActorAlign.CENTER,
                y_align: Clutter.ActorAlign.CENTER,
            });
            const safe = `${dir}notchfolk-hello-${letter}.svg`.replace(/"/g, '%22');
            word.style = `background-image: url("${safe}"); background-size: 100% 100%; ` +
                'background-position: center; background-repeat: no-repeat;';
            this.add_child(word);
            return word;
        });
        /** The timelines writing the letters now, if any. */
        this._writing = [];
        this._syncSize();
        onUiScale(this, () => {
            this._syncSize();
            if (!this._writing.length)
                this._showAll();
        });
        // As it shows, a hand writes it: each letter's box reveals it from its left
        // edge, one letter after the other. Hidden again, the clip goes back to
        // nothing, so the word can be written anew.
        this.connect('notify::mapped', () => {
            if (!this.mapped) {
                this._stopWriting();
                return;
            }
            if (!St.Settings.get().enable_animations) {
                this._stopWriting();
                this._showAll();
                return;
            }
            this._write();
        });
        this.connect('destroy', () => this._stopWriting());
    }

    /** Every letter whole, for a showing that does not animate. */
    _showAll() {
        for (const word of this._letters)
            this._clip(word, 0, this._wordWidth);
    }

    /** Drops the timelines, and hides every letter's ink: the next showing writes it again. The list is emptied and
     * the generation moved before a single timeline is stopped: `stop()` still emits `completed`, whose handler sets
     * a letter whole, and that would paint the word as it is being hidden. */
    _stopWriting() {
        this._generation = (this._generation ?? 0) + 1;
        const writing = this._writing;
        this._writing = [];
        for (const timeline of writing)
            timeline.stop();
        for (const word of this._letters) {
            word.remove_all_transitions();
            // A fade stopped halfway must not leave a letter with no opacity, or with a scale, for the next
            // showing to inherit: a written word is painted whole.
            word.opacity = 255;
            word.scale_x = word.scale_y = 1;
            this._clip(word, 0, 0);
        }
    }

    /** Clutter's own clip on one letter (`clutter_actor_set_clip`, documented and current): the way to reveal part
     * of a drawing instead of all of it. The box is the one this view set, not the one the letter was allocated:
     * the greeting is written the moment it is mapped, and a mapped actor is not yet allocated — `get_size()`
     * answers nothing there, and a clip of no width paints no word at all. */
    _clip(word, left, width) {
        word.set_clip(left, 0, width, this._wordHeight);
    }

    /** Writes the word: each letter's clip grows across its own ink, `LETTER_STAGGER_MS` after the one before. */
    _write() {
        this._stopWriting();
        // A Shell without it still greets: faded and grown instead of written.
        if (typeof this._letters[0]?.set_clip !== 'function') {
            this._writeByFading();
            return;
        }
        const generation = this._generation;
        this._writing = this._letters.map((word, i) => {
            const [from, to] = INK[i];
            const width = this._wordWidth;
            const left = Math.round(width * from);
            const span = Math.round(width * (to - from));
            this._clip(word, left, 0);
            const timeline = new Clutter.Timeline({duration: LETTER_MS, delay: i * LETTER_STAGGER_MS});
            timeline.connect('new-frame', (self, _time) => {
                const done = (self.get_elapsed_time() - i * LETTER_STAGGER_MS) / LETTER_MS;
                const eased = 1 - (1 - Math.min(1, Math.max(0, done))) ** 2;
                this._clip(word, left, Math.round(span * eased));
            });
            // Written, it stays whole and leaves the list: an old show must not keep a scale change from
            // re-clipping the word, and a stopped one must not paint it.
            timeline.connect('completed', () => {
                if (generation !== this._generation)
                    return;
                this._clip(word, left, span);
                this._writing = this._writing.filter(other => other !== timeline);
            });
            timeline.start();
            return timeline;
        });
    }

    /** The greeting without a clip: each letter fades in and grows, one after the other. */
    _writeByFading() {
        // Nothing is clipped here, so nothing may stay hidden by the stop that came before.
        this._showAll();
        this._letters.forEach((word, i) => {
            word.set_pivot_point(0.5, 0.5);
            word.opacity = 0;
            word.scale_x = word.scale_y = 0.92;
            word.ease({opacity: 255, scale_x: 1, scale_y: 1, duration: LETTER_MS,
                delay: i * LETTER_STAGGER_MS, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
        });
    }

    /** Writes the word again, for a showing that is already up (Settings' Show, pressed twice). */
    replay() {
        if (!this.mapped)
            return;
        if (!St.Settings.get().enable_animations) {
            this._showAll();
            return;
        }
        this._write();
    }

    /** The letters' size, in stage pixels. Kept here as well as given to the letters: the reveal is clipped before
     * the first layout has run, when an allocation is not there to be read. */
    _syncSize() {
        this._wordWidth = px(WORD_WIDTH);
        this._wordHeight = px(wordHeight());
        for (const word of this._letters)
            word.set_size(this._wordWidth, this._wordHeight);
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
