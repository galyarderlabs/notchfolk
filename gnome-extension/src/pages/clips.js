// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// Cards for the Shelf page's Clipboard tab, pinned first, then newest. Click to copy; on hover: pin,
// a hand-off (text to Tasks, images and files to Files) and ×. The keyboard can select and paste.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gio from 'gi://Gio';
import Pango from 'gi://Pango';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {CARD_PICTURE, LARGE_PICTURE, stepSelection, thumbSize} from '../clipRules.js';
import {VERTICAL, iconSize, onUiScale, px, uiScale} from '../compat.js';
import * as Format from '../format.js';
import {TOUCH} from '../motion.js';
import {icon, iconButton, label, reflow, scrollSideways, timed, wrapLines} from '../widgets.js';
import {SHELF_CAPACITY} from './files.js';

/** notchfolkd keeps 20 recent items and up to 10 pinned ones. */
const MAX_CARDS = 30;
const MAX_PINNED = 10;
/** Cards drawn at once (about a screenful); the rest follow a few per frame so opening never stutters. */
const FIRST_CARDS = 6;
const CARDS_PER_IDLE = 6;
/** How long "Copied" and friends stay on a card. */
const FEEDBACK_MS = 900;
/** Looks like code: braces, semicolons at line ends, arrows, tags, indents. */
const CODE_PATTERN = /[{};]\s*$|=>|<\/?[a-z][\w-]*>|^\s{2,}\S|\b(function|const|def|class|import|return)\b/m;
const GAP = 8;

const ClipsGrid = GObject.registerClass(
class ClipsGrid extends Clutter.LayoutManager {
    _init() {
        super._init();
        this._vertical = false;
        this._columns = 1;
    }

    set vertical(vertical) {
        if (vertical === this._vertical)
            return;
        this._vertical = vertical;
        this.layout_changed();
    }

    set columns(columns) {
        if (columns === this._columns)
            return;
        this._columns = columns;
        this.layout_changed();
    }

    _visible(container) {
        return container.get_children().filter(child => child.visible);
    }

    _cardHeight(cards, cellWidth) {
        return cards.length > 0 ? cards[0].get_preferred_height(cellWidth)[1] : 0;
    }

    vfunc_get_preferred_width(container, forHeight) {
        if (this._vertical)
            return [0, 0];
        const cards = this._visible(container);
        if (cards.length === 0)
            return [0, 0];
        const gap = px(GAP);
        const [, cardWidth] = cards[0].get_preferred_width(forHeight);
        return [0, cards.length * cardWidth + (cards.length - 1) * gap];
    }

    vfunc_get_preferred_height(container, forWidth) {
        const cards = this._visible(container);
        if (cards.length === 0)
            return [0, 0];
        const gap = px(GAP);
        if (!this._vertical) {
            const height = this._cardHeight(cards, -1);
            return [height, height];
        }
        const cols = this._columns;
        const cellWidth = forWidth >= 0 ? Math.max(0, (forWidth - gap * (cols - 1)) / cols) : -1;
        const rowHeight = this._cardHeight(cards, cellWidth);
        const rows = Math.ceil(cards.length / cols);
        const height = rows * rowHeight + (rows - 1) * gap;
        return [height, height];
    }

    vfunc_allocate(container, box) {
        const cards = this._visible(container);
        if (cards.length === 0)
            return;
        const gap = px(GAP);
        if (!this._vertical) {
            const [, cardWidth] = cards[0].get_preferred_width(-1);
            const cardHeight = this._cardHeight(cards, cardWidth);
            cards.forEach((card, index) => {
                const x = box.x1 + index * (cardWidth + gap);
                card.allocate(Clutter.ActorBox.new(Math.round(x), box.y1, Math.round(x + cardWidth), box.y1 + cardHeight));
            });
            return;
        }
        const cols = this._columns;
        const width = box.get_width();
        const cell = Math.max(0, (width - gap * (cols - 1)) / cols);
        const rowHeight = this._cardHeight(cards, cell);
        cards.forEach((card, index) => {
            const col = index % cols;
            const row = Math.floor(index / cols);
            const x = box.x1 + col * (cell + gap);
            const y = box.y1 + row * (rowHeight + gap);
            card.allocate(Clutter.ActorBox.new(Math.round(x), Math.round(y), Math.round(x + cell), Math.round(y + rowHeight)));
        });
    }
});

