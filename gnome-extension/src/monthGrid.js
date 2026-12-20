// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {VERTICAL} from './compat.js';
import * as Format from './format.js';
import {label} from './widgets.js';

export {addDays, busyDays, dayKey, startOfDay} from './calendarRules.js';

/** A local Date as a GLib.DateTime, to format it the locale's way. */
function dateTime(date) {
    return GLib.DateTime.new_from_unix_local(Math.floor(date.getTime() / 1000));
}

/** The weekday letters and the month's weeks; `pick(day)` makes each day a button that picks it, or none (Home's
 * card, opened whole by a click). With `fill` the seven columns share the width they are given alike. The Calendar
 * page keeps its own customized grid and editing UI; this shared grid is for Home's read-only card. */
export class MonthGrid {
    constructor({pick = null, fill = false} = {}) {
        this._pick = pick;
        this._fill = fill;
        this.weekStart = Shell.util_get_week_start();
        this.weekend = Format.weekendDays(GLib.getenv('LC_ALL') || GLib.getenv('LC_TIME') || GLib.getenv('LANG') || '');
        this.weekdays = this._row('notchfolk-cal-weekdays');
        // 4 Jan 1970 was a Sunday.
        const days = [...Array(7).keys()].map(i => new Date(1970, 0, 4 + (this.weekStart + i) % 7));
        const names = days.map(day => dateTime(day).format('%a'));
        // A letter each, unless that says too little: two where most days share one ("CN T2 T3" in Vietnamese).
        const initials = names.map(name => name.slice(0, 1).toUpperCase());
        const short = new Set(initials).size < 4 ? names.map(name => name.slice(0, 2).toUpperCase()) : initials;
        days.forEach((day, i) => {
            const weekend = this.weekend.includes(day.getDay());
            this.weekdays.add_child(label(short[i], `notchfolk-cal-weekday${weekend ? ' weekend' : ''}`,
                {x_align: Clutter.ActorAlign.CENTER, x_expand: fill}));
        });
        this.grid = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-cal-grid', y_align: Clutter.ActorAlign.START});
        /** Each day's button, as drawn last. */
        this.dayButtons = [];
    }

    /** A row of seven: as wide as its columns, or with `fill` as wide as it is given, the columns alike. */
    _row(styleClass, props = {}) {
        const row = new St.BoxLayout({style_class: styleClass, x_expand: this._fill, ...props});
        if (this._fill)
            row.layout_manager.homogeneous = true;
        return row;
    }

    /** How many weeks the month starting `month` takes. */
    rows(month) {
        const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
        return Math.ceil(((month.getDay() - this.weekStart + 7) % 7 + daysInMonth) / 7);
    }

    /** Draws the month starting `month` anew, each week `rowHeight` stage px tall, a dot under each day in `busy`;
     * `tall` for the larger days. */
    render(month, {today, selected, busy, rowHeight, tall = false}) {
        const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
        const lead = (month.getDay() - this.weekStart + 7) % 7;
        const rows = this.rows(month);
        this.grid.destroy_all_children();
        this.grid.set_style_class_name(['notchfolk-cal-grid', rows > 5 && 'notchfolk-cal-six-weeks', tall && 'notchfolk-cal-tall']
            .filter(Boolean).join(' '));
        this.dayButtons = [];
        for (let row = 0; row < rows; row++) {
            const week = this._row('notchfolk-cal-week', {height: rowHeight});
            for (let column = 0; column < 7; column++) {
                const number = row * 7 + column - lead + 1;
                week.add_child(number >= 1 && number <= daysInMonth
                    ? this._dayCell(new Date(month.getFullYear(), month.getMonth(), number), busy.has(number), today, selected)
                    : new St.Widget({style_class: 'notchfolk-cal-cell', x_expand: this._fill}));
            }
            this.grid.add_child(week);
        }
    }

    /** Restyles the days for another `today` or `selected`, the month unchanged. */
    restyle(today, selected) {
        this.dayButtons.forEach(button => (button.style_class = this.dayClass(button._day, today, selected)));
    }

    /** A day's style: today (red, picked or with nothing picked; else its number red), picked, or a weekend day. */
    dayClass(day, today, selected) {
        const classes = ['notchfolk-cal-day'];
        const isToday = day.getTime() === today.getTime();
        const picked = selected && day.getTime() === selected.getTime();
        if (isToday)
            classes.push(!selected || picked ? 'today' : 'current-day');
        else if (picked)
            classes.push('selected');
        else if (this.weekend.includes(day.getDay()))
            classes.push('weekend');
        return classes.join(' ');
    }

    /** One day's button, the busy dot inside its circle, at the bottom: under the number on every row height. */
    _dayCell(day, busy, today, selected) {
        const cell = new St.Widget({layout_manager: new Clutter.BinLayout(), style_class: 'notchfolk-cal-cell', x_expand: this._fill});
        // The whole circle, not the number's own height (St.Button centres a child at its size): the dot's margin
        // counts from the circle's edge.
        const face = new St.Widget({layout_manager: new Clutter.BinLayout(), x_expand: true, y_expand: true});
        face.add_child(label(String(day.getDate()), 'notchfolk-cal-day-number',
            {x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER, x_expand: true, y_expand: true}));
        if (busy) {
            const onToday = day.getTime() === today.getTime();
            face.add_child(new St.Widget({style_class: `notchfolk-cal-dot${onToday ? ' on-today' : ''}`,
                x_expand: true, y_expand: true, x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.END}));
        }
        const button = new St.Button({
            style_class: this.dayClass(day, today, selected),
            child: face,
            can_focus: Boolean(this._pick),
            reactive: Boolean(this._pick),
            accessible_name: dateTime(day).format('%A %-d %B'),
            x_expand: true,
            y_expand: true,
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
        });
        if (this._pick)
            button.connect('clicked', () => this._pick(day));
        button._day = day;
        this.dayButtons.push(button);
        cell.add_child(button);
        return cell;
    }
}
