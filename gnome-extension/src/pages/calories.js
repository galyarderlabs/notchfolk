// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {VERTICAL, iconSize, px} from '../compat.js';
import {timeOfDay} from '../format.js';
import {islandSound} from '../sounds.js';
import {Ring, icon, iconButton, label, pressable} from '../widgets.js';
import {Page} from './page.js';

const RING_SIZE = 96;
const DEFAULT_GOAL = 2000;
const HISTORY_DAYS = 7;
const SHORTCUT_COUNT = 4;
const WEEKDAY = new Intl.DateTimeFormat(undefined, {weekday: 'narrow'});
const HISTORY_DATE = new Intl.DateTimeFormat(undefined, {weekday: 'long', month: 'short', day: 'numeric'});
const CHART_GOAL = new Intl.NumberFormat(undefined, {notation: 'compact', maximumFractionDigits: 1});

export const CaloriesPage = GObject.registerClass(
class CaloriesPage extends Page {
    _init(daemon, settings, {height}) {
        super._init(daemon, {
            style_class: 'notchfolk-page notchfolk-calories',
            layout_manager: new Clutter.BinLayout(),
            height,
        });
        this.name = 'calories';
        this._settings = settings;

        const mainRow = new St.BoxLayout({x_expand: true, y_expand: true, style_class: 'notchfolk-calorie-layout'});

        const leftCol = new St.BoxLayout({
            ...VERTICAL,
            style_class: 'notchfolk-calorie-left',
            y_align: Clutter.ActorAlign.CENTER,
        });

        const insideRing = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-calorie-ring-center'});
        const flameIcon = new St.Icon({
            gicon: icon('notchfolk-flame'),
            icon_size: iconSize(14),
            style_class: 'notchfolk-calorie-flame-icon',
            x_align: Clutter.ActorAlign.CENTER,
        });
        this._ringKcal = label('0', 'notchfolk-calorie-ring-val', {x_align: Clutter.ActorAlign.CENTER});
        const ringUnit = label('kcal', 'notchfolk-calorie-ring-unit', {x_align: Clutter.ActorAlign.CENTER});
        insideRing.add_child(flameIcon);
        insideRing.add_child(this._ringKcal);
        insideRing.add_child(ringUnit);

        this._ring = new Ring({
            size: RING_SIZE,
            lineWidth: 5,
            color: [1.0, 0.27, 0.23],
            trackOpacity: 0.2,
            child: insideRing,
        });
        this._ring.x_align = Clutter.ActorAlign.CENTER;
        leftCol.add_child(this._ring);

        this._percentLabel = label('0% of goal', 'notchfolk-calorie-goal-sub', {
            x_align: Clutter.ActorAlign.CENTER,
        });
        leftCol.add_child(this._percentLabel);
        this._remainingLabel = label(`${DEFAULT_GOAL} kcal left`, 'notchfolk-calorie-remaining', {
            x_align: Clutter.ActorAlign.CENTER,
        });
        leftCol.add_child(this._remainingLabel);
        mainRow.add_child(leftCol);

        mainRow.add_child(new St.Widget({style_class: 'notchfolk-calorie-divider'}));

        const intake = new St.BoxLayout({...VERTICAL, x_expand: true, style_class: 'notchfolk-calorie-intake'});

        // Header
        const header = new St.BoxLayout({style_class: 'notchfolk-calorie-header'});
        header.add_child(label('Today’s Intake', 'notchfolk-calorie-title', {x_expand: true}));
        this._mealsBadge = label('0 meals', 'notchfolk-calorie-badge');
        header.add_child(this._mealsBadge);
        intake.add_child(header);

        // Meal list
        this._list = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-calorie-list', x_expand: true});
        this._emptyLabel = label('No meals recorded today yet', 'notchfolk-calorie-empty', {
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
            y_expand: true,
        });
        const listStack = new St.Widget({layout_manager: new Clutter.BinLayout(), x_expand: true, y_expand: true});

        const scroll = new St.ScrollView({
            style_class: 'notchfolk-calorie-scroll',
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.EXTERNAL,
            x_expand: true,
            y_expand: true,
        });
        scroll.set_child(this._list);
        listStack.add_child(scroll);
        listStack.add_child(this._emptyLabel);
        intake.add_child(listStack);

        this._error = label('', 'notchfolk-calorie-error');
        this._error.visible = false;
        intake.add_child(this._error);

        // Form at bottom
        const form = new St.BoxLayout({style_class: 'notchfolk-calorie-form'});
        this._food = new St.Entry({
            style_class: 'notchfolk-calorie-field notchfolk-calorie-field-food',
            hint_text: 'Food item...',
            can_focus: true,
            x_expand: true,
            accessible_name: 'Food item',
        });
        form.add_child(this._food);
        form.add_child(new St.Widget({style_class: 'notchfolk-calorie-field-sep'}));

        this._kcal = new St.Entry({
            style_class: 'notchfolk-calorie-field notchfolk-calorie-field-kcal',
            hint_text: 'kcal',
            can_focus: true,
            accessible_name: 'Calories (kcal)',
        });
        this._kcal.clutter_text.set_input_purpose(Clutter.InputContentPurpose.DIGITS);
        form.add_child(this._kcal);

        const addBtn = iconButton('notchfolk-plus-symbolic', 'notchfolk-calorie-add-btn', () => this._add(), {
            size: 11,
            accessibleName: 'Add meal',
            sound: null,
        });
        form.add_child(addBtn);
        intake.add_child(form);

        mainRow.add_child(intake);
        mainRow.add_child(new St.Widget({style_class: 'notchfolk-calorie-divider'}));

        const insights = new St.BoxLayout({...VERTICAL, x_expand: true, style_class: 'notchfolk-calorie-insights'});
        insights.add_child(label('Frequent Logs', 'notchfolk-calorie-subtitle'));
        this._shortcuts = new St.BoxLayout({style_class: 'notchfolk-calorie-shortcuts'});
        this._shortcuts.layout_manager.homogeneous = true;
        insights.add_child(this._shortcuts);
        insights.add_child(label('7-Day History', 'notchfolk-calorie-subtitle notchfolk-calorie-history-title'));
        this._chart = new St.DrawingArea({x_expand: true, y_expand: true});
        this._chart.connect('repaint', area => this._paintHistory(area));
        insights.add_child(this._chart);
        mainRow.add_child(insights);
        this.add_child(mainRow);

        this._food.clutter_text.connect('activate', () => this._add());
        this._kcal.clutter_text.connect('activate', () => this._add());
        this.watch(['calorieEntries'], () => this._update());
        this._goalChanged = settings.connect('changed::calorie-goal', () => this._update());
        this.connect('destroy', () => settings.disconnect(this._goalChanged));
        this._update();
    }

    get preferredWidth() {
        return px(760);
    }

    onPageHeight(height) {
        this._ring.resize(height >= 210 ? 122 : RING_SIZE);
    }

    onActivate() {
        const refresh = () => {
            const now = Date.now();
            if (now >= this._history.end || now < this._history.days.at(-1).date.getTime())
                this._update();
            this.later('midnight', this._history.end - now, refresh);
        };
        refresh();
    }

    _update() {
        const savedEntries = this.daemon.state.calorieEntries ?? [];
        const goal = this._settings.get_int('calorie-goal') || DEFAULT_GOAL;
        this._updateHistory(savedEntries, goal);
        this._updateShortcuts(savedEntries);
        this._list.destroy_all_children();
        const {days, end} = this._history;
        const {date, total} = days.at(-1);
        const entries = savedEntries.filter(({at_ms}) => at_ms >= date.getTime() && at_ms < end);
        this._ringKcal.text = total.toLocaleString();
        this._ring.progress = Math.min(1.0, total / goal);
        const percent = Math.round((total / goal) * 100);
        this._percentLabel.text = `${percent}% of ${goal.toLocaleString()} kcal`;
        this._remainingLabel.text = total < goal
            ? `${(goal - total).toLocaleString()} kcal left`
            : total === goal ? 'Goal reached' : `${(total - goal).toLocaleString()} kcal over`;

        this._mealsBadge.text = `${entries.length} ${entries.length === 1 ? 'meal' : 'meals'}`;
        this._emptyLabel.visible = entries.length === 0;

        for (const entry of [...entries].reverse()) {
            const row = new St.BoxLayout({style_class: 'notchfolk-calorie-row', x_expand: true});
            const item = label(entry.food, 'notchfolk-calorie-food');
            item.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            row.add_child(item);
            const time = GLib.DateTime.new_from_unix_local(Math.floor(entry.at_ms / 1000));
            row.add_child(label(timeOfDay(time), 'notchfolk-calorie-time', {
                x_expand: true, x_align: Clutter.ActorAlign.START,
            }));

            row.add_child(label(`+${entry.calories.toLocaleString()} kcal`, 'notchfolk-calorie-kcal'));
            row.add_child(iconButton('notchfolk-close-symbolic', 'notchfolk-calorie-remove', () =>
                this.daemon.call('calories', 'Remove', entry.id), {
                size: 10, accessibleName: `Remove ${entry.food}`,
            }));
            this._list.add_child(row);
        }
    }

    _updateShortcuts(entries) {
        const servings = new Map();
        for (const {food, calories} of entries) {
            const key = JSON.stringify([food.toLocaleLowerCase(), calories]);
            const count = (servings.get(key)?.count ?? 0) + 1;
            servings.delete(key);
            servings.set(key, {food, calories, count});
        }
        const frequent = [...servings.values()].reverse()
            .filter(({count}) => count > 1)
            .sort((a, b) => b.count - a.count)
            .slice(0, SHORTCUT_COUNT);

        this._shortcuts.destroy_all_children();
        if (frequent.length === 0) {
            this._shortcuts.add_child(label('Repeat a meal to add a shortcut', 'notchfolk-calorie-empty', {
                x_expand: true,
            }));
            return;
        }

        for (const {food, calories} of frequent) {
            const child = label(`${food} · ${calories.toLocaleString()}`, 'notchfolk-calorie-shortcut-label');
            child.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            const button = new St.Button({
                child,
                style_class: 'notchfolk-calorie-shortcut',
                accessible_name: `Log ${food}, ${calories.toLocaleString()} kcal`,
                can_focus: true,
                x_expand: true,
            });
            button.connect('clicked', () => this._log(food, calories));
            this._shortcuts.add_child(pressable(button));
        }
    }

    _updateHistory(entries, goal) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const days = Array.from({length: HISTORY_DAYS}, (_, index) => {
            const date = new Date(today);
            date.setDate(today.getDate() - (HISTORY_DAYS - 1 - index));
            date.setHours(0, 0, 0, 0);
            return {date, total: 0};
        });
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);
        const end = tomorrow.getTime();
        for (const {at_ms, calories} of entries) {
            if (at_ms < days[0].date.getTime() || at_ms >= end)
                continue;
            const day = days.findLast(({date}) => at_ms >= date.getTime());
            day.total += calories;
        }

        this._history = {days, goal, end};
        this._chart.accessible_name = `Daily goal: ${goal.toLocaleString()} kcal. ` + days
            .map(({date, total}) => `${HISTORY_DATE.format(date)}: ${total.toLocaleString()} kcal`).join(', ');
        this._chart.queue_repaint();
    }

    _paintHistory(area) {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        const {days, goal} = this._history;
        const left = px(31);
        const top = px(8);
        const bottom = height - px(17);
        const slot = (width - left) / days.length;
        if (slot <= 0 || bottom <= top) {
            cr.$dispose();
            return;
        }
        const max = Math.max(goal * 1.12, ...days.map(({total}) => total));
        const goalY = bottom - (bottom - top) * goal / max;
        cr.selectFontFace('sans-serif', 0, 0);
        cr.setFontSize(px(10));
        cr.setSourceRGBA(1, 1, 1, 0.65);
        cr.moveTo(0, goalY + px(3));
        cr.showText(CHART_GOAL.format(goal));

        cr.setLineWidth(px(1));
        cr.setSourceRGBA(1, 1, 1, 0.25);
        cr.setDash([px(3), px(3)], 0);
        cr.moveTo(left, goalY);
        cr.lineTo(width, goalY);
        cr.stroke();
        cr.setDash([], 0);

        days.forEach(({date, total}, index) => {
            const x = left + slot * (index + 0.5);
            const barWidth = Math.min(px(18), slot * 0.55);
            const barHeight = Math.max(px(2), (bottom - top) * total / max);
            const radius = Math.min(px(3), barWidth / 2, barHeight / 2);
            const start = x - barWidth / 2;
            const end = x + barWidth / 2;
            const y = bottom - barHeight;
            const today = index === days.length - 1;
            cr.newSubPath();
            cr.arc(end - radius, y + radius, radius, -Math.PI / 2, 0);
            cr.arc(end - radius, bottom - radius, radius, 0, Math.PI / 2);
            cr.arc(start + radius, bottom - radius, radius, Math.PI / 2, Math.PI);
            cr.arc(start + radius, y + radius, radius, Math.PI, Math.PI * 1.5);
            cr.closePath();
            cr.setSourceRGBA(1, 1, 1, today ? 0.25 : 0.13);
            cr.fillPreserve();
            cr.setSourceRGBA(1, 1, 1, today ? 0.50 : 0.24);
            cr.stroke();

            const day = WEEKDAY.format(date);
            cr.selectFontFace('sans-serif', 0, today ? Cairo.FontWeight.BOLD : Cairo.FontWeight.NORMAL);
            cr.setSourceRGBA(1, 1, 1, today ? 0.9 : 0.62);
            cr.moveTo(x - cr.textExtents(day).xAdvance / 2, height - px(3));
            cr.showText(day);
        });
        cr.$dispose();
    }

    async _add() {
        const food = this._food.text.trim();
        const input = this._kcal.text.trim();
        const calories = Number(input);
        if (!food || !/^\d+$/.test(input) || !Number.isSafeInteger(calories) || calories > 100_000) {
            this._error.text = 'Enter a food and a valid calorie amount';
            this._error.visible = true;
            return;
        }
        if (this._adding)
            return;
        this._adding = true;
        const success = await this._log(food, calories);
        this._adding = false;
        if (success && !this._destroyed) {
            if (this._food.text.trim() === food && this._kcal.text.trim() === input) {
                this._food.text = '';
                this._kcal.text = '';
            }
        }
    }

    async _log(food, calories) {
        let success = false;
        try {
            success = await this.daemon.call('calories', 'Add', food, calories) !== null;
        } catch (error) {
            console.warn(`Notchfolk: Add meal failed: ${error.message}`);
        }
        if (this._destroyed)
            return false;
        this._error.visible = !success;
        if (success) {
            islandSound('bite');
        } else {
            this._error.text = 'Could not add meal. Please try again.';
        }
        return success;
    }
});
