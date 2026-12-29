// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {VERTICAL, iconSize, px} from '../compat.js';
import {fanReadings, metricFresh} from '../vitalsConfig.js';
import {icon, label} from '../widgets.js';
import {
    cpuTemperatureLevel,
    formatBytes,
    formatBytesOf,
    formatRate,
    loadLevel,
    metricAvailable,
    meterDuration,
    networkLevel,
    networkScale,
    pushHistory,
    storageLevel,
} from '../vitalsScale.js';
import {FanSection} from './fan.js';
import {Page} from './page.js';
import {VitalsGraph} from './vitalsGraph.js';

const EXTRA_HEIGHT = 106;
const DASHBOARD_WIDTH = 820;
const GRAPH_SPAN = 60000;
const SETTINGS_KEYS = [
    'vitals-cpu', 'vitals-gpu', 'vitals-memory', 'vitals-network', 'vitals-graphs', 'vitals-fan',
    'vitals-sample-seconds', 'vitals-temperature-unit',
];
const CARDS = {
    cpu: ['CPU', [0.42, 0.82, 0.98]],
    memory: ['Memory', null],
    gpu: ['GPU', [0.78, 0.85, 0.91]],
    network: ['Network', [0.42, 0.82, 0.98]],
};

const VitalsCard = GObject.registerClass(
class VitalsCard extends St.BoxLayout {
    _init(name, color) {
        super._init({...VERTICAL, style_class: 'notchfolk-vitals-card', x_expand: true, y_expand: true});
        this._unavailable = false;
        this._level = 0;
        this._detailLevel = null;
        this._load = null;
        this.add_child(label(name, 'notchfolk-vitals-card-name'));
        this._value = label('—', 'notchfolk-vitals-card-value');
        this.add_child(this._value);
        this._detail = label('Waiting for data', 'notchfolk-vitals-card-detail');
        this._detail.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        this.add_child(this._detail);
        if (color) {
            this._graph = new VitalsGraph(color);
            this._graph.y_align = Clutter.ActorAlign.END;
            this.add_child(this._graph);
        } else {
            const meter = new St.BoxLayout({...VERTICAL, y_expand: true, y_align: Clutter.ActorAlign.END});
            this._meter = new StorageMeter('memory');
            meter.add_child(this._meter);
            this._caption = label('', 'notchfolk-vitals-card-detail');
            this._caption.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            meter.add_child(this._caption);
            this.add_child(meter);
        }
    }

    setLevel(share, text, {detail = '', detailLevel = null, unavailable = false} = {}) {
        this._level = Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0;
        if (this._value.text !== text)
            this._value.text = text;
        if (this._detail.text !== detail)
            this._detail.text = detail;
        if (detailLevel !== this._detailLevel) {
            if (this._detailLevel)
                this._detail.remove_style_class_name(this._detailLevel);
            this._detailLevel = detailLevel;
            if (detailLevel)
                this._detail.add_style_class_name(detailLevel);
        }
        const load = unavailable ? null : loadLevel(this._level);
        if (load !== this._load) {
            if (this._load)
                this._value.remove_style_class_name(this._load);
            this._load = load;
            if (load && load !== 'calm')
                this._value.add_style_class_name(load);
        }
        if (unavailable === this._unavailable)
            return;
        this._unavailable = unavailable;
        if (unavailable)
            this.add_style_class_name('unavailable');
        else
            this.remove_style_class_name('unavailable');
    }

    plot(lines, shown) {
        if (this._graph) {
            this._graph.lines = lines;
            this._graph.visible = shown;
        }
    }

    showMemoryMeter(swap) {
        this._meter.level = this._level;
        this._caption.text = swap;
    }
});

