// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {protectContent} from '../privateContent.js';
import {VERTICAL} from '../compat.js';
import {dayKey} from '../calendarRules.js';
import {PROVIDER_ORDER, USAGE_SWITCHES, providerOwn} from '../pageOrder.js';
import {mark} from '../pages/usage.js';
import {AI} from '../palette.js';
import {Art, Ring} from '../widgets.js';
import {hasTrack, isPlaying} from '../playback.js';
import {acquireWeather} from '../weather.js';
import {watchClock} from '../wallClock.js';
import {ESSENTIALS} from './essentials.js';
import {buildPhotoCard} from './photos.js';

export const TYPES = {
    calendar: {page: 'calendar', name: 'Calendar', icon: 'x-office-calendar-symbolic', sizes: ['small']},
    weather: {page: 'weather', name: 'Weather', icon: 'weather-few-clouds-symbolic', sizes: ['small', 'medium', 'large']},
    media: {page: 'music', name: 'Now Playing', icon: 'audio-x-generic-symbolic', sizes: ['medium']},
    photos: {name: 'Photos', icon: 'image-x-generic-symbolic', sizes: ['small']},
    ...ESSENTIALS,
    usage: {page: 'usage', name: 'AI Usage', icon: 'utilities-system-monitor-symbolic', sizes: ['small', 'medium', 'large']},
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

function spacer(box) {
    box.add_child(new St.Widget({y_expand: true}));
}

function calendar(card, daemon) {
    const weekday = text(card, '', 'notchfolk-widget-calendar-weekday');
    const heading = text(card, '', 'notchfolk-widget-calendar-day');
    spacer(card);
    const agenda = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-widget-agenda-event'});
    card.add_child(agenda);
    const title = text(agenda, '', 'notchfolk-widget-agenda-title');
    const detail = text(agenda, '', 'notchfolk-widget-note');
    let previous;
    const update = () => {
        const key = dayKey(new Date());
        const events = daemon.state.events;
        if (previous?.key === key && previous.events === events)
            return;
        previous = {key, events};

        const now = GLib.DateTime.new_now_local();
        weekday.text = now.format('%A · %b');
        heading.text = now.format('%-d');
        const todayEvents = (events ?? []).filter(event => event.date === key)
            .sort((a, b) => (a.start ?? '').localeCompare(b.start ?? ''));
        const [event] = todayEvents;
        title.text = event ? event.title || 'Untitled' : events ? 'No events today' : 'Calendar unavailable';
        detail.visible = Boolean(event);
        if (event) {
            const time = event.start || 'All day';
            detail.text = todayEvents.length > 1 ? `${time} · +${todayEvents.length - 1} more` : time;
        }
    };
    if (daemon.connect)
        card.connect('destroy', watchClock(update));
    watchState(card, daemon, 'events', update);
}

function weather(card, size, settings, surface, preview) {
    const lease = preview ? null : acquireWeather(settings);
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
    const update = state => {
        const {temperature: current, locationName, summary, iconName, daily, forecast: hours} = state;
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
            surface.add_style_class_name('night');
        else
            surface.remove_style_class_name('night');
    };
    if (lease) {
        watch(card, lease.watcher, 'changed', () => update(lease.watcher.state));
        card.connect('destroy', () => lease.release());
        lease.setActive(true);
    }
    update(preview ? sampleWeather() : lease.watcher.state);
}

function watchState(card, daemon, key, update) {
    if (daemon.connect) {
        watch(card, daemon, 'changed', (_source, changed) => {
            if (changed === key)
                update(daemon.state[key]);
        });
    }
    update(daemon.state[key]);
}

function openButton(child, name, activate, styleClass = 'notchfolk-widget-open') {
    const button = new St.Button({child, accessible_name: name, style_class: styleClass, can_focus: true});
    button.connect('clicked', activate);
    return button;
}

function media(card, daemon, settings, activate) {
    const art = new Art({size: 116, radius: 16});
    const cover = openButton(art, 'Open Music from cover', activate,
        'notchfolk-widget-open notchfolk-widget-open-cover');
    cover.y_align = Clutter.ActorAlign.CENTER;
    const header = new St.BoxLayout({style_class: 'notchfolk-widget-media-header', y_expand: true});
    const metadata = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-widget-media-content',
        x_expand: true, y_align: Clutter.ActorAlign.CENTER});
    header.add_child(cover);
    header.add_child(metadata);
    card.add_child(header);
    const description = new St.BoxLayout({...VERTICAL, x_expand: true});
    const trackLink = openButton(description, 'Open Music', activate, 'notchfolk-widget-open notchfolk-widget-open-track');
    metadata.add_child(trackLink);
    const title = text(description, '', 'notchfolk-widget-title');
    const artist = text(description, '', 'notchfolk-widget-detail');
    for (const label of [title, artist])
        label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
    const controls = new St.BoxLayout({style_class: 'notchfolk-widget-transport'});
    metadata.add_child(controls);
    const buttons = [
        ['Previous', 'media-skip-backward-symbolic', 'Previous track', 'can_go_previous'],
        ['PlayPause', 'media-playback-start-symbolic', 'Play', 'can_play_pause'],
        ['Next', 'media-skip-forward-symbolic', 'Next track', 'can_go_next'],
    ].map(([method, icon, name, capability]) => {
        const image = new St.Icon({icon_name: icon, style_class: 'notchfolk-widget-icon'});
        const button = new St.Button({child: image, style_class: method === 'PlayPause'
            ? 'notchfolk-widget-control notchfolk-widget-play' : 'notchfolk-widget-control',
            accessible_name: name});
        controls.add_child(button);
        button.connect('clicked', () => daemon.call('media', method));
        return {button, image, capability};
    });
    const update = current => {
        const track = hasTrack(current) ? current : null;
        title.text = track?.title || 'Nothing playing';
        trackLink.accessible_name = track ? `Open Music: ${track.title}` : 'Open Music';
        artist.text = track?.artist || track?.identity || '';
        art.setPath(settings.get_boolean('album-covers') ? track?.art_path ?? '' : '');
        for (const {button, capability} of buttons)
            button.reactive = button.can_focus = Boolean(track?.[capability]);
        buttons[1].image.icon_name = isPlaying(track) ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic';
        buttons[1].button.accessible_name = isPlaying(track) ? 'Pause' : 'Play';
    };
    watch(card, settings, 'changed::album-covers', () => update(daemon.state.nowPlaying));
    watchState(card, daemon, 'nowPlaying', update);
}

