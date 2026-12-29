// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {VERTICAL, iconSize, px} from '../compat.js';
import * as Format from '../format.js';
import {Ring, icon, label, soundOnClick} from '../widgets.js';
import {Page} from './page.js';

const LOCAL_NAMES = {Fajr: 'Subuh', Dhuhr: 'Dzuhur', Asr: 'Ashar', Isha: 'Isya'};

const ARC_COLORS = [
    [0.31, 0.67, 1],
    [0.85, 0.88, 0.65],
    [1, 0.81, 0.48],
    [1, 0.61, 0.27],
    [0.68, 0.49, 1],
];

function prayerName(name) {
    return LOCAL_NAMES[name] ?? name;
}

export const PrayerPage = GObject.registerClass(
class PrayerPage extends Page {
    _init(daemon, settings, {height, mosqueUri}) {
        super._init(daemon, {
            style_class: 'notchfolk-page notchfolk-prayer',
            layout_manager: new Clutter.BinLayout(),
            height,
        });
        this.name = 'prayer';
        this._settings = settings;
        this._mosqueStyle = `background-image: url("${mosqueUri}");`;
        const handler = settings.connect('changed::prayer-reminders', () => this._syncReminder());
        this.connect('destroy', () => settings.disconnect(handler));
        this._column = new St.BoxLayout({...VERTICAL, x_expand: true, y_expand: true, style_class: 'notchfolk-prayer-column'});
        this.add_child(this._column);
        this.watch(['prayer'], () => this._update());
        this._update();
    }

    _prayerStatus(prayers) {
        if (!prayers || !prayers.length)
            return null;
        const now = new Date();
        const currentMins = now.getHours() * 60 + now.getMinutes();

        let nextIndex = -1;
        for (let i = 0; i < prayers.length; i++) {
            const [h, m] = prayers[i].time.split(':').map(Number);
            if (h * 60 + m > currentMins) {
                nextIndex = i;
                break;
            }
        }

        const isTomorrow = (nextIndex === -1);
        if (isTomorrow)
            nextIndex = 0;

        const nextPrayer = prayers[nextIndex];
        const [h, m] = nextPrayer.time.split(':').map(Number);
        const targetDate = new Date();
        if (isTomorrow)
            targetDate.setDate(targetDate.getDate() + 1);
        targetDate.setHours(h, m, 0, 0);

        const diffMs = targetDate.getTime() - now.getTime();
        const totalMins = Math.max(0, Math.floor(diffMs / 60000));
        const hours = Math.floor(totalMins / 60);
        const mins = totalMins % 60;
        const countdown = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

        const previousIndex = (nextIndex + prayers.length - 1) % prayers.length;
        const [previousHour, previousMinute] = prayers[previousIndex].time.split(':').map(Number);
        const previousDate = new Date(targetDate);
        previousDate.setHours(previousHour, previousMinute, 0, 0);
        if (previousIndex >= nextIndex)
            previousDate.setDate(previousDate.getDate() - 1);
        const interval = targetDate.getTime() - previousDate.getTime();
        const progress = Math.max(0, Math.min(1, (now.getTime() - previousDate.getTime()) / interval));

        return {nextIndex, nextName: nextPrayer.name, countdown, isTomorrow, progress};
    }

    _heading(city = '') {
        const heading = new St.BoxLayout({style_class: 'notchfolk-prayer-heading'});
        heading.add_child(new St.Icon({icon_name: 'weather-clear-night-symbolic', icon_size: iconSize(15), style_class: 'notchfolk-prayer-heading-icon'}));
        heading.add_child(label('Prayer', 'notchfolk-prayer-title', {x_expand: true}));
        heading.add_child(label([city, Format.longDate()].filter(Boolean).join(' · '), 'notchfolk-prayer-date'));
        return heading;
    }

    _syncProgress(progress) {
        this._ring.progress = progress;
        this._arcData.progress = progress;
        this._arc.queue_repaint();
    }

    _syncReminder() {
        if (!this._reminder)
            return;
        const enabled = this._settings.get_boolean('prayer-reminders');
        const status = enabled ? 'Notification on' : 'Notification off';
        this._reminderText.text = `Adzan ${this._reminderPrayer} · ${status}`;
        this._reminder.accessible_name = `${this._reminderText.text}. Turn ${enabled ? 'off' : 'on'} prayer reminders`;
        this._reminderIcon.gicon = icon(enabled ? 'notchfolk-bell' : 'notchfolk-bell-off');
    }

    _update() {
        this.cancel('prayer-countdown');
        this._column.destroy_all_children();
        this._nextCountdown = null;
        this._reminder = null;
        const schedule = this.daemon.state.prayer;
        const prayers = schedule?.prayers ?? [];
        const info = schedule?.status === 'ready' ? this._prayerStatus(prayers) : null;
        this._column.add_child(this._heading(schedule?.city));
        if (!info) {
            const messages = {
                error: 'Could not load prayer times. Check your connection.',
                needs_location: 'Set a city in Settings → Island → Daily Life',
                ready: 'No prayer times available.',
            };
            this._column.add_child(label(messages[schedule?.status] ?? 'Loading prayer times…', 'notchfolk-prayer-empty', {
                x_align: Clutter.ActorAlign.CENTER,
                y_expand: true,
            }));
            return;
        }

        const row = new St.BoxLayout({style_class: 'notchfolk-prayer-row', x_expand: true, y_expand: true});

        const card = new St.Widget({
            style_class: 'notchfolk-prayer-hero',
            layout_manager: new Clutter.BinLayout(),
            y_align: Clutter.ActorAlign.CENTER,
        });
        const backdrop = new St.BoxLayout({x_expand: true, y_align: Clutter.ActorAlign.START});
        backdrop.add_child(new St.Widget({x_expand: true}));
        backdrop.add_child(new St.Widget({style_class: 'notchfolk-prayer-mosque', style: this._mosqueStyle}));
        card.add_child(backdrop);
        const hero = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-prayer-hero-content',
            x_expand: true, y_expand: true});
        card.add_child(hero);
        const heroTop = new St.BoxLayout({
            style_class: 'notchfolk-prayer-hero-top',
            x_align: Clutter.ActorAlign.START,
        });
        heroTop.add_child(label('UP NEXT', 'notchfolk-prayer-eyebrow'));
        heroTop.add_child(new St.Icon({icon_name: 'weather-clear-night-symbolic', icon_size: iconSize(11),
            style_class: 'notchfolk-prayer-heading-icon'}));
        hero.add_child(heroTop);
        hero.add_child(label(prayerName(info.nextName), 'notchfolk-prayer-next-name'));
        const details = new St.BoxLayout({style_class: 'notchfolk-prayer-next-details'});
        details.add_child(label(prayers[info.nextIndex].time, 'notchfolk-prayer-next-time', {x_expand: true}));
        this._nextCountdown = label(this._countdownText(info, '\n'), 'notchfolk-prayer-next-countdown');
        details.add_child(this._nextCountdown);
        this._ring = new Ring({size: 20, lineWidth: 2.5, color: [1, 0.78, 0.38], trackOpacity: 0.18});
        details.add_child(this._ring);
        hero.add_child(details);

        this._reminderPrayer = prayerName(info.nextName);
        this._reminder = new St.Button({style_class: 'notchfolk-prayer-reminder', can_focus: true});
        const reminderContent = new St.BoxLayout({style_class: 'notchfolk-prayer-reminder-content'});
        this._reminderText = label('', 'notchfolk-prayer-reminder-text', {x_expand: true});
        this._reminderIcon = new St.Icon({icon_size: iconSize(12)});
        reminderContent.add_child(this._reminderText);
        reminderContent.add_child(this._reminderIcon);
        this._reminder.set_child(reminderContent);
        soundOnClick(this._reminder, () => this._settings.set_boolean(
            'prayer-reminders', !this._settings.get_boolean('prayer-reminders')));
        this._syncReminder();
        hero.add_child(this._reminder);
        row.add_child(card);

        this._arcData = {count: prayers.length, nextIndex: info.nextIndex};
        this._arc = new St.DrawingArea({style_class: 'notchfolk-prayer-arc', x_expand: true});
        this._arc.connect('repaint', area => this._paintArc(area));
        const timeline = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-prayer-timeline',
            x_expand: true, y_align: Clutter.ActorAlign.CENTER});
        timeline.add_child(this._arc);
        const labels = new St.BoxLayout({style_class: 'notchfolk-prayer-labels', x_expand: true});
        labels.layout_manager.homogeneous = true;
        prayers.forEach((prayer, i) => {
            const mark = new St.BoxLayout({...VERTICAL, x_expand: true,
                style_class: i === info.nextIndex ? 'notchfolk-prayer-mark next' : 'notchfolk-prayer-mark'});
            mark.add_child(label(prayerName(prayer.name), 'notchfolk-prayer-mark-name', {x_align: Clutter.ActorAlign.CENTER}));
            mark.add_child(label(prayer.time, 'notchfolk-prayer-mark-time', {x_align: Clutter.ActorAlign.CENTER}));
            labels.add_child(mark);
        });
        timeline.add_child(labels);
        const source = ['Aladhan', schedule.timezone].filter(Boolean).join(' · ');
        timeline.add_child(label(source, 'notchfolk-prayer-source', {x_align: Clutter.ActorAlign.CENTER}));
        row.add_child(timeline);
        this._column.add_child(row);
        this._syncProgress(info.progress);

        this._nextIndex = info.nextIndex;
        this._nextIsTomorrow = info.isTomorrow;
        this._scheduleCountdown();
    }

    /** The next prayer as Home's card shows it, without changing the page's schedule or countdown. */
    homeSummary() {
        const schedule = this.daemon.state.prayer;
        const info = schedule?.status === 'ready' ? this._prayerStatus(schedule.prayers) : null;
        return {
            status: schedule?.status ?? 'loading',
            city: schedule?.city ?? '',
            timezone: schedule?.timezone ?? '',
            nextName: info ? prayerName(info.nextName) : '',
            time: info ? schedule.prayers[info.nextIndex]?.time ?? '' : '',
            countdown: info ? this._countdownText(info) : '',
        };
    }

    _paintArc(area) {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        if (width <= 0 || height <= 0) {
            cr.$dispose();
            return;
        }
        const {count, nextIndex, progress} = this._arcData;
        const inset = px(3);
        const baseline = height - px(3);
        const bottom = height - px(9);
        const rise = height - px(25);
        const arcY = x => bottom - rise * 4 * x / width * (1 - x / width);
        // Use the same column centers as the homogeneous label row.
        const markerX = i => width * (i + 0.5) / count;

        const path = new Cairo.LinearGradient(0, 0, width, 0);
        ARC_COLORS.forEach(([r, g, b], i) => {
            path.addColorStopRGBA((i + 0.5) / ARC_COLORS.length, r, g, b, 0.95);
        });
        cr.setLineCap(Cairo.LineCap.ROUND);
        const endY = arcY(inset);
        const span = width - 2 * inset;
        const controlY = endY - rise * 4 / 3 * (span / width) ** 2;
        cr.moveTo(inset, endY);
        cr.curveTo(inset + span / 3, controlY, inset + 2 * span / 3, controlY, width - inset, endY);
        cr.setLineWidth(px(7));
        cr.setSourceRGBA(0.73, 0.73, 1, 0.08);
        cr.strokePreserve();
        cr.setLineWidth(px(2.4));
        cr.setSource(path);
        cr.stroke();

        if (nextIndex > 0 && progress > 0.12 && progress < 0.82) {
            const x = markerX(nextIndex - 1 + progress);
            cr.setSourceRGBA(1, 0.8, 0.42, 0.9);
            cr.arc(x, arcY(x), px(2.5), 0, Math.PI * 2);
            cr.fill();
        }

        for (let i = 0; i < count; i++) {
            const x = markerX(i);
            const y = arcY(x);
            const next = i === nextIndex;
            const [r, g, b] = next ? [1, 0.66, 0.29] : ARC_COLORS[i % ARC_COLORS.length];
            cr.setLineWidth(px(1));
            cr.setSourceRGBA(0.9, 0.92, 1, 0.23);
            cr.moveTo(x, y + px(next ? 10 : 6));
            cr.lineTo(x, baseline);
            cr.stroke();

            const radius = px(next ? 14 : 8);
            const halo = new Cairo.RadialGradient(x, y, 0, x, y, radius);
            halo.addColorStopRGBA(0, r, g, b, next ? 0.68 : 0.55);
            halo.addColorStopRGBA(1, r, g, b, 0);
            cr.setSource(halo);
            cr.arc(x, y, radius, 0, Math.PI * 2);
            cr.fill();
            if (next) {
                cr.setSourceRGBA(r, g, b, 0.28);
                cr.arc(x, y, px(8.5), 0, Math.PI * 2);
                cr.fill();
            }
            cr.setSourceRGBA(r, g, b, 1);
            cr.arc(x, y, px(next ? 4.6 : 3.4), 0, Math.PI * 2);
            cr.fill();
            cr.setSourceRGBA((1 + r) / 2, (1 + g) / 2, (1 + b) / 2, 1);
            cr.arc(x, y, px(next ? 2.9 : 2), 0, Math.PI * 2);
            cr.fill();
        }
        cr.$dispose();
    }

    _countdownText(info, separator = ' · ') {
        return info.isTomorrow ? `Tomorrow${separator}${info.countdown}` : `in ${info.countdown}`;
    }

    _scheduleCountdown() {
        if (!this.active || !this._nextCountdown)
            return;
        const delay = 60_000 - (Date.now() % 60_000) + 40;
        this.later('prayer-countdown', delay, () => {
            const info = this._prayerStatus(this.daemon.state.prayer?.prayers);
            if (!info)
                return;
            if (info.nextIndex !== this._nextIndex || Boolean(info.isTomorrow) !== this._nextIsTomorrow) {
                this._update();
                return;
            }
            this._nextCountdown.text = this._countdownText(info, '\n');
            this._syncProgress(info.progress);
            this._scheduleCountdown();
        });
    }

    onActivate() {
        const info = this._prayerStatus(this.daemon.state.prayer?.prayers);
        if (info && (info.nextIndex !== this._nextIndex || Boolean(info.isTomorrow) !== this._nextIsTomorrow)) {
            this._update();
            return;
        }
        if (info && this._nextCountdown) {
            this._nextCountdown.text = this._countdownText(info, '\n');
            this._syncProgress(info.progress);
        }
        this._scheduleCountdown();
    }

    onDeactivate() {
        this.cancel('prayer-countdown');
    }
});