const StorageMeter = GObject.registerClass({
    Properties: {
        progress: GObject.ParamSpec.double('progress', null, null,
            GObject.ParamFlags.READWRITE, 0, 1, 0),
    },
}, class StorageMeter extends St.Widget {
    _init(kind) {
        super._init({style_class: `notchfolk-vitals-bar-track ${kind}`, x_expand: true,
            y_align: Clutter.ActorAlign.CENTER});
        this._fill = new St.Widget({style_class: 'notchfolk-vitals-bar-fill'});
        this.add_child(this._fill);
        this._progress = 0;
        this._level = 0;
        this._load = 'calm';
        this._warn = kind === 'disk';
    }

    get progress() {
        return this._progress;
    }

    set progress(value) {
        this._progress = value;
        if (this._warn) {
            const load = storageLevel(value);
            if (load !== this._load) {
                this._fill.remove_style_class_name(this._load);
                this._fill.add_style_class_name(load);
                this._load = load;
            }
        }
        this.notify('progress');
        this.queue_relayout();
    }

    set level(value) {
        const level = Math.min(1, Math.max(0, value));
        if (Math.abs(level - this._level) < 0.001)
            return;
        this._level = level;
        this.remove_transition('progress');
        if (!this.mapped || !St.Settings.get().enable_animations) {
            this.progress = level;
            return;
        }
        this.ease_property('progress', level, {
            duration: meterDuration(this.progress, level), mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
    }

    vfunc_allocate(box) {
        this.set_allocation(box);
        const [width, height] = box.get_size();
        this._fill.allocate(Clutter.ActorBox.new(0, 0, Math.round(width * this.progress), height));
    }
});

export const VitalsPage = GObject.registerClass(
class VitalsPage extends Page {
    _init(daemon, settings, {height}) {
        super._init(daemon, {
            style_class: 'notchfolk-page notchfolk-vitals',
            layout_manager: new Clutter.BoxLayout({orientation: Clutter.Orientation.VERTICAL}),
            height,
        });
        this.name = 'vitals';
        this._settings = settings;
        this._latest = null;
        this._rows = {};
        this._history = this._emptyHistory();
        this._readSettings();
        this._build();
        this._syncRows();
        this._settingsChanged = settings.connect('changed', (_settings, key) => {
            if (!SETTINGS_KEYS.includes(key))
                return;
            const interval = this._interval;
            const graphs = this._graphs;
            this._readSettings();
            this._syncRows();
            if (!this._graphs || graphs !== this._graphs || interval !== this._interval)
                this._forget();
            this._refresh(false);
        });
        this.connect('destroy', () => settings.disconnect(this._settingsChanged));
        this.watch(['vitals'], () => this._refresh(true));
        this.watch(['system'], () => this._refresh(false));
        this._refresh(false);
        this.pageHeight = height + this.extraHeight;
    }

    _emptyHistory() {
        return {cpu: [], gpu: [], networkDown: [], networkUp: []};
    }

    _build() {
        const column = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-vitals-column', x_expand: true});
        this.add_child(column);
        column.add_child(this._buildHeader());
        this._list = new St.BoxLayout({style_class: 'notchfolk-vitals-cards', x_expand: true});
        this._list.layout_manager.homogeneous = true;
        for (const [name, [title, color]] of Object.entries(CARDS)) {
            const card = new VitalsCard(title, color);
            this._rows[name] = card;
            this._list.add_child(card);
        }
        this._emptyTitle = label('', 'notchfolk-vitals-empty-title');
        this._emptyHint = label('', 'notchfolk-vitals-empty-hint');
        this._emptyTitle.x_align = this._emptyHint.x_align = Clutter.ActorAlign.CENTER;
        this._empty = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-vitals-empty',
            x_expand: true, y_align: Clutter.ActorAlign.CENTER, visible: false});
        this._empty.add_child(this._emptyTitle);
        this._empty.add_child(this._emptyHint);
        const stack = new St.Widget({layout_manager: new Clutter.BinLayout(), x_expand: true});
        stack.add_child(this._list);
        stack.add_child(this._empty);
        column.add_child(stack);
        column.add_child(label('Storage & System Status', 'notchfolk-vitals-section-title'));
        const status = new St.BoxLayout({style_class: 'notchfolk-vitals-cards', x_expand: true});
        status.layout_manager.homogeneous = true;
        column.add_child(status);
        this._disk = this._storageCard('Disk', 'disk', status);
        this._swap = this._storageCard('Swap', 'swap', status);

        const cooling = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-vitals-card', x_expand: true});
        cooling.add_child(label('Cooling & Battery', 'notchfolk-vitals-card-name'));
        this._fan = new FanSection();
        cooling.add_child(this._fan);
        this._power = label('', 'notchfolk-vitals-card-detail');
        this._power.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        cooling.add_child(this._power);
        this._frequency = label('', 'notchfolk-vitals-card-detail');
        this._frequency.visible = false;
        cooling.add_child(this._frequency);
        status.add_child(cooling);
    }

    _buildHeader() {
        const header = new St.BoxLayout({style_class: 'notchfolk-vitals-header', x_expand: true});
        header.add_child(new St.Icon({gicon: icon('notchfolk-heartbeat'), icon_size: iconSize(18),
            style_class: 'notchfolk-vitals-header-icon'}));
        header.add_child(label('Vitals', 'notchfolk-vitals-title'));
        this._host = GLib.get_host_name();
        this._identity = label(this._host, 'notchfolk-vitals-chip notchfolk-vitals-identity',
            {x_expand: true, x_align: Clutter.ActorAlign.START});
        this._identity.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        header.add_child(this._identity);

        const summary = new St.BoxLayout({style_class: 'notchfolk-vitals-chip notchfolk-vitals-summary'});
        this._batteryIcon = new St.Icon({gicon: icon('notchfolk-battery-symbolic'), icon_size: iconSize(14),
            visible: false});
        this._summary = label('Load: —', 'notchfolk-vitals-chip-text');
        summary.add_child(this._batteryIcon);
        summary.add_child(this._summary);
        header.add_child(summary);
        return header;
    }

    _storageCard(name, kind, parent) {
        const box = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-vitals-card notchfolk-vitals-storage',
            x_expand: true});
        const heading = new St.BoxLayout({style_class: 'notchfolk-vitals-storage-line'});
        heading.add_child(label(name, 'notchfolk-vitals-card-name', {x_expand: true}));
        const detail = label('', 'notchfolk-vitals-card-detail');
        heading.add_child(detail);
        box.add_child(heading);

        const line = new St.BoxLayout({style_class: 'notchfolk-vitals-storage-line'});
        const value = label('—', 'notchfolk-vitals-card-value');
        const note = label('', 'notchfolk-vitals-card-detail');
        note.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        const meter = new StorageMeter(kind);
        line.add_child(value);
        if (kind === 'disk') {
            value.x_expand = true;
            line.add_child(note);
            box.add_child(line);
            box.add_child(meter);
        } else {
            line.add_child(meter);
            box.add_child(line);
            box.add_child(note);
        }
        parent.add_child(box);
        return {value, detail, meter, note};
    }

    _readSettings() {
        this._flags = {
            cpu: this._settings.get_boolean('vitals-cpu'),
            gpu: this._settings.get_boolean('vitals-gpu'),
            memory: this._settings.get_boolean('vitals-memory'),
            network: this._settings.get_boolean('vitals-network'),
        };
        this._graphs = this._settings.get_boolean('vitals-graphs');
        this._fanEnabled = this._settings.get_boolean('vitals-fan');
        const interval = this._settings.get_int('vitals-sample-seconds');
        this._interval = [1, 2, 5, 10].includes(interval) ? interval : 2;
        this._unit = this._settings.get_string('vitals-temperature-unit') === 'F' ? 'F' : 'C';
    }

    _syncRows() {
        for (const [name, row] of Object.entries(this._rows)) {
            row.visible = this._flags[name];
            this._plot(name);
        }
        const any = Object.values(this._flags).some(Boolean);
        this._list.visible = any;
        this._empty.visible = !any;
        this._emptyTitle.text = 'No metrics selected';
        this._emptyHint.text = 'Turn on CPU, memory, GPU or network in Settings → Pages → Vitals.';
        this.markCold();
    }

    get preferredWidth() {
        return px(DASHBOARD_WIDTH);
    }

    get extraHeight() {
        return EXTRA_HEIGHT + this._fan.extraHeight;
    }

    onActivate() {
        this._syncRows();
        this._refresh(false);
    }

    _forget() {
        this._history = this._emptyHistory();
        for (const name of Object.keys(this._rows))
            this._plot(name);
        this._fan.clearHistory();
    }

    _record(name, values, sample) {
        if (!sample || !this._graphs || !this.active || !this.visible || !this.mapped)
            return;
        const at = GLib.get_monotonic_time() / 1000;
        if (name === 'network') {
            this._history.networkDown = pushHistory(this._history.networkDown, values?.[0] ?? NaN, at, this._interval);
            this._history.networkUp = pushHistory(this._history.networkUp, values?.[1] ?? NaN, at, this._interval);
        } else {
            this._history[name] = pushHistory(this._history[name], values?.[0] ?? NaN, at, this._interval);
        }
        this._plot(name);
    }

    _plot(name) {
        const row = this._rows[name];
        if (!row || name === 'memory')
            return;
        const histories = name === 'network'
            ? [this._history.networkDown, this._history.networkUp]
            : [this._history[name]];
        const newest = Math.max(0, ...histories.map(history => history.at(-1)?.at ?? 0));
        const peak = name === 'network'
            ? networkScale(histories.flatMap(history => history.map(point => point.value)))
            : 1;
        const lines = histories.map(history => history.map(point => [
            1 - (newest - point.at) / GRAPH_SPAN,
            name === 'network' ? networkLevel(point.value, peak) : point.value,
        ]));
        row.plot(lines, this._graphs && this._flags[name]);
    }

    _updateFan(current, sample) {
        const fresh = this._fanEnabled && metricFresh(current, 'fan');
        const fans = this._fanEnabled ? fanReadings(current) : null;
        const record = sample && this._graphs && this.active && this.visible && this.mapped;
        const changed = this._fan.update(fans, {
            fresh, record, interval: this._interval, at: GLib.get_monotonic_time() / 1000, graphs: this._graphs,
        });
        if (!this._fanEnabled)
            this._fan.clearHistory();
        if (changed)
            this.emit('extra-height-changed');
    }

    _refresh(sample) {
        const vitals = this.daemon.state?.vitals;
        if (vitals)
            this._latest = vitals;
        const current = this._latest ?? {};
        this._updateFan(current, sample);
        if (!this.active)
            return;
        const celsius = current.temperature_c;
        const temperature = metricFresh(current, 'temperature') && Number.isFinite(celsius) && celsius > 0 ? celsius : null;
        const shownTemperature = temperature === null ? null
            : this._unit === 'F' ? temperature * 9 / 5 + 32 : temperature;
        const mhz = current.cpu_frequency_mhz;
        const frequency = metricFresh(current, 'cpu_frequency') && Number.isFinite(mhz) && mhz > 0
            ? `${(mhz / 1000).toFixed(2)} GHz` : '';
        const cpuDetail = [
            `${GLib.get_num_processors()} cores`,
            temperature === null ? '' : `${Math.round(shownTemperature)}°${this._unit}`,
            frequency,
        ].filter(Boolean).join(' · ');
        const heatLevel = temperature === null ? null : cpuTemperatureLevel(temperature);
        const cpuOK = metricFresh(current, 'cpu') && metricAvailable(current.cpu_available, current.cpu_percent);
        this._rows.cpu.setLevel(cpuOK ? current.cpu_percent / 100 : 0,
            cpuOK ? `${Math.round(current.cpu_percent)}%` : '—', {
                detail: cpuOK || temperature !== null || frequency ? cpuDetail : 'Not available',
                detailLevel: heatLevel,
                unavailable: !cpuOK,
            });
        this._record('cpu', cpuOK ? [current.cpu_percent / 100] : null, sample);

        const memoryTotal = current.memory_total_bytes;
        const memoryUsed = current.memory_used_bytes;
        const memoryOK = metricFresh(current, 'memory') && Number.isFinite(memoryTotal) && memoryTotal > 0 &&
            Number.isFinite(memoryUsed) && memoryUsed >= 0;
        const memoryShare = memoryOK ? memoryUsed / memoryTotal : 0;
        this._rows.memory.setLevel(memoryShare, memoryOK ? `${Math.round(memoryShare * 100)}%` : '—', {
            detail: memoryOK ? formatBytesOf(memoryUsed, memoryTotal) : 'Not available',
            unavailable: !memoryOK,
        });

        const gpuPercent = current.gpu_percent;
        const gpuMHz = current.gpu_frequency_mhz;
        const gpuOK = metricFresh(current, 'gpu') && Number.isFinite(gpuPercent);
        const gpuFrequency = metricFresh(current, 'gpu') && Number.isFinite(gpuMHz) && gpuMHz > 0;
        this._rows.gpu.setLevel(gpuOK ? gpuPercent / 100 : 0, gpuOK ? `${Math.round(gpuPercent)}%` : '—', {
            detail: [
                gpuOK ? (gpuPercent === 0 ? 'Idle' : 'Active') : 'Not available',
                gpuFrequency ? `${(gpuMHz / 1000).toFixed(2)} GHz` : '',
            ].filter(Boolean).join(' · '),
            unavailable: !gpuOK,
        });
        this._record('gpu', gpuOK ? [gpuPercent / 100] : null, sample);

        const system = this.daemon.state?.system;
        const connected = system?.network?.connected;
        const connection = connected === true ? 'Connected' : connected === false ? 'Disconnected' : '';
        const down = current.network_down_bytes_per_s;
        const up = current.network_up_bytes_per_s;
        const networkOK = metricFresh(current, 'network') && metricAvailable(current.network_available, down) &&
            metricAvailable(current.network_available, up);
        this._rows.network.setLevel(0, networkOK ? `↓ ${formatRate(down)}` : '—', {
            detail: [networkOK ? `↑ ${formatRate(up)}` : 'Not available', connection].filter(Boolean).join(' · '),
            unavailable: !networkOK,
        });
        this._record('network', networkOK ? [down, up] : null, sample);

        const diskOK = this._setStorage(this._disk, current.disk_used_bytes, current.disk_total_bytes,
            metricFresh(current, 'disk'));
        this._disk.note.text = diskOK
            ? `${formatBytes(Math.max(0, current.disk_total_bytes - current.disk_used_bytes))} free`
            : 'Not available';

        const swapFresh = metricFresh(current, 'swap');
        const swapOK = this._setStorage(this._swap, current.swap_used_bytes, current.swap_total_bytes, swapFresh);
        const noSwap = swapFresh && current.swap_total_bytes === 0;
        const swapStatus = noSwap ? 'No swap configured' : 'Swap unavailable';
        const processes = current.process_count;
        this._swap.note.text = metricFresh(current, 'processes') && Number.isFinite(processes)
            ? `${processes} processes` : '';
        if (!swapOK)
            this._swap.detail.text = swapStatus;
        this._rows.memory.showMemoryMeter(swapOK
            ? `Swap: ${this._swap.value.text} (${formatBytes(current.swap_used_bytes)})` : swapStatus);

        const loads = [current.load_1, current.load_5, current.load_15];
        const load = metricFresh(current, 'load') && loads.every(Number.isFinite)
            ? loads.map(value => value.toFixed(2)).join(' · ') : '—';
        const battery = system?.battery;
        const charge = Number.isFinite(battery?.percent)
            ? `${battery.percent}%${battery.charging ? ' charging' : ''}` : '';
        this._batteryIcon.visible = Boolean(charge);
        this._summary.text = charge ? `${charge} · Load: ${load}` : `Load: ${load}`;

        const uptime = current.uptime_seconds;
        const elapsed = metricFresh(current, 'uptime') && Number.isFinite(uptime) && uptime >= 0
            ? this._uptimeText(uptime) : '';
        this._identity.text = elapsed ? `${this._host} · Up ${elapsed}` : this._host;
        this._power.text = [
            `Uptime: ${elapsed || '—'}`,
            charge ? `Battery ${charge}` : 'No battery reading',
        ].join(' · ');
        this._frequency.text = `CPU frequency: ${frequency || '—'}`;
        this._frequency.visible = !this._flags.cpu;
        if (!sample)
            for (const name of Object.keys(this._rows))
                this._plot(name);
    }

    _setStorage(row, used, total, fresh = true) {
        const valid = fresh && Number.isFinite(total) && total > 0 && Number.isFinite(used) && used >= 0;
        const share = valid ? used / total : 0;
        row.meter.level = share;
        row.value.text = valid ? `${Math.round(share * 100)}%` : '—';
        row.detail.text = valid ? formatBytesOf(used, total) : '';
        return valid;
    }

    _uptimeText(seconds) {
        const days = Math.floor(seconds / 86400);
        const hours = Math.floor((seconds % 86400) / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        return `${days > 0 ? `${days}d ` : ''}${hours}h ${minutes}m`;
    }
});
