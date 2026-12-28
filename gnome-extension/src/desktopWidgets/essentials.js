// SPDX-License-Identifier: GPL-3.0-or-later

import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import PangoCairo from 'gi://PangoCairo';
import St from 'gi://St';

import {VERTICAL} from '../compat.js';
import {duration} from '../format.js';
import {leftOf, timerColor} from '../timerRules.js';
import {metricFresh} from '../vitalsConfig.js';
import {Ring} from '../widgets.js';
import {watchClock} from '../wallClock.js';

export const NOTE_KEY = 'desktop-widget-note';
const CHART_COLOURS = {aqua: [0.33, 0.82, 0.96], lime: [0.64, 0.89, 0.45], peach: [1, 0.68, 0.43]};
const DIGITS = new Intl.NumberFormat(undefined, {maximumFractionDigits: 1});
const PHASES = {focus: 'Focus', short_break: 'Short break', long_break: 'Long break'};
const NOTE_SAMPLE = 'Bring the camera on the afternoon walk.';

function label(box, text = '', style_class = 'notchfolk-widget-note') {
    const actor = new St.Label({text, style_class, x_expand: true});
    box.add_child(actor);
    return actor;
}

function watch(actor, source, signal, update) {
    if (!source.connect)
        return;
    const id = source.connect(signal, update);
    actor.connect('destroy', () => source.disconnect(id));
}

function observe(card, daemon, keys, update) {
    watch(card, daemon, 'changed', (_source, key) => {
        if (keys.includes(key))
            update();
    });
    update();
}

function clock(card, _size, {preview}) {
    const dial = new St.DrawingArea({style_class: 'notchfolk-widget-clock-face', x_expand: true, y_expand: true});
    card.add_child(dial);
    const refresh = () => {
        card.accessible_name = `Local time ${GLib.DateTime.new_now_local().format('%H:%M')}`;
        dial.queue_repaint();
    };
    dial.connect('repaint', actor => {
        const cr = actor.get_context();
        const [width, height] = actor.get_surface_size();
        const radius = Math.min(width, height) / 2 - 2;
        if (radius <= 2) {
            cr.$dispose();
            return;
        }
        cr.translate(width / 2, height / 2);
        cr.scale(radius / 62, radius / 62);
        const foreground = actor.get_theme_node().get_foreground_color();
        const color = [foreground.red / 255, foreground.green / 255, foreground.blue / 255];
        const tau = 2 * Math.PI;
        cr.arc(0, 0, 61, 0, tau);
        cr.setSourceRGBA(...color, 0.11);
        cr.fill();
        cr.setLineCap(Cairo.LineCap.ROUND);
        for (let i = 0; i < 60; i++) {
            const major = i % 5 === 0;
            const a = tau * i / 60 - Math.PI / 2;
            const inner = major ? 53 : 56;
            cr.moveTo(inner * Math.cos(a), inner * Math.sin(a));
            cr.lineTo(58 * Math.cos(a), 58 * Math.sin(a));
            cr.setLineWidth(major ? 2 : 1);
            cr.setSourceRGBA(...color, major ? 0.9 : 0.36);
            cr.stroke();
        }
        const numeral = PangoCairo.create_layout(cr);
        numeral.set_font_description(Pango.FontDescription.from_string('Sans Bold 10'));
        cr.setSourceRGBA(...color, 1);
        for (let number = 1; number <= 12; number++) {
            const angle = tau * number / 12 - Math.PI / 2;
            const x = 44 * Math.cos(angle);
            const y = 44 * Math.sin(angle);
            numeral.set_text(String(number), -1);
            const [textWidth, textHeight] = numeral.get_pixel_size();
            cr.moveTo(x - textWidth / 2, y - textHeight / 2);
            PangoCairo.show_layout(cr, numeral);
        }
        const now = new Date();
        const seconds = preview ? 37 : now.getSeconds();
        const minutes = preview ? 8 : now.getMinutes();
        const hour = (preview ? 10 : now.getHours()) + minutes / 60;
        for (const [turns, length, thickness] of [[hour / 12, 29, 5], [minutes / 60, 47, 3]]) {
            const angle = tau * turns - Math.PI / 2;
            cr.moveTo(0, 0);
            cr.lineTo(length * Math.cos(angle), length * Math.sin(angle));
            cr.setLineWidth(thickness);
            cr.stroke();
        }
        const secondAngle = tau * seconds / 60 - Math.PI / 2;
        const dx = Math.cos(secondAngle);
        const dy = Math.sin(secondAngle);
        cr.moveTo(-8 * dx, -8 * dy);
        cr.lineTo(52 * dx, 52 * dy);
        cr.setLineWidth(1.25);
        cr.stroke();
        cr.arc(0, 0, 4, 0, tau);
        cr.fill();
        cr.$dispose();
    });
    if (!preview) {
        let stop;
        dial.connect('notify::mapped', () => {
            stop?.();
            stop = dial.mapped ? watchClock(refresh, {seconds: true}) : null;
            if (dial.mapped)
                refresh();
        });
        dial.connect('destroy', () => stop?.());
    }
    refresh();
}

