// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';

import {VERTICAL} from '../compat.js';
import {MonthGrid, busyDays, dayKey, startOfDay} from '../monthGrid.js';
import {PROVIDER_ORDER, USAGE_SWITCHES, providerOwn} from '../pageOrder.js';
import {Art} from '../widgets.js';
import {hasTrack, isPlaying} from '../playback.js';
import {acquireWeather} from '../weather.js';
import {watchClock} from '../wallClock.js';

export const TYPES = {
    clock: {name: 'Clock', icon: 'preferences-system-time-symbolic', sizes: ['small', 'medium']},
    calendar: {name: 'Calendar', icon: 'x-office-calendar-symbolic', sizes: ['small', 'medium', 'large']},
    weather: {name: 'Weather', icon: 'weather-few-clouds-symbolic', sizes: ['small', 'medium', 'large']},
    media: {name: 'Now Playing', icon: 'audio-x-generic-symbolic', sizes: ['small', 'medium', 'large']},
    battery: {name: 'Battery & Devices', icon: 'battery-good-symbolic', sizes: ['small', 'medium']},
    usage: {name: 'AI Usage', icon: 'utilities-system-monitor-symbolic', sizes: ['small', 'medium', 'large']},
};

function text(box, value, style = '') {
    const label = new St.Label({text: value, style_class: style, x_expand: true});
    box.add_child(label);
    return label;
}

function watch(actor, source, signal, callback) {
    const id = source.connect(signal, callback);
    actor.connect('destroy', () => source.disconnect(id));
}

function clock(card, desktop) {
    const time = text(card, '', 'notchfolk-widget-value');
    spacer(card);
    const date = text(card, '', 'notchfolk-widget-clock-date');
    const update = () => {
        const now = GLib.DateTime.new_now_local();
        const twelve = desktop.get_string('clock-format') === '12h';
        time.text = now.format(twelve ? '%-I:%M' : '%H:%M');
        date.text = [twelve ? now.format('%p') : '', now.format('%a, %d %b')].filter(Boolean).join(' · ');
    };
    card.connect('destroy', watchClock(update));
    update();
}

function spacer(box) {
    box.add_child(new St.Widget({y_expand: true}));
}

function calendar(card, size, daemon) {
    const compact = size !== 'large';
    const head = new St.BoxLayout({style_class: 'notchfolk-widget-calendar-head'});
    card.add_child(head);
    const date = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-widget-calendar-date'});
    head.add_child(date);
    const weekday = text(date, '', 'notchfolk-widget-calendar-weekday');
    const heading = text(date, '', compact ? 'notchfolk-widget-calendar-day' : 'notchfolk-widget-value');
    const agenda = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-widget-agenda', x_expand: true});
    if (size === 'medium') {
        head.y_expand = true;
        head.add_child(agenda);
    } else if (size === 'small') {
        spacer(card);
        card.add_child(agenda);
    }
    const month = !compact ? new MonthGrid({fill: true}) : null;
    if (month) {
        card.add_child(month.weekdays);
        card.add_child(month.grid);
        card.add_child(agenda);
    }
    let previous;
    const update = () => {
        const today = startOfDay(new Date());
        const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
        const now = GLib.DateTime.new_now_local();
        const key = dayKey(today);
        const events = daemon.state.events;
        if (previous?.key === key && previous.events === events)
            return;
        previous = {key, events};

        weekday.text = now.format(compact ? '%A · %b' : '%Y');
        heading.text = now.format(compact ? '%-d' : '%B');
        agenda.destroy_all_children();
        const todayEvents = (events ?? []).filter(event => event.date === key)
            .sort((a, b) => (a.start ?? '').localeCompare(b.start ?? ''));
        const count = size === 'small' ? 1 : size === 'medium' ? 3 : Math.max(1, 7 - month.rows(monthStart));
        for (const event of todayEvents.slice(0, count)) {
            const row = new St.BoxLayout({...(size === 'small' ? VERTICAL : {}), style_class: 'notchfolk-widget-agenda-event'});
            agenda.add_child(row);
            if (size === 'small') {
                text(row, event.title || 'Untitled', 'notchfolk-widget-agenda-title');
                text(row, event.start || 'All day', 'notchfolk-widget-note');
            } else {
                text(row, event.start || 'All day', 'notchfolk-widget-note').x_expand = false;
                text(row, event.title || 'Untitled', 'notchfolk-widget-agenda-title');
            }
        }
        if (todayEvents.length === 0)
            text(agenda, events ? 'No events today' : 'Calendar unavailable', 'notchfolk-widget-note');
        else if (todayEvents.length > count)
            text(agenda, `+${todayEvents.length - count} more`, 'notchfolk-widget-note');
        month?.render(monthStart, {today, busy: busyDays(monthStart, () => [], events), rowHeight: 27});
    };
    card.connect('destroy', watchClock(update));
    watchState(card, daemon, 'events', update);
}

