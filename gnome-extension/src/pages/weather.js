// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {VERTICAL, px} from '../compat.js';
import {label} from '../widgets.js';
import {QuakeWatcher} from '../quake.js';
import {acquireWeather} from '../weather.js';
import {Page} from './page.js';

const DASHBOARD_EXTRA_HEIGHT = 134;
const QUAKE_ROW_HEIGHT = 55;
const CURVE_HOURS = 8;
const CURVE_BLUE = [0.45, 0.72, 0.96];
// Longest names first: the first match wins, and "north north east" contains "north".
const WIND_DIRECTIONS = [
    ['north north east', 'NNE'], ['north northeast', 'NNE'], ['northeast', 'NE'], ['north east', 'NE'],
    ['east north east', 'ENE'], ['east northeast', 'ENE'], ['east southeast', 'ESE'], ['east south east', 'ESE'],
    ['south south east', 'SSE'], ['south southeast', 'SSE'], ['southeast', 'SE'], ['south east', 'SE'],
    ['south south west', 'SSW'], ['south southwest', 'SSW'], ['southwest', 'SW'], ['south west', 'SW'],
    ['west south west', 'WSW'], ['west southwest', 'WSW'], ['west north west', 'WNW'], ['west northwest', 'WNW'],
    ['north north west', 'NNW'], ['north northwest', 'NNW'], ['northwest', 'NW'], ['north west', 'NW'],
    ['north', 'N'], ['east', 'E'], ['south', 'S'], ['west', 'W'], ['variable', 'VRB'],
].map(([name, code]) => [new RegExp(`\\b${name}\\b`), code]);

/** A row of equally sized cells keeps readings aligned across the available width. */
function uniformRow(styleClass, spacing = 0) {
    const grid = new Clutter.GridLayout({orientation: Clutter.Orientation.HORIZONTAL,
        column_homogeneous: true, column_spacing: px(spacing)});
    const row = new St.Widget({layout_manager: grid, style_class: styleClass, x_expand: true});
    row.add_child = child => grid.attach(child, row.get_n_children(), 0, 1, 1);
    return row;
}

