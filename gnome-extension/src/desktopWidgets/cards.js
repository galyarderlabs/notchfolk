// SPDX-License-Identifier: GPL-3.0-or-later

import GLib from 'gi://GLib';
import St from 'gi://St';

import {VERTICAL} from '../compat.js';
import {MonthGrid, startOfDay} from '../monthGrid.js';
import {PROVIDER_ORDER, USAGE_SWITCHES, providerOwn} from '../pageOrder.js';
import {Art} from '../widgets.js';
import {hasTrack, isPlaying} from '../playback.js';
import {watchClock} from '../wallClock.js';

export const TYPES = {
    clock: {name: 'Clock', icon: 'preferences-system-time-symbolic', sizes: ['small', 'medium']},
    calendar: {name: 'Calendar', icon: 'x-office-calendar-symbolic', sizes: ['small', 'medium', 'large']},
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
    const date = text(card, '', 'notchfolk-widget-detail');
    const update = () => {
        const now = GLib.DateTime.new_now_local();
        const twelve = desktop.get_string('clock-format') === '12h';
        time.text = now.format(twelve ? '%-I:%M' : '%H:%M');
        date.text = [twelve ? now.format('%p') : '', now.format('%a, %d %b')].filter(Boolean).join(' · ');
    };
    card.connect('destroy', watchClock(update));
    update();
}

function calendar(card, size) {
    const heading = text(card, '', size === 'small' ? 'notchfolk-widget-value' : 'notchfolk-widget-title');
    const detail = size === 'large' ? null : text(card, '', 'notchfolk-widget-detail');
    const month = size === 'large' ? new MonthGrid({fill: true}) : null;
    if (month) {
        card.add_child(month.weekdays);
        card.add_child(month.grid);
    }
    let previousDay = '';
    const update = () => {
        const today = startOfDay(new Date());
        const now = GLib.DateTime.new_now_local();
        const day = now.format('%F');
        if (day === previousDay)
            return;
        previousDay = day;
        heading.text = size === 'small' ? now.format('%-d') : now.format('%B %Y');
        if (detail)
            detail.text = now.format(size === 'small' ? '%A, %b' : '%A, %-d %B');
        month?.render(new Date(today.getFullYear(), today.getMonth(), 1),
            {today, selected: null, busy: new Set(), rowHeight: 30});
    };
    card.connect('destroy', watchClock(update));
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
    const art = size === 'small' ? null : new Art({size: size === 'large' ? 140 : 46, radius: 12});
    let metadata = card;
    if (size === 'medium') {
        const header = new St.BoxLayout({style_class: 'notchfolk-widget-media-header'});
        metadata = new St.BoxLayout({...VERTICAL, x_expand: true});
        header.add_child(art);
        header.add_child(metadata);
        card.add_child(header);
    } else if (art) {
        card.add_child(art);
    }
    const title = text(metadata, '', 'notchfolk-widget-title');
    const artist = text(metadata, '', 'notchfolk-widget-detail');
    const controls = new St.BoxLayout({style_class: 'notchfolk-widget-transport'});
    card.add_child(controls);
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
    const devices = size === 'medium' ? text(card, '', 'notchfolk-widget-detail') : null;
    watchState(card, daemon, 'system', system => {
        const battery = system?.battery;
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

function usage(card, size, daemon, settings) {
    const rows = Array.from({length: size === 'large' ? 5 : size === 'medium' ? 2 : 1}, () => {
        const box = new St.BoxLayout({...VERTICAL});
        card.add_child(box);
        return [box, text(box, '', 'notchfolk-widget-title'), text(box, '', 'notchfolk-widget-detail')];
    });
    const update = state => {
        const providers = settings.get_boolean('usage-enabled')
            ? (state?.providers ?? []).filter(({id}) => {
                const key = USAGE_SWITCHES[providerOwn(id)];
                return !key || settings.get_boolean(key);
            }) : [];
        providers.sort((a, b) => PROVIDER_ORDER.indexOf(providerOwn(a.id)) -
            PROVIDER_ORDER.indexOf(providerOwn(b.id)));
        rows.forEach(([box, title, detail], index) => {
            const provider = providers[index];
            box.visible = index === 0 || Boolean(provider);
            title.text = provider ? [provider.name || provider.id, provider.plan].filter(Boolean).join(' · ') : '';
            title.visible = Boolean(provider);
            const busiest = provider?.windows?.filter(window => Number.isFinite(window.percent))
                .sort((a, b) => b.percent - a.percent)[0];
            const reset = busiest?.resets_at_ms > 0
                ? GLib.DateTime.new_from_unix_local(Math.floor(busiest.resets_at_ms / 1000)) : null;
            detail.text = busiest ? [`${Math.round(busiest.percent)}% used`, provider.note ? 'May be out of date' : null,
                busiest.label, size !== 'small' && reset ? `Resets ${reset.format('%x %H:%M')}` : null]
                .filter(Boolean).join(' · ') : provider?.empty || 'Usage unavailable';
        });
    };
    for (const key of new Set(['usage-enabled', ...Object.values(USAGE_SWITCHES)]))
        watch(card, settings, `changed::${key}`, () => update(daemon.state.usage));
    watchState(card, daemon, 'usage', update);
}

export function buildCard(type, size, {daemon, desktop, settings}) {
    const card = new St.BoxLayout({...VERTICAL, clip_to_allocation: true,
        accessible_name: TYPES[type].name, style_class: `notchfolk-desktop-widget ${type} ${size}`});
    text(card, TYPES[type].name.toUpperCase(), 'notchfolk-widget-kicker');
    try {
        switch (type) {
        case 'clock': clock(card, desktop); break;
        case 'calendar': calendar(card, size); break;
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
