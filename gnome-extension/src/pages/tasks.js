// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// Reminders: active and completed lists with a shared progress summary.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {protectContent} from '../privateContent.js';
import {VERTICAL, iconSize} from '../compat.js';
import {icon, iconButton, label, soundOnClick, wrapLines} from '../widgets.js';
import {Page} from './page.js';

/** How long the checkmark takes to pop into the circle. */
const TICK_MS = 200;
/** A ticked reminder stays this long before folding into the completed list. */
const LINGER_MS = 900;
/** How long it takes to fade and fold away. */
const LEAVE_MS = 260;
/** The strike drawn across the title, and a new reminder opening its row. */
const STRIKE_MS = 180;
const ARRIVE_MS = 220;

/** Calls `callback(hovered)` as the pointer comes onto `actor` or leaves it, as St's `hover` would, but
 * without the :hover restyle of all inside it (for rows with no :hover style). */
export function onHover(actor, callback) {
    let hovered = false;
    const set = value => {
        if (value === hovered)
            return;
        hovered = value;
        callback(value);
    };
    actor.connect('enter-event', () => {
        set(true);
        return Clutter.EVENT_PROPAGATE;
    });
    actor.connect('leave-event', (_actor, event) => {
        const related = event.get_related();
        if (!related || !actor.contains(related))
            set(false);
        return Clutter.EVENT_PROPAGATE;
    });
    actor.connect('notify::mapped', () => {
        if (!actor.mapped)
            set(false);
    });
}

/** A reminder's row, never shorter than it wants: the list's scroll view lays rows out at their minimum
 * height, and a box takes a wrapped title's minimum as one line. */
const ReminderRow = GObject.registerClass(
class ReminderRow extends St.BoxLayout {
    /** Natural height as the minimum too. */
    vfunc_get_preferred_height(forWidth) {
        const [, natural] = super.vfunc_get_preferred_height(forWidth);
        return [natural, natural];
    }

    /** Shorter only while opening or folding: its contents keep their full height, cut below. Squeezed,
     * St would draw the ring at that size and keep it, blurred, once the row is whole. */
    vfunc_allocate(box) {
        const [, natural] = super.vfunc_get_preferred_height(box.get_width());
        if (box.get_height() >= natural) {
            super.vfunc_allocate(box);
            return;
        }
        const full = box.copy();
        full.y2 = box.y1 + natural;
        super.vfunc_allocate(full);
        this.set_allocation(box);
    }
});