function weather(card, size, settings) {
    const lease = acquireWeather(settings);
    const {watcher} = lease;
    // Disconnect the card signal before the final lease disposes the watcher.
    const medium = size === 'medium';
    const body = medium ? new St.BoxLayout({style_class: 'notchfolk-widget-weather-split', y_expand: true}) : card;
    const currentConditions = medium ? new St.BoxLayout({...VERTICAL, x_expand: true}) : card;
    if (medium) {
        card.add_child(body);
        body.add_child(currentConditions);
    }
    const location = text(currentConditions, '', 'notchfolk-widget-weather-place');
    const reading = new St.BoxLayout({style_class: 'notchfolk-widget-weather-reading'});
    currentConditions.add_child(reading);
    const temperature = text(reading, '', 'notchfolk-widget-weather-temperature');
    const icon = new St.Icon({style_class: 'notchfolk-widget-weather-symbol',
        y_align: Clutter.ActorAlign.CENTER});
    reading.add_child(icon);
    spacer(currentConditions);
    const condition = text(currentConditions, '', 'notchfolk-widget-weather-condition');
    const range = text(currentConditions, '', 'notchfolk-widget-weather-range');
    const forecast = new St.BoxLayout({...(medium ? VERTICAL : {}),
        style_class: 'notchfolk-widget-weather-forecast'});
    if (size !== 'small')
        body.add_child(forecast);
    else
        card.connect('destroy', () => forecast.destroy());
    const rows = size === 'small' ? [] : Array.from({length: medium ? 3 : 5}, () => {
        const column = new St.BoxLayout({...(medium ? {} : VERTICAL), x_expand: true,
            style_class: 'notchfolk-widget-weather-day'});
        forecast.add_child(column);
        const day = text(column, '', 'notchfolk-widget-note');
        const symbol = new St.Icon({style_class: 'notchfolk-widget-weather-forecast-icon',
            x_align: Clutter.ActorAlign.CENTER});
        column.add_child(symbol);
        const high = text(column, '', 'notchfolk-widget-note');
        return {column, day, symbol, high};
    });
    const update = () => {
        const {temperature: current, locationName, summary, iconName, daily, forecast: hours} = watcher.state;
        const now = GLib.DateTime.new_now_local();
        const today = daily.find(day => day.date === now.format('%F'));
        location.text = locationName.split(',')[0] || 'Weather';
        const readingText = current.replace(/([.,]0)(?=\s*°)/, '').replace(/\s*°\s*[CF]$/i, '°');
        temperature.text = readingText || '—';
        temperature.accessible_name = current || 'Temperature unavailable';
        icon.icon_name = iconName || 'weather-few-clouds-symbolic';
        condition.text = current ? summary : locationName ? 'Conditions unavailable' : 'Choose a location';
        range.text = today ? `High ${Math.round(today.high)}°  ·  Low ${Math.round(today.low)}°` : '';
        range.visible = Boolean(today);
        const slices = size === 'medium' ? hours : daily;
        forecast.visible = slices.length > 0;
        rows.forEach(({column, day, symbol, high}, index) => {
            const slice = slices[index];
            column.visible = Boolean(slice);
            if (!slice)
                return;
            day.text = slice.name ?? `${slice.hour}:00`;
            symbol.icon_name = slice.iconName || 'weather-few-clouds-symbolic';
            high.text = slice.temperature ?? `${Math.round(slice.high)}°`;
        });
        if (iconName?.includes('night'))
            card.add_style_class_name('night');
        else
            card.remove_style_class_name('night');
    };
    watch(card, watcher, 'changed', update);
    card.connect('destroy', () => lease.release());
    lease.setActive(true);
    update();
}

