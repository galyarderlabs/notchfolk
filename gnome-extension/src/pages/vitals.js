// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {VERTICAL, px} from '../compat.js';
import {LARGE_PAGE_HEIGHT, PAGE_HEIGHT} from '../expanded.js';
import * as Theme from '../theme.js';
import {metricFresh} from '../vitalsConfig.js';
import {label} from '../widgets.js';
import {
    cpuTemperatureLevel,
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
import {Page} from './page.js';

const EXTRA_HEIGHT = 90;
const GRAPH_SPAN = 60000;
const SETTINGS_KEYS = [
    'vitals-cpu', 'vitals-gpu', 'vitals-memory', 'vitals-network', 'vitals-graphs',
    'vitals-sample-seconds', 'vitals-temperature-unit',
];
const CARDS = {
    cpu: ['CPU', [0.04, 0.52, 1]],
    memory: ['Memory', [0.19, 0.82, 0.35]],
    gpu: ['GPU', [0.75, 0.35, 0.95]],
    network: ['Network', [1, 0.62, 0.04]],
};

const Graph = GObject.registerClass(
class Graph extends St.DrawingArea {
    _init(color) {
        super._init({style_class: 'notchfolk-vitals-card-graph', x_expand: true, y_expand: true});
        this._color = color;
        this._lines = [];
        this._key = '';
        this.connect('repaint', area => this._paint(area));
    }

    set lines(lines) {
        const key = JSON.stringify(lines);
        if (key === this._key)
            return;
        this._key = key;
        this._lines = lines;
        this.queue_repaint();
    }

    _paint(area) {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        if (width > 0 && height > 0) {
            const [red, green, blue] = Theme.translucent() ? [1, 1, 1] : this._color;
            const rgba = alpha => cr.setSourceRGBA(red, green, blue, alpha);
            const line = px(1.5);
            const base = height - line;
            const head = base - line;
            const pointsOf = points => points.map(([x, share]) => [
                line + x * (width - 2 * line),
                base - Math.min(1, Math.max(0, share)) * head,
            ]);
            const pathOf = points => {
                cr.moveTo(points[0][0], points[0][1]);
                for (const [x, y] of points.slice(1))
                    cr.lineTo(x, y);
            };
            cr.setLineCap(1);
            cr.setLineJoin(1);
            cr.setLineWidth(line);
            const [first, second] = this._lines.map(pointsOf);
            if (first?.length > 1) {
                pathOf(first);
                cr.lineTo(first.at(-1)[0], base);
                cr.lineTo(first[0][0], base);
                cr.closePath();
                rgba(0.16);
                cr.fill();
                pathOf(first);
                rgba(0.95);
                cr.stroke();
            } else {
                rgba(0.25);
                cr.moveTo(line, base);
                cr.lineTo(width - line, base);
                cr.stroke();
            }
            if (second?.length > 1) {
                pathOf(second);
                rgba(0.5);
                cr.stroke();
            }
        }
        cr.$dispose();
    }
});

const VitalsCard = GObject.registerClass(
class VitalsCard extends St.BoxLayout {
    _init(name, color) {
        super._init({...VERTICAL, style_class: 'notchfolk-vitals-card', x_expand: true, y_expand: true});
        this._unavailable = false;
        this._level = 0;
        this._detailLevel = null;
        this._load = null;
        this.live = false;
        this.add_child(label(name, 'notchfolk-vitals-card-name'));
        this._value = label('—', 'notchfolk-vitals-card-value');
        this.add_child(this._value);
        this._detail = label('', 'notchfolk-vitals-card-detail');
        this.add_child(this._detail);
        this._graph = new Graph(color);
        this.add_child(this._graph);
    }

    setLevel(share, text, {detail = '', detailLevel = null, unavailable = false} = {}) {
        this._level = Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0;
        this.live = !unavailable;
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
        this._graph.lines = lines;
        this._graph.visible = shown;
    }

    get reading() {
        return {share: this._level, text: this._value.text, unavailable: this._unavailable};
    }
});

const StorageMeter = GObject.registerClass(
class StorageMeter extends St.Widget {
    _init() {
        super._init({style_class: 'notchfolk-vitals-bar-track', x_expand: true});
        this._fill = new St.Widget({style_class: 'notchfolk-vitals-bar-fill', width: 0});
        this.add_child(this._fill);
        this._level = 0;
        this._load = null;
        this._fill.connect('notify::width', () => this._syncLoad());
    }

    set level(value) {
        const level = Math.min(1, Math.max(0, value || 0));
        if (Math.abs(level - this._level) < 0.001)
            return;
        const from = this._displayed();
        this._level = level;
        const target = Math.round(level * 100);
        this._fill.remove_transition('width');
        if (!this.mapped || !St.Settings.get().enable_animations || target === this._fill.width) {
            this._fill.width = target;
            this._syncLoad();
            return;
        }
        this._fill.ease({
            width: target, duration: meterDuration(from, level), mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
        this._syncLoad();
    }

    _displayed() {
        return this._fill.width / 100;
    }

    _syncLoad() {
        const load = storageLevel(this._displayed());
        if (load === this._load)
            return;
        this._load = load;
        this._fill.style = load === 'hot' ? 'background-color: #ff6961;'
            : load === 'warm' ? 'background-color: #ffb748;' : null;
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
        this.onPageHeight(height);
        this.pageHeight = height + EXTRA_HEIGHT;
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
    }

    _emptyHistory() {
        return {cpu: [], memory: [], gpu: [], networkDown: [], networkUp: []};
    }

    _build() {
        const column = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-vitals-column', x_expand: true});
        this.add_child(column);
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
        column.add_child(label('More', 'notchfolk-vitals-more-title'));
        this._disk = this._storageRow('Disk', column);
        this._swap = this._storageRow('Swap', column);
        this._load = this._infoRow('Load', column);
        this._frequency = this._infoRow('CPU frequency', column);
        const footer = new St.BoxLayout({style_class: 'notchfolk-vitals-footer', x_expand: true});
        this._battery = label('', 'notchfolk-vitals-footer-value');
        this._uptime = label('', 'notchfolk-vitals-footer-value');
        footer.add_child(this._battery);
        footer.add_child(this._uptime);
        column.add_child(footer);
    }

    _storageRow(name, parent) {
        const box = new St.BoxLayout({style_class: 'notchfolk-vitals-storage', x_expand: true});
        box.add_child(label(name, 'notchfolk-vitals-storage-name'));
        const meter = new StorageMeter();
        box.add_child(meter);
        const value = label('', 'notchfolk-vitals-storage-value');
        const detail = label('', 'notchfolk-vitals-detail');
        const values = new St.BoxLayout({style_class: 'notchfolk-vitals-values',
            x_align: Clutter.ActorAlign.END, y_align: Clutter.ActorAlign.CENTER});
        values.add_child(value);
        values.add_child(detail);
        box.add_child(values);
        parent.add_child(box);
        return {box, value, detail, meter};
    }

    _infoRow(name, parent) {
        const box = new St.BoxLayout({style_class: 'notchfolk-vitals-info-row', x_expand: true});
        box.add_child(label(name, 'notchfolk-vitals-info-name'));
        const value = label('', 'notchfolk-vitals-info-value', {
            x_expand: true, x_align: Clutter.ActorAlign.END,
        });
        box.add_child(value);
        parent.add_child(box);
        return {box, value};
    }

    _readSettings() {
        this._flags = {
            cpu: this._settings.get_boolean('vitals-cpu'),
            gpu: this._settings.get_boolean('vitals-gpu'),
            memory: this._settings.get_boolean('vitals-memory'),
            network: this._settings.get_boolean('vitals-network'),
        };
        this._graphs = this._settings.get_boolean('vitals-graphs');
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

    onPageHeight(height) {
        if (height !== PAGE_HEIGHT && height !== LARGE_PAGE_HEIGHT)
            return;
        this.pageHeight = height + EXTRA_HEIGHT;
    }

    onActivate() {
        this._syncRows();
        this._refresh(false);
    }

    _forget() {
        this._history = this._emptyHistory();
        for (const name of Object.keys(this._rows))
            this._plot(name);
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
        if (!row)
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

    _refresh(sample) {
        const vitals = this.daemon.state?.vitals;
        if (vitals)
            this._latest = vitals;
        if (!this.active || !this._latest)
            return;
        const current = this._latest;
        const celsius = current.temperature_c;
        const temperature = metricFresh(current, 'temperature') && Number.isFinite(celsius) && celsius > 0 ? celsius : null;
        const shownTemperature = temperature === null ? null
            : this._unit === 'F' ? temperature * 9 / 5 + 32 : temperature;
        const heat = `${GLib.get_num_processors()} cores${temperature === null ? '' : ` · ${Math.round(shownTemperature)}°${this._unit}`}`;
        const heatLevel = temperature === null ? null : cpuTemperatureLevel(temperature);
        const cpuOK = metricFresh(current, 'cpu') && metricAvailable(current.cpu_available, current.cpu_percent);
        this._rows.cpu.setLevel(cpuOK ? current.cpu_percent / 100 : 0,
            cpuOK ? `${Math.round(current.cpu_percent)}%` : '—', {
                detail: cpuOK || temperature !== null ? heat : 'Not available',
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
            detail: memoryOK ? formatBytesOf(memoryUsed, memoryTotal).replace(' / ', ' of ') : 'Not available',
            unavailable: !memoryOK,
        });
        this._record('memory', memoryOK ? [memoryShare] : null, sample);

        const gpuPercent = current.gpu_percent;
        const gpuMHz = current.gpu_frequency_mhz;
        const gpuOK = metricFresh(current, 'gpu') && Number.isFinite(gpuPercent);
        const gpuFrequency = metricFresh(current, 'gpu') && Number.isFinite(gpuMHz) && gpuMHz > 0;
        this._rows.gpu.setLevel(gpuOK ? gpuPercent / 100 : 0, gpuOK ? `${Math.round(gpuPercent)}%` : '—', {
            detail: gpuFrequency ? `${(gpuMHz / 1000).toFixed(2)} GHz` : gpuOK ? '' : 'Not available',
            unavailable: !gpuOK,
        });
        this._record('gpu', gpuOK ? [gpuPercent / 100] : null, sample);

        const down = current.network_down_bytes_per_s;
        const up = current.network_up_bytes_per_s;
        const networkOK = metricFresh(current, 'network') && metricAvailable(current.network_available, down) &&
            metricAvailable(current.network_available, up);
        this._rows.network.setLevel(0, networkOK ? `↓ ${formatRate(down)}` : '—', {
            detail: networkOK ? `↑ ${formatRate(up)}` : 'Not available',
            unavailable: !networkOK,
        });
        this._record('network', networkOK ? [down, up] : null, sample);

        this._setStorage(this._disk, current.disk_used_bytes, current.disk_total_bytes, metricFresh(current, 'disk'));
        this._setStorage(this._swap, current.swap_used_bytes, current.swap_total_bytes, metricFresh(current, 'swap'));
        this._swap.box.visible = metricFresh(current, 'swap') &&
            Number.isFinite(current.swap_total_bytes) && current.swap_total_bytes > 0;
        const loads = [current.load_1, current.load_5, current.load_15];
        const processes = current.process_count;
        this._load.value.text = metricFresh(current, 'load') && metricFresh(current, 'processes') &&
            loads.every(Number.isFinite) && Number.isFinite(processes)
            ? `${loads.map(load => load.toFixed(2)).join(' · ')} · ${processes} proc` : '—';
        const mhz = current.cpu_frequency_mhz;
        this._frequency.value.text = metricFresh(current, 'cpu_frequency') && Number.isFinite(mhz) && mhz > 0
            ? `${(mhz / 1000).toFixed(2)} GHz` : '—';
        const battery = this.daemon.state?.system?.battery;
        this._battery.text = battery ? `${battery.charging ? '⚡ ' : ''}${battery.percent}%` : '';
        this._battery.visible = Boolean(battery);
        const uptime = current.uptime_seconds;
        this._uptime.text = metricFresh(current, 'uptime') && Number.isFinite(uptime) && uptime >= 0
            ? `Up ${this._uptimeText(uptime)}` : '—';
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
        row.detail.visible = valid;
    }

    _uptimeText(seconds) {
        const days = Math.floor(seconds / 86400);
        const hours = Math.floor((seconds % 86400) / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        return `${days > 0 ? `${days}d ` : ''}${hours}h ${minutes}m`;
    }
});
