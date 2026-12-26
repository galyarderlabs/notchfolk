// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const source = read('src/pages/calendar.js');
function method(signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

test('event rows have a start column, full-height colour bar, full title, and duration', () => {
    class Box {
        constructor(params = {}) { Object.assign(this, params); this.children = []; this.opacity = 255; }
        add_child(child) { this.children.push(child); }
    }
    const context = {
        EventRow: Box,
        St: {Widget: class { constructor(params) { Object.assign(this, params); } }},
        Clutter: {ActorAlign: {CENTER: 2, FILL: 3}},
        PENDING_OPACITY: 140,
        cssColor: color => `rgb(${color.join(', ')})`,
        startOfDay: () => new Date(2026, 9, 28),
        timeText: date => `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`,
        durationText: () => '1 h 30 min',
        label: (text, style_class, params = {}) => ({text, style_class, ...params}),
        wrapLines: title => (title.wrapped = true),
        editable: () => false,
    };
    const rowFor = runInNewContext(`({${method('_eventRow(event, now, hasActions, hasEdits, state) {')}})._eventRow`, context);
    const event = {
        title: 'A long title that wraps instead of being cut', start: new Date(2026, 9, 28, 9),
        end: new Date(2026, 9, 28, 10, 30), allDay: false, ownId: null, desktop: null,
        color: [10, 132, 255], pending: false, waiting: false,
    };
    const row = rowFor.call({_selected: new Date(2026, 9, 28)}, event, new Date(2026, 9, 28, 8), false, false, '');
    assert.equal(row.children[0].text, '9:00');
    assert.match(row.children[0].style_class, /notchfolk-cal-event-at/);
    assert.match(row.children[1].style_class, /notchfolk-cal-event-bar/);
    assert.equal(row.children[1].y_align, 3);
    assert.equal(row.children[2].text, event.title);
    assert.equal(row.children[2].wrapped, true);
    assert.equal(row.children[2].x_expand, true);
    assert.equal(row.meta.text, '1 h 30 min');
});

test('current and next event states drive green now and a live countdown', () => {
    const context = {
        timeText: () => '13:20',
        untilText: (start, now) => `in ${Math.round((start - now) / 60000)} min`,
    };
    const tell = runInNewContext(`({${method('_tellTime(now) {')}})._tellTime`, context);
    const page = {
        _nowTime: {},
        _nextRow: {meta: {}, lasts: '45 min', start: 14 * 60 * 60000},
    };
    tell.call(page, 13 * 60 * 60000);
    assert.equal(page._nowTime.text, '13:20');
    assert.equal(page._nextRow.meta.text, '45 min · in 60 min');
    assert.ok(source.includes("state === 'now' ? 'now' : lasts"));
    assert.ok(source.includes("' notchfolk-cal-event-now'"));
    assert.ok(source.includes("if (state === 'next')"));
});

test('today inserts the red current-time line and caps the list at four events with hidden counts', () => {
    assert.ok(source.includes('const marks = +this._selected === +this._today ? agendaMarks(events, now) : null;'));
    assert.ok(source.includes('if (index === marks?.line)'));
    assert.ok(source.includes('if (marks?.line === events.length)'));
    assert.ok(source.includes('if (rows.length > EVENTS_AT_ONCE)'));
    assert.ok(source.includes('const last = rows[EVENTS_AT_ONCE - 1];'));
    assert.ok(source.includes('hiddenText(hiddenRows('));
    assert.ok(source.includes("adjustment.connect('notify::value', settle);"));
    const css = read('stylesheet.css');
    for (const selector of ['.notchfolk-cal-now-time', '.notchfolk-cal-now-rule', '.notchfolk-cal-hidden',
        '.notchfolk-cal-event-bar', '.notchfolk-cal-event-time.notchfolk-cal-event-now'])
        assert.ok(css.includes(selector), `missing ${selector}`);
});

test('connected-calendar editors, removal, and event alerts keep their existing contracts', () => {
    assert.ok(source.includes("this.daemon.call('calendar', 'Remove', event.ownId)"));
    assert.ok(source.includes("this.daemon.attemptQuietly('calendar', 'RemoveDesktop', source, uid)"));
    assert.ok(source.includes('() => this._editEvent(event)'));
    assert.ok(source.includes('() => this._confirmDesktopRemoval(event)'));
    assert.ok(source.includes("this.emit('event-soon', JSON.stringify({id: next.id, title: next.title,"));
    assert.ok(source.includes('this._scheduleAlarm();'));
});

test('month title and arrows translate to the first and last date columns', () => {
    assert.ok(source.includes("column.connect('notify::allocation'"));
    assert.ok(source.includes('const inset = Math.max(0, (this._grid.width / 7 - date.get_preferred_width(-1)[1]) / 2);'));
    assert.ok(source.includes('titleButton.translation_x = move;'));
    assert.ok(source.includes('arrows.forEach(arrow => (arrow.translation_x = -move));'));
});

test('the editor keeps the whole title, shows four lines, and scrolls later lines with the caret', () => {
    assert.ok(source.includes('get _titleText()'));
    assert.ok(source.includes('_followCaret() {'));
    assert.ok(source.includes('Math.min(lines, TITLE_LINES)'));
    assert.ok(source.includes("text.connect('cursor-changed'"));
    assert.ok(source.includes("text.connect('key-focus-in'"));
    assert.ok(source.includes('const TITLE_LINES = 4;'));

    const classes = new Set();
    const text = {
        allocation: {get_width: () => 100}, width: 100, height: -1,
        get_resource_scale: () => 1,
    };
    const page = {
        _entry: {
            clutter_text: text, text: 'six lines', height: -1,
            get_theme_node: () => ({get_height: () => 30}),
            add_style_class_name: name => classes.add(name), remove_style_class_name: name => classes.delete(name),
        },
        _titleWidth: 100, _titleHeight: -1,
        _titleLayout: shown => shown === ''
            ? {get_line_count: () => 1, get_pixel_size: () => [10, 20]}
            : {get_line_count: () => 6, get_pixel_size: () => [10, 120]},
        _followCaret() { this.followed = true; },
        _syncExtraHeight() {},
    };
    const syncHeight = runInNewContext(`({${method('_syncTitleHeight() {')}})._syncTitleHeight`, {TITLE_LINES: 4});
    syncHeight.call(page);
    assert.equal(page._titleLines, 6);
    assert.equal(page._titleLine, 20);
    assert.equal(text.height, 80);
    assert.equal(page._entry.height, 90);
    assert.equal(page.followed, true);
    assert.ok(classes.has('notchfolk-cal-add-tall'));

    let clip;
    Object.assign(text, {
        text: 'six lines', cursor_position: 9, translation_y: 0,
        set_clip: (...args) => (clip = args), remove_clip() { clip = null; },
    });
    Object.assign(page, {
        _titleLines: 6, _titleLine: 20, _titleFocused: true, _titleTop: 0,
        _titleLayout: () => ({index_to_line_x: () => [5]}),
    });
    const followCaret = runInNewContext(`({${method('_followCaret() {')}})._followCaret`, {TextEncoder, TITLE_LINES: 4});
    followCaret.call(page);
    assert.equal(page._titleTop, 2);
    assert.equal(text.translation_y, -40);
    assert.deepEqual(clip, [0, 40, 100, 80]);
});

test('fitting the editor never truncates a long title and only normalizes pasted newlines', () => {
    const fit = runInNewContext(`({${method('_fitTitle() {')}})._fitTitle`, {});
    const long = 'a complete event title that remains whole even when it needs more than four lines';
    const text = {text: long, cursor_position: long.length};
    const page = {
        _entry: {clutter_text: text, text: long},
        _syncTitleHeight() { this.heightSynced = true; },
        _setTitleShown(shown) { this._entry.text = shown; text.text = shown; },
    };
    assert.equal(fit.call(page), true);
    assert.equal(text.text, long);
    assert.equal(page.heightSynced, true);
    text.text = 'Dinner\nat 7pm';
    text.cursor_position = 11;
    text.set_cursor_position = value => (text.cursor_position = value);
    text.set_selection_bound = () => {};
    fit.call(page);
    assert.equal(text.text, 'Dinner at 7pm');
    assert.equal(text.cursor_position, 11);
});

test('empty days have a Notchfolk icon and yield its room to world clocks and account setup', () => {
    assert.ok(source.includes('const EMPTY_ICON_OPACITY = 150;'));
    assert.ok(source.includes("style_class: 'notchfolk-empty'"));
    assert.ok(source.includes("gicon: icon('notchfolk-calendar-check')"));
    assert.ok(source.includes('this._noEventsTitle = label('));
    assert.ok(source.includes('const roomy = () => (picture.visible = !(this._worldStrip.visible && this._noAccounts.visible));'));
    assert.ok(source.includes("for (const actor of [this._worldStrip, this._noAccounts])"));
    assert.ok(source.includes("label: 'Add calendars in Online Accounts'"));
    assert.ok(existsSync(new URL('../../gnome-extension/icons/notchfolk-calendar-check.svg', import.meta.url)));
    const picture = read('icons/notchfolk-calendar-check.svg');
    assert.ok(picture.includes('M5 3H18A3'));
    assert.ok(picture.includes('M18.2 12.4A4.9'));
    const css = read('stylesheet.css');
    assert.ok(css.includes('.notchfolk-cal-empty { font-size: 13px; font-weight: 500;'));
});