export const WeatherPage = GObject.registerClass({
    Signals: {'summary-changed': {}},
}, class WeatherPage extends Page {
    _init(daemon, settings, {height}) {
        super._init(daemon, {
            style_class: 'notchfolk-page notchfolk-weather',
            layout_manager: new Clutter.BinLayout(),
            height: height + DASHBOARD_EXTRA_HEIGHT,
        });
        this.name = 'weather';
        this._homeShown = false;

        const row = new St.BoxLayout({x_expand: true, y_expand: true, style_class: 'notchfolk-weather-row'});
        const overview = new St.BoxLayout({...VERTICAL,
            style_class: 'notchfolk-weather-panel notchfolk-weather-overview'});
        const right = new St.BoxLayout({...VERTICAL, x_expand: true, style_class: 'notchfolk-weather-right'});
        const forecast = new St.BoxLayout({...VERTICAL, y_expand: true,
            style_class: 'notchfolk-weather-panel notchfolk-weather-forecast'});
        const daysBlock = new St.BoxLayout({...VERTICAL, y_expand: true, y_align: Clutter.ActorAlign.END,
            style_class: 'notchfolk-weather-days-block'});
        this._quakesBlock = new St.BoxLayout({...VERTICAL,
            style_class: 'notchfolk-weather-panel notchfolk-weather-quakes-block'});
        this._forecast = forecast;
        const locationBlock = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-weather-place'});
        this._location = label('', 'notchfolk-weather-location');
        this._locationDetail = label('', 'notchfolk-weather-place-detail');
        locationBlock.add_child(this._location);
        locationBlock.add_child(this._locationDetail);

        // A glazed disc with the current temperature and condition beside it.
        const hero = new St.BoxLayout({style_class: 'notchfolk-weather-hero'});
        this._disc = new St.DrawingArea({style_class: 'notchfolk-weather-disc',
            y_align: Clutter.ActorAlign.CENTER});
        this._disc.connect('repaint', area => this._paintDisc(area));
        // The icon rides on the disc, centred over it - a BinLayout overlay, not a spacing trick.
        const discBox = new St.Widget({layout_manager: new Clutter.BinLayout(),
            y_align: Clutter.ActorAlign.CENTER});
        this._icon = new St.Icon({icon_name: 'weather-clear-symbolic', style_class: 'notchfolk-weather-icon',
            x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER});
        discBox.add_child(this._disc);
        discBox.add_child(this._icon);
        const heroText = new St.BoxLayout({...VERTICAL, x_expand: true, style_class: 'notchfolk-weather-hero-text'});
        this._temperature = label('', 'notchfolk-weather-temperature');
        this._summary = label('', 'notchfolk-weather-summary');
        heroText.add_child(this._temperature);
        heroText.add_child(this._summary);
        hero.add_child(discBox);
        hero.add_child(heroText);

        this._stats = uniformRow('notchfolk-weather-stats', 6);
        this._stats.add_child(this._stat('Wind', 'wind', 'weather-windy-symbolic'));
        this._stats.add_child(this._stat('Humidity', 'humidity', 'weather-showers-symbolic'));
        this._stats.add_child(this._stat('Daylight', 'daylight', 'weather-clear-symbolic'));

        // The curve through the next hours, as the Prayer page's arc: drawn above, its
        // hour marks labelled below.
        const hoursTitle = label('Hourly forecast', 'notchfolk-weather-section-title');
        this._curve = new St.DrawingArea({x_expand: true, y_expand: true, style_class: 'notchfolk-weather-curve'});
        this._curve.connect('repaint', area => this._paintCurve(area));
        // Expand across the same width as the chart so each label column can sit under its dot.
        this._curveLabels = uniformRow('notchfolk-weather-curve-labels');

        // The days: five of them, today first - each its coldest and warmest.
        const daysTitle = label('5-day forecast', 'notchfolk-weather-section-title');
        this._days = uniformRow('notchfolk-weather-days', 6);

        // Nearby earthquakes for the configured Weather city, a row of their own.
        const quakeHeading = new St.BoxLayout({style_class: 'notchfolk-weather-quake-heading'});
        quakeHeading.add_child(new St.Icon({icon_name: 'dialog-warning-symbolic',
            style_class: 'notchfolk-weather-quake-icon', y_align: Clutter.ActorAlign.CENTER}));
        quakeHeading.add_child(label('Recent earthquakes', 'notchfolk-weather-section-title'));
        this._quakeGrid = new Clutter.GridLayout({orientation: Clutter.Orientation.HORIZONTAL,
            column_homogeneous: true, column_spacing: px(6), row_spacing: px(6)});
        this._quakes = new St.Widget({layout_manager: this._quakeGrid, x_expand: true});

        this._empty = label('Choose a location in Settings \u2192 Weather', 'notchfolk-weather-empty');
        this._fetching = label('Fetching the sky\u2026', 'notchfolk-weather-empty');

        overview.add_child(locationBlock);
        overview.add_child(hero);
        overview.add_child(this._stats);
        overview.add_child(daysBlock);
        overview.add_child(this._empty);
        overview.add_child(this._fetching);
        daysBlock.add_child(daysTitle);
        daysBlock.add_child(this._days);
        forecast.add_child(hoursTitle);
        forecast.add_child(this._curve);
        forecast.add_child(this._curveLabels);
        this._quakesBlock.add_child(quakeHeading);
        this._quakesBlock.add_child(this._quakes);
        right.add_child(forecast);
        right.add_child(this._quakesBlock);
        row.add_child(overview);
        row.add_child(right);
        this.add_child(row);
        this._hero = hero;
        this._daysBlock = daysBlock;

        this._weatherLease = acquireWeather(settings);
        this._weather = this._weatherLease.watcher;
        this._weatherChanged = this._weather.connect('changed', () => this._update());
        this._quakeWatcher = new QuakeWatcher(settings);
        this._quakesChanged = this._quakeWatcher.connect('changed', () => this._updateQuakes());
        this._update();
        this._updateQuakes();
    }

    /** Abbreviates the direction so the speed and its unit fit in the compact metric row. */
    _shortWind(text) {
        const source = String(text ?? '').trim();
        const normalized = source.toLowerCase().replace(/[\u2010-\u2015-]/g, ' ')
            .replace(/\s+/g, ' ');
        const direction = WIND_DIRECTIONS.find(([pattern]) => pattern.test(normalized))?.[1]
            ?? source.match(/^\s*(NNE|NE|ENE|ESE|SE|SSE|SSW|SW|WSW|WNW|NW|NNW|N|E|S|W|VRB)\s*(?:[\u2010-\u2015-]\s*)?/i)?.[1].toUpperCase();
        const speed = source.match(/\d+(?:[.,]\d+)?\s*(?:km\s*\/\s*h|kmh|m\s*\/\s*s|mph|knots?|bft)\b/i)?.[0];
        return [direction, speed].filter(Boolean).join(' ') || source;
    }

    _stat(title, kind, iconName) {
        const box = new St.BoxLayout({...VERTICAL, x_expand: true,
            style_class: 'notchfolk-weather-stat'});
        const heading = new St.BoxLayout({x_align: Clutter.ActorAlign.CENTER,
            style_class: 'notchfolk-weather-stat-heading'});
        heading.add_child(new St.Icon({icon_name: iconName, style_class: 'notchfolk-weather-stat-icon'}));
        heading.add_child(label(title, 'notchfolk-weather-stat-title'));
        const valueStyle = kind === 'daylight'
            ? 'notchfolk-weather-stat-value notchfolk-weather-stat-daylight-value'
            : 'notchfolk-weather-stat-value';
        const value = label('', valueStyle, {x_align: Clutter.ActorAlign.CENTER});
        value.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        box.add_child(heading);
        box.add_child(value);
        box._kind = kind;
        return box;
    }

    /** The sky disc takes a restrained tint from the current condition's icon. */
    _paintDisc(area) {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        if (width <= 0 || height <= 0) {
            cr.$dispose();
            return;
        }
        const radius = Math.min(width, height) / 2;
        cr.save();
        cr.translate(width / 2, height / 2);
        cr.scale(radius, radius);
        const gradient = new Cairo.LinearGradient(0, -1, 0, 1);
        gradient.addColorStopRGBA(0, 0.86, 0.92, 1, 0.30);
        gradient.addColorStopRGBA(1, 0.1, 0.16, 0.22, 0.35);
        cr.setSource(gradient);
        cr.arc(0, 0, 1, 0, 2 * Math.PI);
        cr.fill();
        cr.setSourceRGBA(0.87, 0.93, 1, 0.38);
        cr.setLineWidth(0.06);
        cr.arc(0, 0, 0.97, 0, 2 * Math.PI);
        cr.stroke();
        cr.restore();
        cr.$dispose();
    }

    /** Adds the current reading to the hourly forecast without changing its source data. */
    _hourlyData() {
        const state = this._weather.state;
        const current = Number.parseFloat(state.temperature);
        const now = Number.isFinite(current) ? [{hour: 'Now', temperature: state.temperature,
            iconName: state.iconName, value: current}] : [];
        const forecast = (state.forecast ?? []).slice(0, CURVE_HOURS - 1).map(slice => ({
            ...slice,
            value: Number.parseFloat(slice.temperature),
        }));
        return [...now, ...forecast].filter(slice => slice.hour && Number.isFinite(slice.value));
    }

    /** The temperature trend, with each point centered over its hour. */
    _paintCurve(area) {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        if (width <= 0 || height <= 0) {
            cr.$dispose();
            return;
        }
        const hours = this._hourlyData();
        if (hours.length < 2) {
            cr.$dispose();
            return;
        }
        // Match each point to the center of its equal-width label cell below.
        const x = i => width * (i + 0.5) / hours.length;
        const top = px(7);
        const bottom = height - px(7);
        const low = Math.min(...hours.map(slice => slice.value));
        const high = Math.max(...hours.map(slice => slice.value));
        const span = Math.max(high - low, 1);
        const y = value => bottom - (bottom - top) * ((value - low) / span);

        cr.setLineCap(Cairo.LineCap.ROUND);
        cr.setLineJoin(Cairo.LineJoin.ROUND);
        // Quiet guides give the temperatures a scale without competing with the curve.
        cr.setSourceRGBA(1, 1, 1, 0.12);
        cr.setLineWidth(px(1));
        for (let i = 0; i < 5; i++) {
            const guideY = top + (bottom - top) * i / 4;
            cr.moveTo(x(0), guideY);
            cr.lineTo(x(hours.length - 1), guideY);
        }
        cr.stroke();

        // Smooth cubic segments make the filled temperature profile easy to scan.
        const drawCurve = () => {
            cr.moveTo(x(0), y(hours[0].value));
            for (let i = 0; i < hours.length - 1; i++) {
                const previous = hours[Math.max(0, i - 1)].value;
                const current = hours[i].value;
                const next = hours[i + 1].value;
                const following = hours[Math.min(hours.length - 1, i + 2)].value;
                const controlY1 = y(current + (next - previous) / 6);
                const controlY2 = y(next - (following - current) / 6);
                const third = (x(i + 1) - x(i)) / 3;
                cr.curveTo(x(i) + third, controlY1, x(i + 1) - third, controlY2,
                    x(i + 1), y(next));
            }
        };
        const areaGradient = new Cairo.LinearGradient(0, top, 0, bottom);
        areaGradient.addColorStopRGBA(0, ...CURVE_BLUE, 0.15);
        areaGradient.addColorStopRGBA(1, ...CURVE_BLUE, 0);
        drawCurve();
        cr.lineTo(x(hours.length - 1), bottom);
        cr.lineTo(x(0), bottom);
        cr.closePath();
        cr.setSource(areaGradient);
        cr.fill();

        cr.setSourceRGBA(...CURVE_BLUE, 1);
        cr.setLineWidth(px(2.5));
        drawCurve();
        cr.stroke();
        for (let i = 0; i < hours.length; i++) {
            cr.setSourceRGBA(...(hours[i].hour === 'Now' ? [0.76, 0.85, 0.96] : CURVE_BLUE), 1);
            cr.arc(x(i), y(hours[i].value), px(3), 0, 2 * Math.PI);
            cr.fill();
        }
        cr.$dispose();
    }

    get preferredWidth() {
        return px(this.has_style_class_name('notchfolk-large') ? 920 : 800);
    }

    get extraHeight() {
        // Each additional row of earthquakes needs space in the lower panel.
        return DASHBOARD_EXTRA_HEIGHT + Math.max(0, Math.ceil(this._quakeWatcher.quakes.length / 2) - 1) * QUAKE_ROW_HEIGHT;
    }

    /** The latest reading for Home's card. */
    homeSummary() {
        return this._weather.state;
    }

    /** Whether Home shows the card: current conditions keep refreshing while the page itself is closed. Earthquake
     * watching remains the full page's own, since the card does not show quakes. */
    set homeShown(shown) {
        if (shown === Boolean(this._homeShown))
            return;
        this._homeShown = shown;
        this._weatherLease.setActive(this.active || shown);
    }

    /** The page on screen is when the sky is worth fetching; off it, the watchers rest. */
    onActivate() {
        this._weatherLease.setActive(true);
        this._quakeWatcher.active = true;
    }

    onDeactivate() {
        this._weatherLease.setActive(Boolean(this._homeShown));
        this._quakeWatcher.active = false;
    }

    /** The whole sky from the last reading: the hero, the compact facts, the curve and its
     * hours, the days. */
    _update() {
        const state = this._weather.state;
        this._location.text = state.locationName;
        const condition = state.summary.replace(/^.*?[:：]\s*/, '');
        this._locationDetail.text = [condition, state.temperature].filter(Boolean).join(' · ');
        this._locationDetail.visible = Boolean(this._locationDetail.text);
        this._hero.visible = Boolean(state.temperature);
        this._icon.icon_name = state.iconName || 'weather-clear-symbolic';
        this._temperature.text = state.temperature;
        this._summary.text = condition;
        for (const stat of this._stats.get_children()) {
            const isDaylight = stat._kind === 'daylight';
            stat.visible = !isDaylight || Boolean(state.daylight);
            const value = isDaylight ? state.daylight : state[stat._kind] || '\u2014';
            stat.get_children()[1].text = stat._kind === 'wind' ? this._shortWind(value) : value;
        }

        // Hourly items share the chart's timeline: time, condition, then temperature.
        this._curveLabels.destroy_all_children();
        const hours = this._hourlyData();
        for (const slice of hours) {
            const now = slice.hour === 'Now';
            const mark = new St.BoxLayout({...VERTICAL, x_expand: true,
                style_class: `notchfolk-weather-curve-mark${now ? ' next' : ''}`});
            mark.add_child(label(now ? 'Now' : slice.hour, 'notchfolk-weather-hour-time',
                {x_align: Clutter.ActorAlign.CENTER}));
            mark.add_child(new St.Icon({icon_name: slice.iconName || 'weather-clear-symbolic',
                style_class: 'notchfolk-weather-hour-icon', x_align: Clutter.ActorAlign.CENTER}));
            mark.add_child(label(slice.temperature.replace(/\s*°[CF]$/, '°'), 'notchfolk-weather-hour-temp',
                {x_align: Clutter.ActorAlign.CENTER}));
            this._curveLabels.add_child(mark);
        }
        this._forecast.visible = hours.length > 1;
        if (this._forecast.visible)
            this._curve.queue_repaint();

        // The days: each its name, its icon, its warmest and coldest.
        this._days.destroy_all_children();
        for (const day of state.daily ?? []) {
            const card = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-weather-day',
                x_expand: true});
            card.add_child(label(day.name, 'notchfolk-weather-day-name', {x_align: Clutter.ActorAlign.CENTER}));
            card.add_child(new St.Icon({icon_name: day.iconName || 'weather-clear-symbolic',
                style_class: 'notchfolk-weather-hour-icon', x_align: Clutter.ActorAlign.CENTER}));
            card.add_child(label(`${Math.round(day.high)}\u00b0`, 'notchfolk-weather-day-high',
                {x_align: Clutter.ActorAlign.CENTER}));
            card.add_child(label(`${Math.round(day.low)}\u00b0`, 'notchfolk-weather-day-low',
                {x_align: Clutter.ActorAlign.CENTER}));
            this._days.add_child(card);
        }
        this._daysBlock.visible = (state.daily ?? []).length > 0;

        this._stats.visible = Boolean(state.humidity || state.wind || state.daylight);
        // No location picked: say so; a location whose reading has not arrived says it is fetching.
        this._empty.visible = !state.locationName;
        this._fetching.visible = Boolean(state.locationName) && !state.temperature;
        this._disc.queue_repaint();
        this.emit('summary-changed');
    }

    /** Nearby earthquakes: a severity badge, place name, and compact metadata. */
    _updateQuakes() {
        const previousRows = Math.ceil(this._quakes.get_n_children() / 2);
        const quakes = this._quakeWatcher.quakes;
        this._quakes.destroy_all_children();
        for (const [index, quake] of quakes.entries()) {
            const severity = quake.magnitude >= 5.5 ? 'major' : quake.magnitude >= 4.5 ? 'moderate' : 'minor';
            const row = new St.BoxLayout({x_expand: true,
                style_class: `notchfolk-weather-quake ${severity}`});
            const badge = label(`M${quake.magnitude.toFixed(1)}`,
                `notchfolk-weather-quake-badge ${severity}`);
            row.add_child(badge);
            const text = new St.BoxLayout({...VERTICAL, x_expand: true,
                style_class: 'notchfolk-weather-quake-text'});
            const where = label(quake.where, 'notchfolk-weather-quake-where');
            where.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            const distance = Number.isFinite(quake.distance) ? `${Math.round(quake.distance)} km` : '';
            const metadata = label([distance, quake.depth, quake.when].filter(Boolean).join(' \u00b7 '),
                'notchfolk-weather-quake-meta');
            metadata.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            text.add_child(where);
            text.add_child(metadata);
            row.add_child(text);
            this._quakeGrid.attach(row, index % 2, Math.floor(index / 2),
                quakes.length % 2 === 1 && index === quakes.length - 1 ? 2 : 1, 1);
        }
        this._quakesBlock.visible = quakes.length > 0;
        if (previousRows !== Math.ceil(quakes.length / 2))
            this.emit('extra-height-changed');
    }

    destroy() {
        this._weather.disconnect(this._weatherChanged);
        this._weatherLease.release();
        this._quakeWatcher.disconnect(this._quakesChanged);
        this._quakeWatcher.destroy();
        super.destroy();
    }
});