function usage(card, size, daemon, settings, preview) {
    const small = size === 'small';
    const empty = text(card, '', 'notchfolk-widget-note');
    const list = new St.BoxLayout({...VERTICAL, y_expand: true, style_class: 'notchfolk-widget-usage-list'});
    card.add_child(list);
    const rows = Array.from({length: size === 'large' ? 5 : size === 'medium' ? 2 : 1}, () => {
        const box = new St.BoxLayout({...(small ? VERTICAL : {}), y_expand: true,
            style_class: 'notchfolk-widget-usage-provider'});
        list.add_child(box);
        const identity = new St.BoxLayout({x_expand: true, style_class: 'notchfolk-widget-usage-identity'});
        box.add_child(identity);
        const badge = new St.Bin({style_class: 'notchfolk-widget-usage-badge', y_align: Clutter.ActorAlign.CENTER});
        identity.add_child(badge);
        const names = new St.BoxLayout({...VERTICAL, x_expand: true, y_align: Clutter.ActorAlign.CENTER});
        identity.add_child(names);
        const title = text(names, '', 'notchfolk-widget-title');
        const detail = text(names, '', 'notchfolk-widget-usage-detail');
        const reading = new St.BoxLayout({style_class: 'notchfolk-widget-usage-reading',
            y_align: Clutter.ActorAlign.CENTER});
        box.add_child(reading);
        const value = new St.BoxLayout({...VERTICAL, x_expand: small, y_align: Clutter.ActorAlign.CENTER});
        reading.add_child(value);
        const percent = text(value, '', 'notchfolk-widget-used');
        percent.x_align = small ? Clutter.ActorAlign.START : Clutter.ActorAlign.END;
        const caption = text(value, 'used', 'notchfolk-widget-usage-unit');
        caption.x_align = percent.x_align;
        const ring = new Ring({size: small ? 36 : 28, lineWidth: 3});
        reading.add_child(ring);
        return {box, title, percent, detail, caption, ring, badge, providerId: null};
    });
    const update = state => {
        const enabled = preview || settings.get_boolean('usage-enabled');
        const providers = enabled ? (state?.providers ?? []).filter(({id}) => {
            const key = USAGE_SWITCHES[providerOwn(id)];
            return preview || !key || settings.get_boolean(key);
        }) : [];
        providers.sort((a, b) => PROVIDER_ORDER.indexOf(providerOwn(a.id)) -
            PROVIDER_ORDER.indexOf(providerOwn(b.id)));
        empty.visible = !providers.length;
        empty.text = enabled ? 'Usage unavailable' : 'AI Usage is off';
        list.visible = providers.length > 0;
        rows.forEach((row, index) => {
            const {box, title, percent, detail, caption, ring, badge} = row;
            const provider = providers[index];
            box.visible = Boolean(provider);
            if (!provider)
                return;
            title.text = provider.name || provider.id;
            if (row.providerId !== provider.id) {
                row.providerId = provider.id;
                badge.get_child()?.destroy();
                badge.set_child(mark(provider.id, 16));
                ring.color = AI[providerOwn(provider.id)] ?? [0.45, 0.68, 1];
            }
            const limit = provider.windows?.filter(window => Number.isFinite(window.percent))
                .sort((a, b) => b.percent - a.percent)[0];
            percent.text = limit ? `${Math.round(limit.percent)}%` : '—';
            percent.accessible_name = limit ? `${Math.round(limit.percent)}% used` : 'Quota unavailable';
            caption.visible = ring.visible = Boolean(limit);
            if (limit)
                ring.progress = limit.percent / 100;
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

function sampleWeather() {
    const now = GLib.DateTime.new_now_local();
    return {temperature: '24°C', locationName: 'Bandung', summary: 'Partly cloudy',
        iconName: 'weather-few-clouds-symbolic',
        daily: [26, 25, 27, 25, 24].map((high, i) => {
            const day = now.add_days(i);
            return {name: day.format('%a'), date: day.format('%F'), high, low: 18,
                iconName: 'weather-few-clouds-symbolic'};
        }),
        forecast: ['15', '16', '17'].map((hour, i) =>
            ({hour, temperature: `${25 - i}°`, iconName: 'weather-few-clouds-symbolic'}))};
}

function sampleDaemon() {
    return {
        state: {
            events: [{date: dayKey(new Date()), title: 'Design review', start: '14:30'}],
            nowPlaying: {title: 'Morning Light', artist: 'Demo Artist', available: true, status: 'Playing',
                can_play_pause: true, can_go_next: true, can_go_previous: true},
            system: {battery: {percent: 84, charging: true},
                bluetooth: [{name: 'Headphones', battery: 70, connected: true}]},
            tasks: [{title: 'Send the draft', done: false}, {title: 'Book a table', done: false},
                {title: 'Bring the camera', done: false}],
            reminders: [{title: 'Pick up the parcel', due_ms: Date.now() + 3600000},
                {title: 'Call the studio', due_ms: Date.now() + 7200000}],
            pomodoro: {phase: 'focus', running: false, duration_ms: 1500000, remaining_ms: 1080000},
            vitals: {cpu_available: true, cpu_percent: 24, memory_used_bytes: 6, memory_total_bytes: 16,
                disk_used_bytes: 96, disk_total_bytes: 256},
            waterEntries: [{at_ms: Date.now(), amount_ml: 850}],
            calorieEntries: [
                {at_ms: Date.now() - 60000, food: 'Chicken rice', calories: 520},
                {at_ms: Date.now() - 120000, food: 'Iced latte', calories: 140},
                {at_ms: Date.now() - 180000, food: 'Oatmeal with banana', calories: 310},
            ],
            prayer: {status: 'ready', city: 'Bandung', prayers: [
                {name: 'Dzuhur', time: '12:03'}, {name: 'Asar', time: '15:19'},
                {name: 'Maghrib', time: '18:04'}, {name: 'Isya', time: '19:16'},
            ]},
            usage: {providers: [
                {id: 'codex', name: 'Codex', plan: 'Pro', windows: [{label: '5-hour limit', percent: 34}]},
                {id: 'vibe', name: 'Mistral Vibe', plan: 'Pro', windows: [{label: 'Monthly', percent: 62}]},
            ]},
        },
        call() {},
    };
}

export function buildCard(type, size, {daemon, settings, openPage, photoSource, preview = false}) {
    if (type === 'photos')
        return buildPhotoCard(settings, photoSource, openPage, preview);
    if (preview)
        daemon = sampleDaemon();
    const activate = () => openPage(TYPES[type].page);
    const content = new St.BoxLayout({...VERTICAL, x_expand: true, y_expand: true,
        style_class: 'notchfolk-widget-content'});
    const name = TYPES[type].name;
    const interactive = type !== 'media' && TYPES[type].page;
    const sensitive = !preview && ['notes', 'calendar', 'reminders'].includes(type);
    const face = sensitive ? new St.BoxLayout({...VERTICAL, x_expand: true, y_expand: true}) : content;
    if (sensitive)
        face.add_child(content);
    const card = interactive ? openButton(face, type === 'notes' ? 'Edit note' : `Open ${name}`, activate) : content;
    card.add_style_class_name('notchfolk-desktop-widget');
    card.add_style_class_name(type);
    card.add_style_class_name(size);
    card.clip_to_allocation = true;
    if (sensitive)
        card.setPrivate = protectContent(face, content);
    if (!interactive)
        card.accessible_name = name;
    if (!['calendar', 'weather', 'clock', 'battery', 'media', 'reminders'].includes(type))
        text(content, name, 'notchfolk-widget-kicker');
    try {
        switch (type) {
        case 'calendar': calendar(content, daemon); break;
        case 'weather': weather(content, size, settings, card, preview); break;
        case 'media': media(content, daemon, settings, activate); break;
        case 'usage': usage(content, size, daemon, settings, preview); break;
        default: ESSENTIALS[type].render(content, size, {daemon, settings, preview, surface: card});
        }
        return card;
    } catch (error) {
        card.destroy();
        throw error;
    }
}