function battery(card, size, {daemon, surface}) {
    const small = size === 'small';
    const row = new St.BoxLayout({style_class: 'notchfolk-widget-essential-row',
        y_align: Clutter.ActorAlign.CENTER});
    card.add_child(row);
    const symbol = new St.Icon({icon_name: 'computer-symbolic', style_class: 'notchfolk-widget-essential-icon'});
    const ring = new Ring({size: small ? 62 : 60, lineWidth: small ? 6 : 4, color: CHART_COLOURS.lime, child: symbol});
    row.add_child(ring);
    if (small) {
        card.add_child(new St.Widget({y_expand: true}));
        ring.connect('style-changed', () => {
            const color = ring.get_theme_node().get_foreground_color();
            ring.color = [color.red / 255, color.green / 255, color.blue / 255];
        });
    }
    const reading = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-widget-essential-reading'});
    (small ? card : row).add_child(reading);
    const percent = label(reading, '', 'notchfolk-widget-essential-value notchfolk-widget-battery-value');
    const status = label(reading);
    const devices = size === 'medium' ? label(card) : null;
    observe(card, daemon, ['system'], () => {
        const system = daemon.state.system;
        const connected = [...(system?.bluetooth ?? []), ...(system?.devices ?? [])]
            .filter(item => item.connected !== false && Number.isFinite(item.battery));
        const laptop = system?.battery;
        const device = connected[0];
        const primary = Number.isFinite(laptop?.percent) ? laptop : null;
        const value = primary?.percent ?? device?.battery;
        const available = Number.isFinite(value);
        ring.progress = available ? value / 100 : 0;
        percent.text = available ? `${Math.round(value)}%` : '—';
        symbol.icon_name = primary?.charging ? 'battery-good-charging-symbolic' :
            primary ? 'computer-symbolic' : device ? 'bluetooth-active-symbolic' : 'battery-missing-symbolic';
        status.text = primary ? primary.charging ? 'Charging' : primary.plugged ? 'On AC power' : 'Computer' :
            device ? device.name || 'Device' : 'No battery readings';
        if (small) {
            status.visible = !available;
            if (available)
                reading.remove_style_class_name('unavailable');
            else
                reading.add_style_class_name('unavailable');
            surface.accessible_name = available ? `Battery & Devices, ${percent.text}, ${status.text}`
                : 'Battery & Devices, no battery readings';
        }
        if (devices) {
            devices.text = connected.slice(primary ? 0 : 1, primary ? 2 : 3)
                .map(item => `${item.name || 'Device'} ${Math.round(item.battery)}%`).join(' · ');
            devices.visible = Boolean(devices.text);
        }
    });
}

function notes(card, _size, {settings, preview}) {
    const body = label(card, '', 'notchfolk-widget-note-body');
    body.clutter_text.line_wrap = true;
    body.clutter_text.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
    body.clutter_text.ellipsize = Pango.EllipsizeMode.END;
    const update = () => {
        const note = (preview ? NOTE_SAMPLE : settings.get_string(NOTE_KEY)).trim();
        body.text = note || 'Click to write a note';
        body.y_expand = !note;
        body.y_align = note ? Clutter.ActorAlign.START : Clutter.ActorAlign.CENTER;
    };
    if (!preview)
        watch(card, settings, `changed::${NOTE_KEY}`, update);
    update();
}