function watchState(card, daemon, key, update) {
    watch(card, daemon, 'changed', (_source, changed) => {
        if (changed === key)
            update(daemon.state[key]);
    });
    update(daemon.state[key]);
}

function media(card, size, daemon, settings) {
    const art = size === 'small' ? null : new Art({size: size === 'large' ? 166 : 88, radius: 12});
    let metadata = card;
    if (size === 'medium') {
        const header = new St.BoxLayout({style_class: 'notchfolk-widget-media-header', y_expand: true});
        metadata = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-widget-media-content',
            x_expand: true, y_align: Clutter.ActorAlign.CENTER});
        header.add_child(art);
        header.add_child(metadata);
        card.add_child(header);
    } else if (art) {
        card.add_child(art);
    }
    const title = text(metadata, '', 'notchfolk-widget-title');
    const artist = text(metadata, '', 'notchfolk-widget-detail');
    const controls = new St.BoxLayout({style_class: 'notchfolk-widget-transport'});
    metadata.add_child(controls);
    const buttons = [
        ['Previous', 'media-skip-backward-symbolic', 'Previous track', 'can_go_previous'],
        ['PlayPause', 'media-playback-start-symbolic', 'Play', 'can_play_pause'],
        ['Next', 'media-skip-forward-symbolic', 'Next track', 'can_go_next'],
    ].map(([method, icon, name, capability]) => {
        const image = new St.Icon({icon_name: icon, style_class: 'notchfolk-widget-icon'});
        const button = new St.Button({child: image, style_class: 'notchfolk-widget-control',
            accessible_name: name});
        controls.add_child(button);
        button.connect('clicked', () => daemon.call('media', method));
        return {button, image, capability};
    });
    const update = current => {
        const track = hasTrack(current) ? current : null;
        title.text = track?.title || 'Nothing playing';
        artist.text = track?.artist || track?.identity || '';
        art?.setPath(settings.get_boolean('album-covers') ? track?.art_path ?? '' : '');
        for (const {button, capability} of buttons)
            button.reactive = button.can_focus = Boolean(track?.[capability]);
        buttons[1].image.icon_name = isPlaying(track) ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic';
        buttons[1].button.accessible_name = isPlaying(track) ? 'Pause' : 'Play';
    };
    watch(card, settings, 'changed::album-covers', () => update(daemon.state.nowPlaying));
    watchState(card, daemon, 'nowPlaying', update);
}

function battery(card, size, daemon) {
    const reading = text(card, '', 'notchfolk-widget-value');
    const detail = text(card, '', 'notchfolk-widget-detail');
    const bar = meter(card);
    const devices = size === 'medium' ? text(card, '', 'notchfolk-widget-detail') : null;
    watchState(card, daemon, 'system', system => {
        const battery = system?.battery;
        bar.show(battery?.percent);
        reading.text = Number.isFinite(battery?.percent) ? `${Math.round(battery.percent)}%` : '—';
        detail.text = !Number.isFinite(battery?.percent) ? 'No battery data' :
            battery.charging ? 'Charging' : battery.plugged ? 'Connected to power' : 'System battery';
        if (devices) {
            const connected = [...(system?.bluetooth ?? []), ...(system?.devices ?? [])]
                .filter(device => device.connected !== false && Number.isFinite(device.battery));
            devices.text = connected.slice(0, 2).map(device => `${device.name} ${Math.round(device.battery)}%`)
                .join(' · ') || 'No device battery readings';
        }
    });
}