/** The app that an item was copied from, if it is still installed. */
function appFor(appId) {
    return appId ? Shell.AppSystem.get_default().lookup_app(appId) : null;
}

/** A link card's site name; the whole URL if it doesn't parse. */
function hostOf(url) {
    try {
        return GLib.Uri.parse(url, GLib.UriFlags.NONE).get_host() ?? url;
    } catch {
        return url;
    }
}

/** Whether `item` matches the search `query` (already lower case): its app's name or what the card shows, or,
 * as notchfolkd found (`found`, ids), any of its text. */
function matches(item, query, found) {
    if (!query || found?.has(item.id))
        return true;
    const app = appFor(item.app_id)?.get_name() ?? '';
    return `${item.preview}\n${app}`.toLowerCase().includes(query);
}

/** Signals: `activated` (item, paste): a card was chosen; `paste` when by keyboard. */
export const ClipsView = GObject.registerClass({
    Signals: {
        'activated': {param_types: [GObject.TYPE_JSOBJECT, GObject.TYPE_BOOLEAN]},
    },
}, class ClipsView extends St.Widget {
    /** How many files the Shelf can hold at once (Settings → Island → Shelf). */
    get _capacity() {
        return this._settings?.get_int('shelf-capacity') ?? SHELF_CAPACITY;
    }

    /** A sideways strip of cards, with an empty state in its place when none match. */
    _init(daemon, settings = null) {
        super._init({layout_manager: new Clutter.BinLayout(), x_expand: true, y_expand: true});
        this._daemon = daemon;
        this._settings = settings;
        this._kind = null;
        this._pending = 0;
        this.connect('destroy', () => {
            this._destroyed = true;
            this._cancelPending();
        });
        this._query = '';
        /** The items notchfolkd found holding `_query` in their whole text (cards show only its start). */
        this._found = null;
        /** A search notchfolkd is still answering, and how many were asked for. */
        this._searching = null;
        this._searches = 0;
        this._selected = 0;
        this._keyboard = false;
        this._vertical = false;
        this._columns = 1;
        /** Every item, pinned first; the cards of those that match `kind` and `query` show. */
        this._all = [];
        this._shown = [];
        /** Drawn cards by item id, in the strip in the order of `_all`. */
        this._cards = new Map();
        /** Cards fading out as they are removed: the strip holds still meanwhile. */
        this._leaving = 0;
        /** A card's "Copied" (or similar), kept across redraws while it shows. */
        this._flashing = null;
        /** Whether the cards are drawn for Large's taller page (see `large`). */
        this._large = false;

        this._layout = new ClipsGrid();
        this._strip = new St.Viewport({style_class: 'notchfolk-clips', layout_manager: this._layout});
        this._scroll = new St.ScrollView({
            style_class: 'notchfolk-clips-scroll',
            hscrollbar_policy: St.PolicyType.EXTERNAL,
            vscrollbar_policy: St.PolicyType.NEVER,
            x_expand: true,
            y_expand: true,
        });
        this._scroll.set_child(this._strip);
        // The wheel scrolls the cards sideways when they overflow, rather
        // than flipping the page.
        this._scroll.connect('scroll-event', (_actor, event) => this._onScroll(event));
        this.add_child(this._scroll);

        this._empty = new St.BoxLayout({
            ...VERTICAL,
            style_class: 'notchfolk-empty',
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._emptyIcon = new St.Icon({icon_size: iconSize(24), style_class: 'notchfolk-empty-icon'});
        this._emptyTitle = label('', 'notchfolk-empty-title', {x_align: Clutter.ActorAlign.CENTER});
        this._emptyHint = label('', 'notchfolk-empty-hint', {x_align: Clutter.ActorAlign.CENTER});
        this._empty.add_child(this._emptyIcon);
        this._empty.add_child(this._emptyTitle);
        this._empty.add_child(this._emptyHint);
        this.add_child(this._empty);
    }

    /** Moves the cards' ages ("2m") on, for the page opening again later. */
    refreshAges() {
        for (const card of this._cards.values()) {
            const [ageLabel, age] = card._age;
            ageLabel.text = Format.ago(age);
        }
    }

    /** Large (Settings → Size): taller cards, a larger file icon and an image's own thumbnail for them. Every card
     * is drawn again at the next `update`. */
    set large(large) {
        this._large = large;
    }

    set vertical(vertical) {
        vertical = Boolean(vertical);
        if (vertical === this._vertical)
            return;
        this._vertical = vertical;
        this._layout.vertical = vertical;
        if (vertical) {
            this._strip.add_style_class_name('notchfolk-clips-vertical');
            this._scroll.add_style_class_name('notchfolk-clips-scroll-vertical');
            this._scroll.hscrollbar_policy = St.PolicyType.NEVER;
            this._scroll.vscrollbar_policy = St.PolicyType.EXTERNAL;
        } else {
            this._strip.remove_style_class_name('notchfolk-clips-vertical');
            this._scroll.remove_style_class_name('notchfolk-clips-scroll-vertical');
            this._scroll.hscrollbar_policy = St.PolicyType.EXTERNAL;
            this._scroll.vscrollbar_policy = St.PolicyType.NEVER;
        }
        for (const card of this._cards.values())
            card.destroy();
        this._cards.clear();
        this._filter();
    }

    set columns(columns) {
        columns = Math.min(3, Math.max(1, Math.trunc(columns) || 1));
        if (columns === this._columns)
            return;
        this._columns = columns;
        this._layout.columns = columns;
        if (this._vertical) {
            for (const card of this._cards.values())
                card.destroy();
            this._cards.clear();
            this._filter();
        }
    }

    /** Shows only items of `kind` ('text', 'link', 'image', 'files'), or all. */
    set kind(kind) {
        this._kind = kind;
        this._selected = 0;
        this._filter();
    }

    /** The search box's words; notchfolkd searches the items' whole text. */
    set query(query) {
        query = query.trim().toLowerCase();
        if (query === this._query && !this._searching)
            return;
        this._search(query, {reset: true});
    }

    /** Empties the search without showing the cards it hid yet: the next `update` does. */
    clearQuery() {
        this._searches++;
        this._searching = null;
        this._query = '';
        this._found = null;
        this._selected = 0;
    }

    // Asks notchfolkd which items hold `query` in their whole text. The cards change once it answers, from the last
    // search's straight to this one's, so none blink out and back while typing; without notchfolkd, by what they show.
    _search(query, {reset = false} = {}) {
        const search = ++this._searches;
        if (!query) {
            this._searching = null;
            [this._query, this._found] = ['', null];
            if (reset)
                this._selected = 0;
            this._filter();
            return;
        }
        this._searching = this._daemon.call('clipboard', 'Search', query).then(result => {
            if (search !== this._searches || this._destroyed)
                return;
            this._searching = null;
            [this._query, this._found] = [query, result ? new Set(result[0]) : null];
            if (reset)
                this._selected = 0;
            this._filter();
        });
    }

    /** Redraws the cards; `off` means clipboard history is switched off, `hidden` that the screen is
     * shared or recorded: either way no card shows, and the empty state says why. Left out, both stay. */
    update({off = this._off, hidden = this._hidden} = {}) {
        this._off = off;
        this._hidden = hidden;
        if (this._leaving && !hidden)
            return;
        // Pinned items stay at the front, the rest newest first (as notchfolkd
        // sends them).
        const all = hidden ? [] : this._daemon.state.clipboard ?? [];
        this._all = [...all.filter(item => item.pinned), ...all.filter(item => !item.pinned)];

        // An unchanged item keeps its card; a changed or removed one's goes.
        const keys = new Map(this._all.map(item => [item.id, this._keyOf(item)]));
        reflow(this._strip, () => this._arrange(keys), card => card._item.id);
        // A new copy may hold the words searched for too.
        if (this._query)
            this._search(this._query);
    }

    /** Brings the cards in line with the items, `keys` being what each is drawn from now. */
    _arrange(keys) {
        for (const [id, card] of this._cards) {
            if (keys.get(id) !== card._key || card._removed) {
                card.destroy();
                this._cards.delete(id);
            }
        }
        // The kept ones in the items' order, which unpinning one changes.
        let previous = null;
        for (const item of this._all) {
            const card = this._cards.get(item.id);
            if (!card)
                continue;
            if (card.get_previous_sibling() !== previous) {
                if (previous)
                    this._strip.set_child_above_sibling(card, previous);
                else
                    this._strip.set_child_below_sibling(card, null);
            }
            previous = card;
        }
        this.refreshAges();
        this._filter();
    }

    /** Shows the cards of the items that match `kind` and `query`, drawing those not drawn yet. */
    _filter() {
        const items = this._all
            .filter(item => !this._kind || item.kind === this._kind)
            .filter(item => matches(item, this._query, this._found));
        this._shown = items.slice(0, MAX_CARDS);
        this._selected = Math.min(this._selected, Math.max(0, this._shown.length - 1));
        const ids = new Set(this._shown.map(item => item.id));
        for (const [id, card] of this._cards)
            card.visible = ids.has(id);

        this._cancelPending();
        const first = this._vertical ? FIRST_CARDS * this._columns : FIRST_CARDS;
        this._addCards(first, first);
        if (this._undrawn()) {
            this._pending = GLib.idle_add(GLib.PRIORITY_LOW, () => {
                this._addCards(CARDS_PER_IDLE);
                if (this._undrawn())
                    return GLib.SOURCE_CONTINUE;
                this._pending = 0;
                return GLib.SOURCE_REMOVE;
            });
        }

        this._scroll.visible = this._shown.length > 0;
        this._empty.visible = this._shown.length === 0;
        this._updateEmpty();
    }

    /** Whether a shown item still waits for its card. */
    _undrawn() {
        return this._shown.some(item => !this._cards.has(item.id));
    }

    /** Draws up to `count` more of the first `end` shown items, in order. */
    _addCards(count, end = this._shown.length) {
        for (const item of this._shown.slice(0, end)) {
            if (count <= 0)
                break;
            if (this._cards.has(item.id))
                continue;
            const card = this._card(item);
            card._key = this._keyOf(item);
            // Before the next drawn card of a later item.
            const later = this._all.slice(this._all.indexOf(item) + 1);
            const next = later.map(other => this._cards.get(other.id)).find(Boolean);
            if (next)
                this._strip.insert_child_below(card, next);
            else
                this._strip.add_child(card);
            this._cards.set(item.id, card);
            count--;
        }
        this._syncSelection();
    }

    /** Stops drawing the rest of the cards in idle time. */
    _cancelPending() {
        if (this._pending)
            GLib.source_remove(this._pending);
        this._pending = 0;
    }

    /** What a card is drawn from: its item, at the size it is drawn for. */
    _keyOf(item) {
        return `${this._large ? 'large' : 'standard'} ${JSON.stringify(item)}`;
    }

    /** Why there are no cards: shared screen, no match, history off, or nothing yet. */
    _updateEmpty() {
        const searching = this._query || this._kind;
        if (this._hidden) {
            this._emptyIcon.gicon = icon('notchfolk-clipboard');
            this._emptyTitle.text = 'Hidden while you share your screen';
            this._emptyHint.text = 'Your clipboard shows again once sharing stops';
        } else if (searching) {
            this._emptyIcon.gicon = icon('notchfolk-search');
            this._emptyTitle.text = 'Nothing found';
            this._emptyHint.text = 'Try other words or another filter';
        } else if (this._off) {
            this._emptyIcon.gicon = icon('notchfolk-clipboard');
            this._emptyTitle.text = 'Clipboard history is off';
            this._emptyHint.text = 'Turn it on in Notchfolk’s settings';
        } else {
            this._emptyIcon.gicon = icon('notchfolk-clipboard');
            this._emptyTitle.text = 'Nothing copied yet';
            this._emptyHint.text = 'Text, links, images and files you copy show up here';
        }
    }

    // Keyboard

    /** Whether the keyboard drives the selection, which then shows. */
    set keyboard(keyboard) {
        this._keyboard = keyboard;
        this._syncSelection();
    }

    /** Moves the keyboard selection by `{dx, dy}` (or a flat `step`) across the cards shown. */
    moveSelection(step) {
        if (this._shown.length === 0)
            return;
        const delta = typeof step === 'number' ? {dx: step} : step;
        this._selected = stepSelection(this._selected, this._shown.length, delta, {
            vertical: this._vertical,
            columns: this._columns,
        });
        // Arrowing faster than the cards are drawn.
        this._addCards(Infinity, this._selected + 1);
        // Keep the selected card in view.
        const first = this._cards.get(this._shown[0].id);
        const spacing = px(GAP);
        if (this._vertical) {
            const height = first.height;
            const row = Math.floor(this._selected / this._columns);
            const y = row * (height + spacing);
            const adjustment = this._scroll.vadjustment;
            if (y < adjustment.value)
                adjustment.ease(y, {duration: 150, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
            else if (y + height > adjustment.value + adjustment.page_size)
                adjustment.ease(y + height - adjustment.page_size, {duration: 150, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
        } else {
            const width = first.width;
            const x = this._selected * (width + spacing);
            const adjustment = this._scroll.hadjustment;
            if (x < adjustment.value)
                adjustment.ease(x, {duration: 150, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
            else if (x + width > adjustment.value + adjustment.page_size)
                adjustment.ease(x + width - adjustment.page_size, {duration: 150, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
        }
    }

    /** Chooses the selected card, as Enter does. */
    activateSelected() {
        // Enter typed right after the words: on what they find.
        if (this._destroyed)
            return;
        if (this._searching) {
            this._searching.then(() => this.activateSelected());
            return;
        }
        const item = this._shown[this._selected];
        if (item)
            this.emit('activated', item, true);
    }

    /** Marks the selected card, only while the keyboard is in use. */
    _syncSelection() {
        const selected = this._keyboard ? this._cards.get(this._shown[this._selected]?.id) : null;
        for (const card of this._cards.values()) {
            if (card === selected)
                card.add_style_pseudo_class('selected');
            else
                card.remove_style_pseudo_class('selected');
        }
    }

    /** Any wheel direction moves the strip sideways, once it overflows. */
    _onScroll(event) {
        if (this._vertical)
            return Clutter.EVENT_PROPAGATE;
        return scrollSideways(this._scroll, event);
    }

    // Cards

    /** Body, hover actions, header and a feedback layer, stacked. */
    _card(item) {
        const modeClass = this._vertical ? 'notchfolk-clip-vertical' : 'notchfolk-clip-horizontal';
        const card = new St.Widget({
            style_class: `notchfolk-clip ${modeClass} notchfolk-clip-${item.kind}`,
            layout_manager: new Clutter.BinLayout(),
            reactive: true,
            track_hover: true,
            x_expand: this._vertical,
            y_expand: false,
            // At its own height, from the row's top: a taller page doesn't stretch it.
            y_align: Clutter.ActorAlign.START,
            // Long text must not spill out of the card.
            clip_to_allocation: true,
        });
        card.set_pivot_point(0.5, 0.5);
        card.add_child(this._body(item));
        const header = this._header(item, card);
        card.add_child(header);
        const actions = this._actions(item, card);
        card.add_child(actions);

        const feedback = new St.BoxLayout({
            style_class: 'notchfolk-clip-feedback',
            x_expand: true,
            y_expand: true,
            opacity: 0,
            visible: false,
        });
        const feedbackBox = new St.BoxLayout({...VERTICAL, x_expand: true, x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER});
        card._feedbackIcon = new St.Icon({icon_size: iconSize(18), x_align: Clutter.ActorAlign.CENTER});
        card._feedbackLabel = label('', 'notchfolk-clip-feedback-label', {x_align: Clutter.ActorAlign.CENTER});
        feedbackBox.add_child(card._feedbackIcon);
        feedbackBox.add_child(card._feedbackLabel);
        feedback.add_child(feedbackBox);
        card.add_child(feedback);
        card._feedback = feedback;

        card.connect('notify::hover', () => {
            actions.ease({opacity: card.hover ? 255 : 0, duration: 120});
            if (header._atEnd)
                header._age.ease({opacity: card.hover ? 0 : 255, duration: 120});
        });
        card.connect('button-release-event', (_actor, event) => {
            if (event.get_button() !== Clutter.BUTTON_PRIMARY)
                return Clutter.EVENT_PROPAGATE;
            this._selected = this._shown.findIndex(shown => shown.id === item.id);
            this._syncSelection();
            this.emit('activated', item, false);
            return Clutter.EVENT_STOP;
        });
        card._item = item;
        // The list redrew (e.g. the item was pinned) while it flashed.
        if (this._flashing?.id === item.id && Date.now() < this._flashing.until)
            this._showFlash(card, false);
        return card;
    }

    /** Shows "Copied" (or similar) over the card for a moment. */
    flash(item, iconName, text) {
        this._flashing = {id: item.id, iconName, text, until: Date.now() + FEEDBACK_MS};
        const card = this._cards.get(item.id);
        if (card)
            this._showFlash(card, true);
    }

    /** Without `fadeIn` it shows at once: a redrawn card picks up a flash already running. */
    _showFlash(card, fadeIn) {
        const {iconName, text, until} = this._flashing;
        card._feedbackIcon.gicon = icon(iconName);
        card._feedbackLabel.text = text;
        const feedback = card._feedback;
        feedback.remove_all_transitions();
        feedback.show();
        feedback.opacity = fadeIn ? 0 : 255;
        feedback.ease({
            opacity: 255,
            duration: fadeIn ? 120 : 0,
            onComplete: () => feedback.ease({
                opacity: 0,
                delay: Math.max(0, until - Date.now()),
                duration: 200,
                onComplete: () => feedback.hide(),
            }),
        });
    }

    /** Pin, source app and age along the top; over a picture, a pill in the corner. */
    _header(item, card) {
        const app = appFor(item.app_id);
        const named = Boolean(app) && (item.kind !== 'image' || this._vertical);
        const header = new St.BoxLayout({
            style_class: 'notchfolk-clip-header',
            x_expand: true,
            y_expand: true,
            x_align: named ? Clutter.ActorAlign.FILL : Clutter.ActorAlign.START,
            y_align: Clutter.ActorAlign.START,
        });
        if (item.pinned)
            header.add_child(new St.Icon({gicon: icon('notchfolk-pin-fill'), icon_size: iconSize(11), style_class: 'notchfolk-clip-pin', y_align: Clutter.ActorAlign.CENTER}));
        if (app)
            header.add_child(new St.Icon({gicon: app.get_icon(), icon_size: iconSize(14), y_align: Clutter.ActorAlign.CENTER}));
        if (named) {
            const name = label(app.get_name(), 'notchfolk-clip-app', {x_expand: true, y_align: Clutter.ActorAlign.CENTER});
            name.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            header.add_child(name);
        }
        header._atEnd = named;
        const age = GLib.DateTime.new_from_unix_local(Math.floor(item.at_ms / 1000));
        const ageLabel = label(Format.ago(age), 'notchfolk-clip-age', {y_align: Clutter.ActorAlign.CENTER});
        card._age = [ageLabel, age];
        header._age = ageLabel;
        header.add_child(ageLabel);
        return header;
    }

    /** Per kind: a thumbnail, a file icon and name, a host and URL, or the text itself. */
    _body(item) {
        switch (item.kind) {
        case 'image': {
            // Large's own thumbnail once notchfolkd has made it; the card's until then.
            const [thumb, thumbWidth, thumbHeight] = this._large && item.large_thumb
                ? [item.large_thumb, item.large_thumb_width, item.large_thumb_height]
                : [item.thumb, item.thumb_width, item.thumb_height];
            if (this._vertical) {
                const layers = new St.Widget({layout_manager: new Clutter.BinLayout(), x_expand: true, y_expand: true});
                const preview = new St.Widget({
                    style_class: 'notchfolk-clip-thumb-box',
                    x_expand: true,
                    y_expand: true,
                    x_align: Clutter.ActorAlign.START,
                    y_align: Clutter.ActorAlign.CENTER,
                });
                if (thumb) {
                    const uri = GLib.filename_to_uri(thumb, null).replace(/"/g, '%22');
                    preview.style = `background-image: url("${uri}");`;
                }
                layers.add_child(preview);
                const meta = new St.BoxLayout({style_class: 'notchfolk-clip-body notchfolk-clip-files-row', x_expand: true, y_expand: true});
                if (this._columns >= 3 && item.width && item.height) {
                    const dimensions = label(`${item.width}×${item.height}`, 'notchfolk-clip-file-name', {y_align: Clutter.ActorAlign.CENTER});
                    dimensions.clutter_text.ellipsize = Pango.EllipsizeMode.END;
                    meta.add_child(dimensions);
                } else {
                    meta.add_child(label('Image', 'notchfolk-clip-file-name', {y_align: Clutter.ActorAlign.CENTER}));
                    if (item.width && item.height) {
                        const dimensions = label(`${item.width} × ${item.height}`, 'notchfolk-clip-subtle', {y_align: Clutter.ActorAlign.CENTER});
                        dimensions.clutter_text.ellipsize = Pango.EllipsizeMode.END;
                        meta.add_child(dimensions);
                    }
                }
                layers.add_child(meta);
                return layers;
            }
            const body = new St.Widget({style_class: 'notchfolk-clip-thumb', x_expand: true, y_expand: true});
            if (thumb) {
                const uri = GLib.filename_to_uri(thumb, null).replace(/"/g, '%22');
                // Sized for the screen's pixels: 2 per CSS px on a 200% display, by St's scale or the monitor's.
                const fit = () => {
                    const density = uiScale() * Math.max(body.get_resource_scale() || 1, 1);
                    const size = thumbSize(thumbWidth, thumbHeight, density, this._large ? LARGE_PICTURE : CARD_PICTURE);
                    body.style = `background-image: url("${uri}"); background-size: ${size};`;
                };
                onUiScale(body, fit);
                body.connect('resource-scale-changed', fit);
            }
            const size = new St.Bin({
                style_class: 'notchfolk-clip-badge',
                child: label(`${item.width}×${item.height}`, 'notchfolk-clip-badge-label'),
                x_expand: true,
                y_expand: true,
                x_align: Clutter.ActorAlign.START,
                y_align: Clutter.ActorAlign.END,
            });
            const layers = new St.Widget({layout_manager: new Clutter.BinLayout(), x_expand: true, y_expand: true});
            layers.add_child(body);
            if (item.width && item.height)
                layers.add_child(size);
            return layers;
        }
        case 'files': {
            const names = item.preview.split('\n');
            const [type] = Gio.content_type_guess(names[0], null);
            if (this._vertical) {
                const row = new St.BoxLayout({style_class: 'notchfolk-clip-body notchfolk-clip-files-row', x_expand: true, y_expand: true});
                row.add_child(new St.Icon({
                    gicon: Gio.content_type_get_icon(type),
                    icon_size: iconSize(20),
                    style_class: 'notchfolk-clip-file-icon',
                    y_align: Clutter.ActorAlign.CENTER,
                }));
                const name = label(names[0], 'notchfolk-clip-file-name', {x_expand: true, y_align: Clutter.ActorAlign.CENTER});
                name.clutter_text.ellipsize = Pango.EllipsizeMode.MIDDLE;
                row.add_child(name);
                if (names.length > 1)
                    row.add_child(label(`+${names.length - 1} more`, 'notchfolk-clip-subtle', {y_align: Clutter.ActorAlign.CENTER}));
                return row;
            }
            const box = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-clip-body', x_expand: true, y_expand: true});
            // Large's taller card: a larger icon, and the names at its foot, where an image's size sits.
            box.add_child(new St.Icon({
                gicon: Gio.content_type_get_icon(type),
                icon_size: iconSize(this._large ? 48 : 28),
                style_class: 'notchfolk-clip-file-icon',
                x_align: Clutter.ActorAlign.START,
                ...this._large && {y_expand: true, y_align: Clutter.ActorAlign.START},
            }));
            const name = label(names[0], 'notchfolk-clip-file-name');
            name.clutter_text.ellipsize = Pango.EllipsizeMode.MIDDLE;
            box.add_child(name);
            if (names.length > 1)
                box.add_child(label(`+${names.length - 1} more`, 'notchfolk-clip-subtle'));
            return box;
        }
        case 'link': {
            const box = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-clip-body', x_expand: true, y_expand: true});
            const link = item.preview.trim();
            const host = label(hostOf(link), 'notchfolk-clip-host');
            host.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            const url = label(link.replace(/^https?:\/\//i, ''), 'notchfolk-clip-url', {y_expand: true, y_align: Clutter.ActorAlign.FILL});
            wrapLines(url, Pango.EllipsizeMode.END);
            box.add_child(host);
            box.add_child(url);
            return box;
        }
        default: {
            const box = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-clip-body', x_expand: true, y_expand: true});
            const code = CODE_PATTERN.test(item.preview);
            // Leading blank lines and long runs of spaces waste the card.
            const shown = code ? item.preview.replace(/^\s*\n/, '') : item.preview.replace(/\s+/g, ' ').trim();
            // The card's height for its lines: else the text asks for one line and is cut there.
            const text = label(shown.slice(0, this._vertical ? 300 : 160), code ? 'notchfolk-clip-text notchfolk-clip-code' : 'notchfolk-clip-text',
                {y_expand: true, y_align: Clutter.ActorAlign.FILL});
            wrapLines(text, Pango.EllipsizeMode.END);
            box.add_child(text);
            return box;
        }
        }
    }

    // Puts a copy of a clipboard image on the shelf under a readable name: the history's file goes when
    // the item is pruned, the copy stays until taken off the shelf (notchfolkd then deletes it).
    _shelveImage(item) {
        const dir = GLib.build_filenamev([GLib.get_user_data_dir(), 'notchfolk', 'shelf']);
        GLib.mkdir_with_parents(dir, 0o700);
        const stamp = GLib.DateTime.new_now_local().format('%Y-%m-%d at %H.%M.%S');
        // Two in the same second get " 2", " 3"…: never one over another.
        const attempt = n => {
            const target = Gio.File.new_for_path(GLib.build_filenamev([dir, `Clipboard image ${stamp}${n > 1 ? ` ${n}` : ''}.png`]));
            Gio.File.new_for_path(item.image).copy_async(target, Gio.FileCopyFlags.NONE,
                GLib.PRIORITY_DEFAULT, null, null, (source, result) => {
                    try {
                        source.copy_finish(result);
                        this._daemon.call('shelf', 'Add', [target.get_uri()]);
                    } catch (e) {
                        if (e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.EXISTS) && n < 50)
                            attempt(n + 1);
                        else
                            console.warn(`Notchfolk: could not put the image on the shelf: ${e.message}`);
                    }
                });
        };
        attempt(1);
    }

    /** Pin, a hand-off and × in the top-right corner, shown on hover. */
    _actions(item, card) {
        const actions = new St.BoxLayout({
            style_class: 'notchfolk-clip-actions',
            x_expand: true,
            y_expand: true,
            x_align: Clutter.ActorAlign.END,
            y_align: Clutter.ActorAlign.START,
            opacity: 0,
        });
        // St.Button stops the release it handles, so a click on one of these
        // never also copies the card.
        const button = (iconName, accessibleName, onClick) =>
            iconButton(iconName, 'notchfolk-clip-action', onClick, {size: 11, accessibleName});

        // Pinned items stay at the front and survive Clear all.
        actions.add_child(button(item.pinned ? 'notchfolk-pin-fill' : 'notchfolk-pin',
            item.pinned ? 'Unpin' : 'Pin',
            () => {
                const pinned = (this._daemon.state.clipboard ?? []).filter(other => other.pinned).length;
                if (!item.pinned && pinned >= MAX_PINNED) {
                    this.flash(item, 'notchfolk-pin', 'Pins full · unpin one');
                    return;
                }
                this._daemon.call('clipboard', 'SetPinned', item.id, !item.pinned);
                if (!item.pinned)
                    this.flash(item, 'notchfolk-pin-fill', 'Pinned');
            }));

        if (item.kind === 'image' || item.kind === 'files') {
            actions.add_child(button('notchfolk-shelf', 'Add to the Files tab', () => {
                const shelf = this._daemon.state.shelf ?? [];
                const fresh = item.kind === 'image'
                    ? 1
                    : item.uris.filter(uri => !shelf.some(file => file.uri === uri)).length;
                if (shelf.length + fresh > this._capacity) {
                    this.flash(item, 'notchfolk-shelf', 'Files is full');
                    return;
                }
                if (item.kind === 'image')
                    this._shelveImage(item);
                else
                    this._daemon.call('shelf', 'Add', item.uris);
                this.flash(item, 'notchfolk-shelf', 'Added to Files');
            }));
        } else {
            actions.add_child(button('notchfolk-tasks', 'Add to Reminders', () => {
                const title = item.preview.split('\n').find(line => line.trim())?.trim().slice(0, 120);
                if (!title)
                    return;
                this._daemon.call('todo', 'Add', title);
                this.flash(item, 'notchfolk-tasks', 'Added to Reminders');
            }));
        }

        actions.add_child(button('notchfolk-close-symbolic', 'Remove', () => {
            // Removed at once; the card fades away, then the ones after it close up.
            this._daemon.call('clipboard', 'Remove', item.id);
            card._removed = true;
            card.reactive = false;
            this._leaving++;
            card.ease({opacity: 0, ...timed(TOUCH.release), onStopped: () => {
                this._leaving--;
                // Not answered yet, notchfolkd's list will redraw them.
                if (!this._destroyed && !this._daemon.state.clipboard?.some(({id}) => id === item.id))
                    this.update();
            }});
        }));
        return actions;
    }
});