function reminders(card, size, {daemon}) {
    const count = label(card, '', 'notchfolk-widget-essential-value');
    const list = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-widget-reminders-list'});
    card.add_child(list);
    observe(card, daemon, ['tasks', 'reminders'], () => {
        const {tasks, reminders: items} = daemon.state;
        const scheduled = [...(items ?? [])].sort((a, b) => a.due_ms - b.due_ms);
        const pending = (tasks ?? []).filter(task => !task.done);
        count.text = tasks || items ? String(scheduled.length + pending.length) : '—';
        list.destroy_all_children();
        const entries = [...scheduled, ...pending].slice(0, size === 'small' ? 1 : size === 'medium' ? 2 : 5);
        for (const item of entries) {
            const when = Number.isFinite(item.due_ms)
                ? GLib.DateTime.new_from_unix_local(Math.floor(item.due_ms / 1000))?.format('%a %H:%M') : '';
            const row = new St.BoxLayout({...(size === 'small' ? VERTICAL : {}),
                style_class: 'notchfolk-widget-reminder-row'});
            list.add_child(row);
            label(row, item.title || item.text || 'Untitled');
            if (when)
                label(row, when, 'notchfolk-widget-reminder-time').x_expand = false;
        }
        if (!entries.length)
            label(list, tasks || items ? 'All caught up' : 'Reminders unavailable');
    });
}

function focus(card, _size, {daemon, preview}) {
    const row = new St.BoxLayout({style_class: 'notchfolk-widget-essential-row', y_expand: true});
    card.add_child(row);
    const ring = new Ring({size: 34, lineWidth: 3});
    row.add_child(ring);
    const value = label(row, '', 'notchfolk-widget-essential-value');
    value.y_align = Clutter.ActorAlign.CENTER;
    const phase = label(card);
    let ticker = 0;
    const stop = () => {
        if (ticker)
            GLib.Source.remove(ticker);
        ticker = 0;
    };
    const update = () => {
        stop();
        const state = daemon.state.pomodoro;
        const active = state && state.phase !== 'idle';
        const now = Date.now();
        const time = state?.running ? Math.max(0, state.ends_at_ms - now) : state?.remaining_ms;
        value.text = active && Number.isFinite(time) ? duration(time) : '—';
        phase.text = !state ? 'Timer unavailable' : active ? `${PHASES[state.phase] ?? 'Focus'}${state.running ? '' : ' · Paused'}` :
            'Ready to focus';
        ring.progress = active ? leftOf(state, now) : 0;
        ring.color = timerColor(state?.phase ?? 'idle');
        if (!preview && state?.running && time > 0) {
            ticker = GLib.timeout_add(GLib.PRIORITY_DEFAULT, Math.max(40, time % 1000 + 20), () => {
                ticker = 0;
                update();
                return GLib.SOURCE_REMOVE;
            });
        }
    };
    card.connect('destroy', stop);
    observe(card, daemon, ['pomodoro'], update);
}

function vitals(card, _size, {daemon}) {
    const rows = ['CPU', 'Memory', 'Disk'].map(name => {
        const row = new St.BoxLayout({style_class: 'notchfolk-widget-vitals-row', y_expand: true});
        card.add_child(row);
        label(row, name);
        const value = label(row, '—', 'notchfolk-widget-essential-percent');
        value.x_expand = false;
        return value;
    });
    observe(card, daemon, ['vitals'], () => {
        const reading = daemon.state.vitals;
        const share = (name, used, total) => metricFresh(reading, name) && total > 0 && Number.isFinite(used)
            ? 100 * used / total : null;
        const values = [reading?.cpu_available && metricFresh(reading, 'cpu') ? reading.cpu_percent : null,
            share('memory', reading?.memory_used_bytes, reading?.memory_total_bytes),
            share('disk', reading?.disk_used_bytes, reading?.disk_total_bytes)];
        rows.forEach((row, i) => (row.text = Number.isFinite(values[i]) ? `${Math.round(values[i])}%` : '—'));
    });
}