// The reminder list, kept in notchfolkd's todo store.
export const TasksPage = GObject.registerClass(
class TasksPage extends Page {
    /** `height` is the expanded island's page height. */
    _init(daemon, {height}) {
        super._init(daemon, {
            style_class: 'notchfolk-page notchfolk-reminders',
            layout_manager: new Clutter.BinLayout(),
            height,
        });
        this.name = 'reminders';
        this._editing = false;
        this._filter = 'Active';
        /** The reminder being renamed, if any; the list holds still meanwhile. */
        this._renaming = null;
        /** Reminders on their way out, each with whether it was ticked or deleted; the list holds still meanwhile. */
        this._leaving = new Map();
        /** Gone from the list, until notchfolkd reports them done or deleted. */
        this._gone = new Set();
        /** Each shown reminder's row by id, kept while the reminder is unchanged. */
        this._rows = new Map();

        const page = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-reminders-page', x_expand: true, y_expand: true});
        page.add_child(this._buildHeader());
        const layout = new St.BoxLayout({style_class: 'notchfolk-reminders-layout', x_expand: true, y_expand: true});
        const column = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-reminders-content', x_expand: true, y_expand: true});
        this._list = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-reminder-list'});
        const contents = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-reminders-scroll-content'});
        contents.add_child(this._list);
        this._scheduled = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-reminders-scheduled'});
        this._scheduledHeading = new St.BoxLayout({style_class: 'notchfolk-reminders-scheduled-heading'});
        this._scheduledHeading.add_child(label('Upcoming', 'notchfolk-reminders-scheduled-title'));
        this._scheduledCount = label('', 'notchfolk-reminders-scheduled-count');
        this._scheduledHeading.add_child(this._scheduledCount);
        this._scheduled.add_child(this._scheduledHeading);
        this._scheduledRows = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-reminders-scheduled-list'});
        this._scheduled.add_child(this._scheduledRows);
        this._scheduled.visible = false;
        contents.add_child(this._scheduled);
        this._recent = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-reminders-scheduled'});
        this._recentHeading = new St.BoxLayout({style_class: 'notchfolk-reminders-scheduled-heading'});
        this._recentHeading.add_child(label('Last 7 days', 'notchfolk-reminders-scheduled-title'));
        this._recentCount = label('', 'notchfolk-reminders-scheduled-count');
        this._recentHeading.add_child(this._recentCount);
        this._recent.add_child(this._recentHeading);
        this._recentRows = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-reminders-scheduled-list'});
        this._recent.add_child(this._recentRows);
        this._recent.visible = false;
        contents.add_child(this._recent);
        this._scroll = new St.ScrollView({
            style_class: 'notchfolk-reminder-scroll',
            hscrollbar_policy: St.PolicyType.NEVER,
            // Scrolls with the wheel or touchpad; no scrollbar over the list.
            vscrollbar_policy: St.PolicyType.EXTERNAL,
            x_expand: true,
            y_expand: true,
        });
        this._scroll.set_child(contents);
        this._empty = label('', 'notchfolk-reminders-empty', {x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER});
        const middle = new St.Widget({layout_manager: new Clutter.BinLayout(), x_expand: true, y_expand: true});
        middle.add_child(this._scroll);
        middle.add_child(this._empty);
        column.add_child(middle);
        column.add_child(this._buildNewRow());
        layout.add_child(column);
        layout.add_child(this._buildSummary());
        page.add_child(layout);
        this.add_child(page);
        this.setPrivate = protectContent(this, page);

        this.watch(['tasks', 'reminders', 'reminderHistory'], () => this._update());
        this._update();
    }

    /** Room for a reminder with a description above the composer. */
    get extraHeight() {
        return 48;
    }

    /** Open and done alike, as notchfolkd has them. */
    _tasks() {
        return this.daemon.state.tasks ?? [];
    }

    _scheduledItems() {
        return [...(this.daemon.state.reminders ?? [])].sort((a, b) => a.due_ms - b.due_ms);
    }

    _syncProgress(tasks = this._tasks(), scheduled = this._scheduledItems()) {
        const done = tasks.filter(task => task.done || (this._leaving.get(task.id) === 'ticked')).length;
        const percent = tasks.length ? done / tasks.length : 0;
        this._pending.text = `·  ${tasks.length - done + scheduled.length} pending`;
        this._progress.text = `${done}`;
        this._progressTotal.text = `/ ${tasks.length}`;
        this._progressPercent.text = `${Math.round(percent * 100)}%`;
        this._progressFill.scale_x = percent;
    }

    _buildHeader() {
        const header = new St.BoxLayout({style_class: 'notchfolk-reminders-header'});
        header.add_child(label('Reminders', 'notchfolk-reminders-title'));
        this._pending = label('', 'notchfolk-reminders-pending', {x_expand: true, x_align: Clutter.ActorAlign.START});
        header.add_child(this._pending);

        const filters = new St.BoxLayout({style_class: 'notchfolk-reminders-filters'});
        this._filters = new Map();
        for (const name of ['Active', 'Done', 'All']) {
            const filter = new St.Button({
                label: name,
                style_class: 'notchfolk-reminders-filter',
                can_focus: true,
                toggle_mode: true,
                checked: name === this._filter,
            });
            soundOnClick(filter, () => this._setFilter(name));
            this._filters.set(name, filter);
            filters.add_child(filter);
        }
        header.add_child(filters);

        const editContents = new St.BoxLayout({style_class: 'notchfolk-reminders-action-contents'});
        editContents.add_child(new St.Icon({gicon: icon('notchfolk-edit-symbolic'), icon_size: iconSize(12)}));
        this._editLabel = label('Edit', 'notchfolk-reminders-action-label');
        editContents.add_child(this._editLabel);
        this._editButton = new St.Button({
            style_class: 'notchfolk-reminders-action notchfolk-reminders-edit-action',
            child: editContents,
            can_focus: true,
            accessible_name: 'Edit reminders',
        });
        soundOnClick(this._editButton, () => this._toggleEditing());
        header.add_child(this._editButton);
        return header;
    }

    _setFilter(name) {
        this._filter = name;
        for (const [filter, button] of this._filters)
            button.checked = filter === name;
        this._update();
        this._scroll.vadjustment.value = 0;
    }

    _buildSummary() {
        const summary = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-reminders-summary'});
        const heading = new St.BoxLayout({x_expand: true});
        heading.add_child(label('PROGRESS', 'notchfolk-reminders-progress-caption', {x_expand: true}));
        this._progressPercent = label('', 'notchfolk-reminders-progress-caption notchfolk-reminders-progress-percent',
            {x_align: Clutter.ActorAlign.END});
        heading.add_child(this._progressPercent);
        summary.add_child(heading);

        const count = new St.BoxLayout({style_class: 'notchfolk-reminders-count'});
        this._progress = label('', 'notchfolk-reminders-progress');
        this._progressTotal = label('', 'notchfolk-reminders-progress-total');
        count.add_child(this._progress);
        count.add_child(this._progressTotal);
        summary.add_child(count);
        summary.add_child(label('completed', 'notchfolk-reminders-progress-summary'));

        const footer = new St.Bin({y_expand: true, y_align: Clutter.ActorAlign.END});
        const track = new St.Widget({style_class: 'notchfolk-reminders-track', layout_manager: new Clutter.BinLayout(), x_expand: true});
        this._progressFill = new St.Widget({style_class: 'notchfolk-reminders-fill', x_expand: true, y_expand: true});
        this._progressFill.set_pivot_point(0, 0.5);
        track.add_child(this._progressFill);
        footer.set_child(track);
        summary.add_child(footer);
        return summary;
    }

    _toggleEditing() {
        this._editing = !this._editing;
        this._editLabel.text = this._editing ? 'Done' : 'Edit';
        this._editButton.accessible_name = this._editing ? 'Finish editing reminders' : 'Edit reminders';
        if (this._editing)
            this._editButton.add_style_pseudo_class('checked');
        else
            this._editButton.remove_style_pseudo_class('checked');
        for (const row of this._rows.values())
            row._showActions(false);
    }

    _buildNewRow() {
        const row = new St.BoxLayout({style_class: 'notchfolk-reminders-composer'});
        const field = new St.BoxLayout({
            style_class: 'notchfolk-reminders-composer-field',
            x_expand: true,
            reactive: true,
        });
        field.add_child(new St.Icon({gicon: icon('notchfolk-plus-symbolic'), icon_size: iconSize(12)}));
        this._entry = new St.Entry({
            style_class: 'notchfolk-reminder-field',
            hint_text: 'Add a reminder…',
            accessible_name: 'Add a reminder',
            can_focus: true,
            x_expand: true,
        });
        field.add_child(this._entry);
        field.add_child(label('↵', 'notchfolk-reminders-return'));
        field.connect('button-press-event', () => {
            this._focusNew();
            return Clutter.EVENT_PROPAGATE;
        });
        row.add_child(field);
        row.add_child(iconButton('notchfolk-plus-symbolic', 'notchfolk-reminders-add-action', () => {
            if (this._entry.text.trim())
                this._add();
            else
                this._focusNew();
        }, {size: 16, accessibleName: 'Add reminder'}));

        const text = this._entry.clutter_text;
        // Enter adds it and leaves the field ready for the next.
        text.connect('activate', () => this._add());
        // The entry needs the keyboard grab before Clutter handles the field click.
        text.connect('button-press-event', () => {
            this.emit('request-keyboard', true);
            return Clutter.EVENT_PROPAGATE;
        });
        text.connect('key-press-event', (_text, event) => {
            if (event.get_key_symbol() !== Clutter.KEY_Escape)
                return Clutter.EVENT_PROPAGATE;
            this._stopAdding();
            return Clutter.EVENT_STOP;
        });
        return row;
    }

    _focusNew() {
        this.emit('request-keyboard', true);
        this._entry.grab_key_focus();
    }

    /** Scrolls to the bottom once the list has laid out. */
    _revealNew() {
        this.later('reveal-new', 40, () => {
            const adjustment = this._scroll.vadjustment;
            adjustment.ease(adjustment.upper - adjustment.page_size, {duration: 200, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
        });
    }

    /** Sends the typed title to notchfolkd. */
    async _add() {
        const text = this._entry.text.trim();
        if (!text)
            return;
        this._entry.text = '';
        if (this._filter === 'Done')
            this._setFilter('Active');
        await this.daemon.call('todo', 'Add', text);
        this._revealNew();
    }

    /** Clears the field and gives the keyboard back if it had it. */
    _stopAdding() {
        const hadFocus = this._entry.clutter_text.has_key_focus();
        this._entry.text = '';
        if (hadFocus)
            this.emit('request-keyboard', false);
    }

    // Showing

    /** Brings the rows in line with notchfolkd's list, unless a rename or a tick is under way. */
    _update() {
        const scheduled = this._scheduledItems();
        this._syncProgress(this._tasks(), scheduled);
        if (this._renaming !== null || this._leaving.size > 0)
            return;
        const tasks = this._tasks();
        // A ticked row folds away briefly, then returns checked for the rest of the day.
        this._gone = new Set(tasks.filter(task => !task.done && this._gone.has(task.id)).map(task => task.id));
        const shown = tasks.filter(task => {
            if (this._filter === 'All')
                return task.done || !this._gone.has(task.id);
            return this._filter === 'Done' ? task.done : !task.done && !this._gone.has(task.id);
        }).sort((a, b) => a.id - b.id);
        // The rows of unchanged reminders stay; those of changed or gone ones go.
        const keys = new Map(shown.map(task => [task.id, JSON.stringify(task)]));
        const going = [...this._rows].filter(([id, row]) => keys.get(id) !== row._key);
        // A row's field losing its focus as it is destroyed upsets the input method: let go of it first.
        const focus = global.stage.get_key_focus();
        if (focus && going.some(([, row]) => row.contains(focus)))
            global.stage.set_key_focus(null);
        for (const [id, row] of going) {
            row.destroy();
            this._rows.delete(id);
        }
        // One added while the list is on screen opens its row; on first showing, all are there.
        const known = this.mapped ? this._known : null;
        let previous = null;
        for (const task of shown) {
            let row = this._rows.get(task.id);
            if (!row) {
                row = this._row(task);
                row._key = keys.get(task.id);
                this._rows.set(task.id, row);
                if (previous)
                    this._list.insert_child_above(row, previous);
                else
                    this._list.insert_child_at_index(row, 0);
                if (known && !known.has(task.id))
                    this._arrive(row);
            } else if (row.get_previous_sibling() !== previous) {
                if (previous)
                    this._list.set_child_above_sibling(row, previous);
                else
                    this._list.set_child_below_sibling(row, null);
            }
            previous = row;
        }
        this._known = new Set(shown.map(task => task.id));
        this._scheduled.visible = this._filter !== 'Done' && scheduled.length > 0;
        this._scheduledCount.text = `${scheduled.length}`;
        const scheduledKey = JSON.stringify(scheduled);
        if (scheduledKey !== this._scheduledKey) {
            this._scheduledKey = scheduledKey;
            this._scheduledRows.destroy_all_children();
            for (const item of scheduled)
                this._scheduledRows.add_child(this._scheduledRow(item));
        }

        const history = this.daemon.state.reminderHistory ?? [];
        this._recent.visible = this._filter !== 'Active' && history.length > 0;
        this._empty.visible = shown.length === 0 && !this._scheduled.visible && !this._recent.visible;
        this._empty.text = this._filter === 'Done' ? 'No completed reminders' : tasks.length ? 'All done' : 'No reminders yet';
        this._recentCount.text = `${history.length}`;
        const historyKey = JSON.stringify(history);
        if (historyKey !== this._recentKey) {
            this._recentKey = historyKey;
            this._recentRows.destroy_all_children();
            for (const item of history)
                this._recentRows.add_child(this._historyRow(item));
        }
    }

    /** A shown reminder, kept for a week: what it said and when it was due. */
    _historyRow(item) {
        const row = new St.BoxLayout({style_class: 'notchfolk-reminder-scheduled-row'});
        row.add_child(new St.Widget({style_class: 'notchfolk-reminder-scheduled-marker', y_align: Clutter.ActorAlign.CENTER}));

        const details = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-reminder-scheduled-details', x_expand: true});
        const title = label(item.text, 'notchfolk-reminder-scheduled-text', {x_expand: true});
        wrapLines(title);
        details.add_child(title);
        const when = this._scheduledTime(item.due_ms);
        details.add_child(label(when, 'notchfolk-reminder-scheduled-time'));
        row.add_child(details);
        return row;
    }

    /** A timed reminder stays visible here until it is dismissed or shown. */
    _scheduledRow(item) {
        const row = new St.BoxLayout({style_class: 'notchfolk-reminder-scheduled-row'});
        row.add_child(new St.Widget({style_class: 'notchfolk-reminder-scheduled-marker', y_align: Clutter.ActorAlign.CENTER}));

        const details = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-reminder-scheduled-details', x_expand: true});
        const title = label(item.text, 'notchfolk-reminder-scheduled-text', {x_expand: true});
        wrapLines(title);
        details.add_child(title);
        details.add_child(label(this._scheduledTime(item.due_ms), 'notchfolk-reminder-scheduled-time'));
        row.add_child(details);

        let dismissing = false;
        row.add_child(iconButton('notchfolk-close-symbolic', 'notchfolk-button-flat notchfolk-reminder-scheduled-dismiss', () => {
            if (dismissing)
                return;
            dismissing = true;
            this.daemon.call('reminders', 'Dismiss', item.id);
        }, {size: 10, accessibleName: `Dismiss ${item.text}`}));
        return row;
    }

    /** Uses the shell's local timezone, matching how the reminder was scheduled. */
    _scheduledTime(dueMs) {
        const due = GLib.DateTime.new_from_unix_local(Math.floor(Number(dueMs) / 1000));
        if (!due)
            return '';
        const now = GLib.DateTime.new_now_local();
        const date = due.format('%F');
        if (date === now.format('%F'))
            return `Today · ${due.format('%H:%M')}`;
        if (date === now.add_days(1).format('%F'))
            return `Tomorrow · ${due.format('%H:%M')}`;
        return `${due.format('%a, %b %e').trim()} · ${due.format('%H:%M')}`;
    }

    /** Opens `row` from nothing to its height, fading in, while the rows below make room. */
    _arrive(row) {
        // At the list's width: a title that wraps is taller.
        const [, height] = row.get_preferred_height(this._list.width || -1);
        row.clip_to_allocation = true;
        row.height = 0;
        row.opacity = 0;
        // Rebuilt by the next update before it ended, it is stopped while torn down: leave it be then.
        let gone = false;
        row.connect('destroy', () => (gone = true));
        row.ease({
            height,
            opacity: 255,
            duration: ARRIVE_MS,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onStopped: () => {
                if (gone)
                    return;
                row.height = -1;
                row.clip_to_allocation = false;
            },
        });
    }

    /** One reminder: tick ring, title, and inline actions. */
    _row(task) {
        // Never y_expand: its column fills it, and once a child changes (a rename) the row would ask to
        // expand too and take all the list's room.
        const row = new ReminderRow({style_class: 'notchfolk-reminder', reactive: true, y_expand: false});

        // The tick box: an empty ring, then a checkmark that pops into the filled circle.
        const dot = new St.Icon({
            gicon: icon('notchfolk-check-symbolic'),
            icon_size: iconSize(10),
            style_class: 'notchfolk-reminder-checkmark',
            opacity: 0,
            scale_x: 0,
            scale_y: 0,
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
        });
        dot.set_pivot_point(0.5, 0.5);
        // By the first line of a title that wraps.
        const check = new St.Button({
            style_class: 'notchfolk-reminder-check',
            child: dot,
            accessible_name: task.done ? 'Mark as not done' : 'Mark as done',
            can_focus: true,
            y_align: Clutter.ActorAlign.START,
        });
        if (task.done) {
            check.add_style_pseudo_class('checked');
            dot.scale_x = dot.scale_y = 1;
            dot.opacity = 255;
            row.add_style_class_name('notchfolk-reminder-done');
        }
        row.add_child(check);

        // The title over its own strike line, so long titles can wrap cleanly.
        const column = new St.BoxLayout({...VERTICAL, x_expand: true, y_expand: true});
        const content = new St.BoxLayout({style_class: 'notchfolk-reminder-content', y_expand: true});
        const titleBox = new St.Widget({style_class: 'notchfolk-reminder-title-box', layout_manager: new Clutter.BinLayout(),
            x_expand: true, y_align: Clutter.ActorAlign.CENTER});
        const [heading, ...details] = task.title.split(/\r?\n/);
        const title = label(heading, 'notchfolk-reminder-title', {reactive: true, x_expand: true});
        // A long one wraps, to be read whole.
        wrapLines(title);
        // Click the title to rename it in place.
        const rename = () => {
            // One rename at a time: starting another would rebuild the list mid focus change.
            if (this._renaming === null && !this._leaving.has(task.id))
                this._startRenaming(titleBox, title, task, heading, details);
            return Clutter.EVENT_STOP;
        };
        title.connect('button-release-event', rename);
        // As wide as the box, scaled from the left to the text's width when ticked.
        const strike = new St.Widget({style_class: 'notchfolk-reminder-strike', scale_x: 0, x_expand: true, y_align: Clutter.ActorAlign.CENTER});
        strike.set_pivot_point(0, 0.5);
        titleBox.add_child(title);
        titleBox.add_child(strike);
        if (task.done) {
            title.add_style_class_name('done');
            row.connect('notify::mapped', () => {
                if (!row.mapped)
                    return;
                const box = titleBox.width;
                // In stage px, like the box: the layout is at the display's own scale (see `_tick`).
                const textWidth = title.clutter_text.get_layout().get_pixel_size()[0] /
                    (title.clutter_text.get_resource_scale() || 1);
                strike.scale_x = box > 0 ? Math.min(1, textWidth / box) : 1;
            });
        }
        content.add_child(titleBox);

        const edit = iconButton('notchfolk-edit-symbolic', 'notchfolk-button-flat notchfolk-reminder-action',
            rename, {size: 13, accessibleName: 'Rename reminder'});
        content.add_child(edit);
        const more = iconButton('view-more-horizontal-symbolic', 'notchfolk-button-flat notchfolk-reminder-action',
            () => {
                row._showActions(true);
                row._removeButton.grab_key_focus();
            }, {size: 13, accessibleName: 'More reminder actions'});
        content.add_child(more);
        const remove = iconButton('notchfolk-close-symbolic', 'notchfolk-button-flat notchfolk-reminder-action notchfolk-reminder-remove',
            () => this._remove(task, row), {size: 13, accessibleName: 'Delete reminder'});
        row._removeButton = remove;
        content.add_child(remove);
        row._showActions = open => {
            remove.visible = this._editing || open;
            more.visible = !remove.visible;
        };
        remove.connect('key-focus-out', () => row._showActions(false));
        row._showActions(false);

        column.add_child(content);
        if (details.join('').trim()) {
            const description = label(details.join('\n').trim(), 'notchfolk-reminder-description', {x_expand: true});
            wrapLines(description);
            column.add_child(description);
        }
        row.add_child(column);

        soundOnClick(check, () => {
            if (task.done) {
                this.daemon.call('todo', 'SetDone', task.id, false);
                return;
            }
            this._tick(task, {row, check, dot, title, strike});
        });
        return row;
    }

    // Ticks a reminder: the circle turns green, the title is struck through, then it folds into the
    // completed list. A second tap during the short linger undoes it.
    _tick(task, {row, check, dot, title, strike}) {
        // Folding away already: too late to undo. A flag, not `reactive`: that restyles the box (:insensitive).
        if (row._folding)
            return;
        const name = `leave-${task.id}`;
        const pop = shown => {
            dot.remove_all_transitions();
            dot.ease({
                scale_x: shown ? 1 : 0,
                scale_y: shown ? 1 : 0,
                opacity: shown ? 255 : 0,
                duration: TICK_MS,
                mode: shown ? Clutter.AnimationMode.EASE_OUT_BACK : Clutter.AnimationMode.EASE_OUT_QUAD,
            });
        };
        if (this._leaving.has(task.id)) {
            this.cancel(name);
            this._leaving.delete(task.id);
            this._syncProgress();
            row.remove_style_class_name('notchfolk-reminder-done');
            check.remove_style_pseudo_class('checked');
            check.accessible_name = 'Mark as done';
            title.remove_style_class_name('done');
            pop(false);
            strike.remove_transition('scale-x');
            strike.ease({scale_x: 0, duration: STRIKE_MS, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
            return;
        }
        // The text's own width, as laid out (cut short with … when long); measured before restyling.
        // The strike's box, not the title's: the title is off it while being renamed.
        const box = strike.get_parent()?.width ?? 0;
        // Its layout at the display's own scale (a 200% display Mutter scales, St at 1): in stage px.
        const textWidth = title.clutter_text.get_layout().get_pixel_size()[0] /
            (title.clutter_text.get_resource_scale() || 1);
        this._leaving.set(task.id, 'ticked');
        this._syncProgress();
        row.add_style_class_name('notchfolk-reminder-done');
        check.add_style_pseudo_class('checked');
        check.accessible_name = 'Not done';
        // On the title alone: on the row it restyled every widget in it, in the click's frame.
        title.add_style_class_name('done');
        pop(true);
        // Struck through from the left, as the dot pops in.
        strike.remove_transition('scale-x');
        strike.ease({
            scale_x: box > 0 ? Math.min(1, textWidth / box) : 1,
            duration: STRIKE_MS,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
        this.later(name, LINGER_MS, () => this._fold(task, row, () => this.daemon.call('todo', 'SetDone', task.id, true)));
    }

    /** Deletes a reminder at once; its row folds away. */
    async _remove(task, row) {
        // Once: a double click would ask notchfolkd to delete what is already gone.
        if (row._folding)
            return;
        // Ticked a moment ago: deleted all the same.
        this.cancel(`leave-${task.id}`);
        this._leaving.set(task.id, 'deleted');
        this._fold(task, row);
        const {result} = await this.daemon.attempt('todo', 'Remove', task.id);
        if (result || this._destroyed)
            return;
        // Refused, or notchfolkd is away: it is still there, so its row is made again, folded away by now or not.
        this._leaving.delete(task.id);
        this._gone.delete(task.id);
        row._key = null;
        this._update();
    }

    /** Folds `row` away, the rows below sliding up into its place, then calls `gone`. */
    _fold(task, row, gone = () => {}) {
        row._folding = true;
        row.clip_to_allocation = true;
        row.ease({
            opacity: 0,
            height: 0,
            duration: LEAVE_MS,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onStopped: () => {
                // Already settled by `onDeactivate`, whose rebuild is what stopped this; or Notchfolk stopped.
                if (this._destroyed || !this._leaving.delete(task.id))
                    return;
                this._gone.add(task.id);
                gone();
                this._update();
            },
        });
    }

    // Renaming

    /** Swaps the title for a field; Enter or a click away saves, Esc cancels. */
    _startRenaming(titleBox, title, task, heading, details) {
        const entry = new St.Entry({style_class: 'notchfolk-reminder-field', text: heading, x_expand: true, can_focus: true});
        titleBox.replace_child(title, entry);
        this._renaming = task.id;
        // Built anew once renamed, with its title back in place of the field.
        this._rows.get(task.id)._key = null;
        this.emit('request-keyboard', true);
        entry.grab_key_focus();
        entry.clutter_text.set_selection(0, -1);

        let finished = false;
        const finish = save => {
            if (finished)
                return;
            finished = true;
            const text = entry.text.trim();
            if (this._renaming === task.id)
                this._renaming = null;
            if (save && text && text !== heading)
                this.daemon.call('todo', 'Rename', task.id, [text, ...details].join('\n'));
            // After this event: it may come as focus moves, and the entry must outlive the move. Kept as the page
            // goes (a click outside closes it): its title must come back in place of the field.
            this.later('renamed', 0, () => {
                this._update();
                this._releaseKeyboard();
            }, {keep: true});
        };
        entry.clutter_text.connect('activate', () => finish(true));
        // Clicking elsewhere keeps the new name, as in Files.
        entry.clutter_text.connect('key-focus-out', () => finish(true));
        entry.clutter_text.connect('key-press-event', (_text, event) => {
            if (event.get_key_symbol() !== Clutter.KEY_Escape)
                return Clutter.EVENT_PROPAGATE;
            finish(false);
            return Clutter.EVENT_STOP;
        });
    }

    /** Gives the keyboard back, unless a field here still has it (focus moved from one to another). */
    _releaseKeyboard() {
        const focus = global.stage.get_key_focus();
        if (!focus || !this.contains(focus))
            this.emit('request-keyboard', false);
    }

    /** Ends whatever was under way, so the list is settled next time. */
    onDeactivate() {
        this._stopAdding();
        // Nothing in the middle of anything: the list stays as it is, with no rebuild as the page goes.
        if (this._renaming === null && this._leaving.size === 0)
            return;
        const renaming = this._renaming !== null;
        this._renaming = null;
        // Closing cancels the linger: ticked ones are done now, so the list never stays frozen.
        for (const [id, how] of this._leaving) {
            this._gone.add(id);
            if (how === 'ticked')
                this.daemon.call('todo', 'SetDone', id, true);
        }
        this._leaving.clear();
        this._update();
        // The rename ends with the rebuild, but its own release is cancelled as the page goes.
        if (renaming)
            this.emit('request-keyboard', false);
    }
});
