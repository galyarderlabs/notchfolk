// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// A local water log with a daily goal and an hourly view of today's drinks.

import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {VERTICAL, iconSize, px} from '../compat.js';
import {islandSound} from '../sounds.js';
import {icon, label, soundOnClick} from '../widgets.js';
import {Page} from './page.js';

const DEFAULT_GOAL_ML = 2000;
const DEFAULT_SERVING_ML = 250;
const CHART_HOURS = 12;

function litres(ml) {
    return `${(ml / 1000).toFixed(1)} L`;
}

export const WaterPage = GObject.registerClass(
class WaterPage extends Page {
    _init(daemon, settings, {height}) {
        super._init(daemon, {
            style_class: 'notchfolk-page notchfolk-water',
            layout_manager: new Clutter.BinLayout(),
            height,
        });
        this.name = 'water';
        this._settings = settings;
        this._entries = [];

        const layout = new St.BoxLayout({style_class: 'notchfolk-water-layout', x_expand: true, y_expand: true});
        const summary = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-water-summary', y_align: Clutter.ActorAlign.CENTER});

        const heading = new St.BoxLayout({style_class: 'notchfolk-water-heading'});
        heading.add_child(new St.Icon({gicon: icon('notchfolk-water-blue'), icon_size: iconSize(16)}));
        heading.add_child(label('Water Reminder', 'notchfolk-water-title'));
        summary.add_child(heading);

        const metrics = new St.BoxLayout({style_class: 'notchfolk-water-metrics'});
        const totals = new St.BoxLayout({...VERTICAL, x_expand: true, y_align: Clutter.ActorAlign.CENTER});
        const amount = new St.BoxLayout({style_class: 'notchfolk-water-amount'});
        this._total = label('', 'notchfolk-water-total');
        this._goal = label('', 'notchfolk-water-goal');
        amount.add_child(this._total);
        amount.add_child(this._goal);
        totals.add_child(amount);
        this._status = label('', 'notchfolk-water-status');
        totals.add_child(this._status);
        metrics.add_child(totals);

        const gauge = new St.Widget({
            style_class: 'notchfolk-water-gauge',
            layout_manager: new Clutter.BinLayout(),
        });
        this._gauge = new St.DrawingArea({x_expand: true, y_expand: true});
        this._gauge.connect('repaint', area => this._paintGauge(area));
        gauge.add_child(this._gauge);
        const gaugeText = new St.BoxLayout({
            ...VERTICAL,
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._percent = label('', 'notchfolk-water-percent');
        gaugeText.add_child(this._percent);
        gaugeText.add_child(new St.Icon({gicon: icon('notchfolk-water-blue'), icon_size: iconSize(10)}));
        gauge.add_child(gaugeText);
        metrics.add_child(gauge);
        summary.add_child(metrics);

        const actions = new St.BoxLayout({style_class: 'notchfolk-water-actions'});
        const drinkContents = new St.BoxLayout({style_class: 'notchfolk-water-button-contents'});
        drinkContents.add_child(new St.Icon({gicon: icon('notchfolk-water-fill'), icon_size: iconSize(13)}));
        this._drinkLabel = label('', 'notchfolk-water-button-label');
        drinkContents.add_child(this._drinkLabel);
        this._drinkButton = new St.Button({
            style_class: 'notchfolk-water-button notchfolk-water-drink',
            child: drinkContents,
            can_focus: true,
            accessible_name: 'Log a drink of water',
        });
        soundOnClick(this._drinkButton, () => this._drink(), null);
        actions.add_child(this._drinkButton);

        const settingsContents = new St.BoxLayout({style_class: 'notchfolk-water-button-contents'});
        settingsContents.add_child(new St.Icon({gicon: icon('notchfolk-settings'), icon_size: iconSize(13)}));
        const settingsButton = new St.Button({
            style_class: 'notchfolk-water-button notchfolk-water-settings',
            child: settingsContents,
            can_focus: true,
            accessible_name: 'Water tracker settings',
        });
        soundOnClick(settingsButton, () => this.emit('settings-requested'));
        actions.add_child(settingsButton);
        summary.add_child(actions);
        layout.add_child(summary);

        const timeline = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-water-timeline', x_expand: true, y_align: Clutter.ActorAlign.CENTER});
        timeline.add_child(label("Today's Timeline", 'notchfolk-water-section-title'));
        timeline.add_child(label('Hourly Intake', 'notchfolk-water-caption'));
        this._chart = new St.DrawingArea({style_class: 'notchfolk-water-chart', x_expand: true, y_expand: true});
        this._chart.connect('repaint', area => this._paintChart(area));
        timeline.add_child(this._chart);
        this._lastDrink = label('No drinks logged today', 'notchfolk-water-caption');
        timeline.add_child(this._lastDrink);
        layout.add_child(timeline);

        const quick = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-water-quick', y_align: Clutter.ActorAlign.CENTER});
        quick.add_child(label('Quick Add', 'notchfolk-water-section-title'));
        for (const servings of [[200, 250], [330, 500]]) {
            const row = new St.BoxLayout({style_class: 'notchfolk-water-quick-row'});
            for (const amount of servings) {
                const contents = new St.BoxLayout({style_class: 'notchfolk-water-button-contents'});
                contents.add_child(new St.Icon({gicon: icon('notchfolk-water-fill'), icon_size: iconSize(12)}));
                contents.add_child(label(`+${amount} ml`, 'notchfolk-water-button-label'));
                const button = new St.Button({
                    style_class: 'notchfolk-water-button notchfolk-water-quick-button',
                    child: contents,
                    x_expand: true,
                    can_focus: true,
                    accessible_name: `Log ${amount} ml of water`,
                });
                soundOnClick(button, () => this._drink(amount), null);
                row.add_child(button);
            }
            quick.add_child(row);
        }
        this._quickGoal = label('', 'notchfolk-water-caption');
        quick.add_child(this._quickGoal);
        layout.add_child(quick);
        this.add_child(layout);

        this.watch(['waterEntries'], () => this._update());
        this._settingsChanged = [
            settings.connect('changed::water-goal-ml', () => this._update()),
            settings.connect('changed::water-serving-ml', () => this._syncDrinkLabel()),
        ];
        this.connect('destroy', () => this._settingsChanged.forEach(id => settings.disconnect(id)));
        this._update();
    }

    get preferredWidth() {
        return px(700);
    }

    onActivate() {
        this._update();
    }

    _todayEntries() {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setDate(end.getDate() + 1);
        return (this.daemon.state.waterEntries ?? []).filter(entry =>
            entry.at_ms >= start.getTime() && entry.at_ms < end.getTime());
    }

    _update() {
        this._entries = this._todayEntries();
        const total = this._entries.reduce((sum, entry) => sum + entry.amount_ml, 0);
        const goal = this._settings.get_int('water-goal-ml') || DEFAULT_GOAL_ML;
        const percent = Math.round(total / goal * 100);
        this._total.text = (total / 1000).toFixed(1);
        this._goal.text = `/ ${litres(goal)}`;
        this._status.text = total >= goal
            ? `${percent}% · Goal reached`
            : `${percent}% · ${litres(goal - total)} left`;
        this._quickGoal.text = `Goal: ${goal.toLocaleString()} ml`;
        const last = this._entries.reduce((latest, entry) => !latest || entry.at_ms > latest.at_ms ? entry : latest, null);
        const time = last && new Date(last.at_ms).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
        });
        this._lastDrink.text = last
            ? `Last drink: ${time} (${last.amount_ml} ml)`
            : 'No drinks logged today';
        this._syncDrinkLabel();
        this._percent.text = `${percent}%`;
        this._fraction = Math.min(1, total / goal);
        this._gauge.queue_repaint();
        this._chart.queue_repaint();
    }

    _syncDrinkLabel() {
        const amount = this._settings.get_int('water-serving-ml') || DEFAULT_SERVING_ML;
        this._drinkLabel.text = `Drink · ${amount} ml`;
    }

    _paintGauge(area) {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        const radius = Math.min(width, height) / 2 - 3;
        const x = width / 2;
        const y = height / 2;
        if (radius > 0) {
            cr.arc(x, y, radius, 0, 2 * Math.PI);
            cr.setLineWidth(5);
            cr.setSourceRGBA(0.75, 0.9, 1, 0.19);
            cr.strokePreserve();
            cr.clip();

            const fraction = this._fraction ?? 0;
            if (fraction > 0) {
                const level = y + radius * (1 - 2 * fraction);
                const wave = 3 * Math.sin(Math.PI * fraction);
                const fill = new Cairo.LinearGradient(0, level - 1, 0, y + radius + 1);
                fill.addColorStopRGBA(0, 0.10, 0.56, 0.94, 0.75);
                fill.addColorStopRGBA(1, 0.40, 0.82, 1, 0.98);
                cr.setSource(fill);
                cr.moveTo(x - radius, level);
                cr.curveTo(x - radius / 3, level - wave * 2,
                    x + radius / 3, level + wave * 2, x + radius, level - wave);
                cr.lineTo(x + radius, y + radius);
                cr.lineTo(x - radius, y + radius);
                cr.closePath();
                cr.fill();
            }
        }
        cr.$dispose();
    }

    async _drink(amount = null) {
        amount ??= this._settings.get_int('water-serving-ml') || DEFAULT_SERVING_ML;
        if (await this.daemon.call('water', 'Drink', amount) !== null)
            islandSound('drink');
    }

    _paintChart(area) {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        if (width <= 0 || height <= 0) {
            cr.$dispose();
            return;
        }

        const now = new Date();
        const startHour = Math.max(0, Math.min(24 - CHART_HOURS, now.getHours() - 6));
        const hourly = Array(CHART_HOURS).fill(0);
        for (const entry of this._entries) {
            const hour = new Date(entry.at_ms).getHours();
            const index = hour - startHour;
            if (index >= 0 && index < CHART_HOURS)
                hourly[index] += entry.amount_ml;
        }
        const peak = Math.max(0, ...hourly);
        const scale = Math.max(250, Math.ceil(peak / 250) * 250);
        const left = 4;
        const right = 45;
        const top = 8;
        const bottom = 22;
        const plotWidth = Math.max(1, width - left - right);
        const plotHeight = Math.max(1, height - top - bottom);

        cr.setLineWidth(1);
        cr.setSourceRGBA(1, 1, 1, 0.1);
        for (const fraction of [0, 1]) {
            const y = top + plotHeight * (1 - fraction);
            cr.moveTo(left, y);
            cr.lineTo(left + plotWidth, y);
            cr.stroke();
        }

        cr.selectFontFace('Inter', 0, 0);
        cr.setFontSize(9);
        cr.setSourceRGBA(1, 1, 1, 0.42);
        cr.moveTo(left + plotWidth + 5, top + 3);
        cr.showText(`${scale} ml`);
        cr.moveTo(left + plotWidth + 5, top + plotHeight + 3);
        cr.showText('0 ml');

        const slot = plotWidth / CHART_HOURS;
        const barWidth = Math.min(10, slot * 0.58);
        for (let index = 0; index < CHART_HOURS; index++) {
            const barHeight = Math.min(plotHeight, hourly[index] / scale * plotHeight);
            if (barHeight > 0) {
                const x = left + slot * index + (slot - barWidth) / 2;
                const y = top + plotHeight - barHeight;
                const radius = Math.min(barWidth / 2, barHeight / 2, 5);
                const fill = new Cairo.LinearGradient(0, y, 0, y + barHeight);
                fill.addColorStopRGB(0, 0.43, 0.80, 1);
                fill.addColorStopRGB(1, 0.12, 0.58, 0.94);
                cr.setSource(fill);
                cr.newSubPath();
                cr.arc(x + barWidth - radius, y + radius, radius, -Math.PI / 2, 0);
                cr.arc(x + barWidth - radius, y + barHeight - radius, radius, 0, Math.PI / 2);
                cr.arc(x + radius, y + barHeight - radius, radius, Math.PI / 2, Math.PI);
                cr.arc(x + radius, y + radius, radius, Math.PI, Math.PI * 1.5);
                cr.closePath();
                cr.fill();
            } else {
                const x = left + slot * index + (slot - barWidth) / 2;
                cr.setSourceRGBA(0.75, 0.9, 1, 0.19);
                cr.rectangle(x, top + plotHeight - 3, barWidth, 3);
                cr.fill();
            }
            const hour = (startHour + index) % 24;
            if (hour % 3 === 0) {
                cr.setSourceRGBA(1, 1, 1, 0.42);
                cr.moveTo(left + slot * index, height - 5);
                cr.showText(String(hour).padStart(2, '0'));
            }
        }
        cr.$dispose();
    }
});