function dailyGoal(card, _size, {daemon, settings}, key) {
    const water = key === 'water';
    const source = water ? 'waterEntries' : 'calorieEntries';
    const field = water ? 'amount_ml' : 'calories';
    const setting = water ? 'water-goal-ml' : 'calorie-goal';
    const row = new St.BoxLayout({style_class: 'notchfolk-widget-essential-row', y_expand: true});
    card.add_child(row);
    const ring = new Ring({size: 35, lineWidth: 3, color: water ? CHART_COLOURS.aqua : CHART_COLOURS.peach});
    row.add_child(ring);
    const value = label(row, '', 'notchfolk-widget-goal-value');
    value.y_align = Clutter.ActorAlign.CENTER;
    const unit = label(card);
    const format = amount => water ? `${DIGITS.format(amount / 1000)} L` : `${amount.toLocaleString()} kcal`;
    const update = () => {
        const entries = daemon.state[source];
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setDate(end.getDate() + 1);
        const total = (entries ?? []).filter(entry => entry.at_ms >= +start && entry.at_ms < +end)
            .reduce((sum, entry) => sum + entry[field], 0);
        const goal = settings.get_int(setting) || 2000;
        ring.progress = total / goal;
        value.text = entries ? format(total) : '—';
        unit.text = entries ? `Goal ${format(goal)}` : 'Log unavailable';
    };
    if (daemon.connect) {
        watch(card, settings, `changed::${setting}`, update);
        card.connect('destroy', watchClock(update));
    }
    observe(card, daemon, [source], update);
}

function prayer(card, size, {daemon, preview}) {
    const name = label(card, '', 'notchfolk-widget-title');
    const time = label(card, '', 'notchfolk-widget-essential-value');
    const city = label(card);
    const update = () => {
        const schedule = daemon.state.prayer;
        const now = GLib.DateTime.new_now_local().format('%H:%M');
        const next = schedule?.status === 'ready'
            ? (schedule.prayers ?? []).find(item => item.time > now) : null;
        name.text = next?.name || (schedule?.status === 'ready' ? 'Today complete' : 'Set a location');
        time.visible = Boolean(next);
        time.text = next?.time ?? '';
        city.text = size === 'medium' ? [schedule?.city, next ? 'Up next' : null].filter(Boolean).join(' · ') :
            schedule?.city ?? '';
    };
    if (!preview)
        card.connect('destroy', watchClock(update));
    observe(card, daemon, ['prayer'], update);
}

export const ESSENTIALS = {
    clock: {page: null, name: 'Clock', icon: 'preferences-system-time-symbolic', sizes: ['small'], render: clock},
    battery: {page: 'vitals', name: 'Battery & Devices', icon: 'battery-good-symbolic', sizes: ['small', 'medium'], render: battery},
    notes: {page: 'notes', name: 'Notes', icon: 'accessories-text-editor-symbolic', sizes: ['small', 'medium', 'large'], render: notes},
    reminders: {page: 'reminders', name: 'Reminders', icon: 'view-list-symbolic', sizes: ['small', 'medium', 'large'], render: reminders},
    focus: {page: 'focus', name: 'Focus Timer', icon: 'alarm-symbolic', sizes: ['small', 'medium'], render: focus},
    vitals: {page: 'vitals', name: 'System Vitals', icon: 'utilities-system-monitor-symbolic', sizes: ['small', 'medium'], render: vitals},
    water: {page: 'water', name: 'Water', icon: 'weather-showers-symbolic', sizes: ['small'], render: (card, size, source) => dailyGoal(card, size, source, 'water')},
    calories: {page: 'calories', name: 'Calories', icon: 'emblem-favorite-symbolic', sizes: ['small'], render: (card, size, source) => dailyGoal(card, size, source, 'calories')},
    prayer: {page: 'prayer', name: 'Prayer Times', icon: 'weather-clear-night-symbolic', sizes: ['small', 'medium'], render: prayer},
};