/** A small meter whose theme color and proportions follow the card. */
function meter(box) {
    const area = new St.DrawingArea({style_class: 'notchfolk-widget-meter', x_expand: true});
    box.add_child(area);
    let fraction = 0;
    area.connect('repaint', actor => {
        const cr = actor.get_context();
        const [width, height] = actor.get_surface_size();
        const color = actor.get_theme_node().get_foreground_color();
        const {red, green, blue} = color;
        cr.setSourceRGBA(red / 255, green / 255, blue / 255, 0.23);
        cr.rectangle(0, 0, width, height);
        cr.fill();
        cr.setSourceRGBA(red / 255, green / 255, blue / 255, 1);
        cr.rectangle(0, 0, width * fraction, height);
        cr.fill();
        cr.$dispose();
    });
    return {area, show(value) {
        area.visible = Number.isFinite(value);
        if (area.visible) {
            fraction = Math.max(0, Math.min(1, value / 100));
            area.queue_repaint();
        }
    }};
}

function usage(card, size, daemon, settings) {
    const empty = text(card, '', 'notchfolk-widget-note');
    const rows = Array.from({length: size === 'large' ? 5 : size === 'medium' ? 2 : 1}, () => {
        const box = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-widget-usage-provider'});
        card.add_child(box);
        const line = new St.BoxLayout({style_class: 'notchfolk-widget-usage-line'});
        box.add_child(line);
        const title = text(line, '', 'notchfolk-widget-title');
        line.add_child(new St.Widget({x_expand: true}));
        const percent = text(line, '', 'notchfolk-widget-used');
        percent.x_expand = false;
        const bar = meter(box);
        const detail = text(box, '', 'notchfolk-widget-note');
        return {box, title, percent, bar, detail};
    });
    const update = state => {
        const enabled = settings.get_boolean('usage-enabled');
        const providers = enabled ? (state?.providers ?? []).filter(({id}) => {
            const key = USAGE_SWITCHES[providerOwn(id)];
            return !key || settings.get_boolean(key);
        }) : [];
        providers.sort((a, b) => PROVIDER_ORDER.indexOf(providerOwn(a.id)) -
            PROVIDER_ORDER.indexOf(providerOwn(b.id)));
        empty.visible = !providers.length;
        empty.text = enabled ? 'Usage unavailable' : 'AI Usage is off';
        rows.forEach(({box, title, percent, bar, detail}, index) => {
            const provider = providers[index];
            box.visible = Boolean(provider);
            if (!provider)
                return;
            title.text = provider.name || provider.id;
            const limit = provider.windows?.filter(window => Number.isFinite(window.percent))
                .sort((a, b) => b.percent - a.percent)[0];
            percent.text = limit ? `${Math.round(limit.percent)}% used` : '—';
            bar.show(limit?.percent);
            const reset = limit?.resets_at_ms > 0
                ? GLib.DateTime.new_from_unix_local(Math.floor(limit.resets_at_ms / 1000)) : null;
            detail.text = [provider.plan, provider.note ? 'May be out of date' : null,
                limit?.label, size === 'large' && reset ? `Resets ${reset.format('%a %H:%M')}` : null,
                !limit ? provider.empty || 'Quota unavailable' : null].filter(Boolean).join(' · ');
        });
    };
    for (const key of new Set(['usage-enabled', ...Object.values(USAGE_SWITCHES)]))
        watch(card, settings, `changed::${key}`, () => update(daemon.state.usage));
    watchState(card, daemon, 'usage', update);
}

export function buildCard(type, size, {daemon, desktop, settings}) {
    const card = new St.BoxLayout({...VERTICAL, clip_to_allocation: true,
        accessible_name: TYPES[type].name, style_class: `notchfolk-desktop-widget ${type} ${size}`});
    if (type !== 'calendar' && type !== 'weather')
        text(card, TYPES[type].name, 'notchfolk-widget-kicker');
    try {
        switch (type) {
        case 'clock': clock(card, desktop); break;
        case 'calendar': calendar(card, size, daemon); break;
        case 'weather': weather(card, size, settings); break;
        case 'media': media(card, size, daemon, settings); break;
        case 'battery': battery(card, size, daemon); break;
        case 'usage': usage(card, size, daemon, settings); break;
        }
        return card;
    } catch (error) {
        card.destroy();
        throw error;
    }
}
