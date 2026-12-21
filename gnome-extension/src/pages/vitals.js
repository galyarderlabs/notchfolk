// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The Vitals page: the machine's own pulse, every vital on it at once. The page grows
// for its content as the Weather page does (the base height every page gets is too
// small for its numbers); the daemon samples every 2 s and the page fills:
// the two that change what you do next (the load and the temperature) big with the
// sparkline between them, the cores and the machine's own numbers (the GPU among
// them, when the machine has one that reports), the storage that fills slowly, the
// network as a minute's graph with its two rates, and the battery and uptime.
// Each new sample eases the storage meters to it and slides the network graph left
// by one point rather than teleporting; a row's figure stays bright with its detail
// (an amount, an arrow) dimmer beside it. The rules live in vitalsScale.js.

import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {VERTICAL, px} from '../compat.js';
import {LARGE_PAGE_HEIGHT, PAGE_HEIGHT} from '../expanded.js';
import {Page} from './page.js';
import {label} from '../widgets.js';
import {
    meterDuration, networkLevel, networkPeak, storageLevel,
    temperatureBand, temperatureColor, temperatureLevel,
} from '../vitalsScale.js';

/** How many samples a sparkline keeps: a minute at the daemon's 2 s. */
const SPARK_POINTS = 30;

/** How many samples the network graph keeps: a minute at the daemon's 2 s, its busiest setting the scale. */
const NET_POINTS = 30;

/** How long (ms) the network graph slides left when a new sample arrives. */
const NET_SLIDE_MS = 400;

/** How much taller than the base the page is: the base height cut off the footer, and the network graph
 * and the GPU row each need a row of their own on top of that. */
const EXTRA_HEIGHT = 90;

// A storage meter: the fill is the bar's share, amber from 75% and red from 90%. A new sample glides
// the fill to it (widgets.js LevelBar's pattern) instead of teleporting: the width is eased while on
// screen, set at once off screen or with animations off, and the warm/hot colour follows the travelling
// bar, not the target it is heading for. The fill's width stays the percent, as the page has always
// sized it; the levelling rule itself lives in vitalsScale.js.
const StorageMeter = GObject.registerClass(
class StorageMeter extends St.Widget {
    _init() {
        super._init({style_class: 'notchfolk-vitals-bar-track', x_expand: true});
        this._fill = new St.Widget({style_class: 'notchfolk-vitals-bar-fill', width: 0});
        this.add_child(this._fill);
        this._level = 0;
        this._load = null;
        // The colour follows the bar as it glides across the thresholds, not the target it is heading for.
        this._fill.connect('notify::width', () => this._syncLoad());
    }

    /** 0..1: glides there from wherever the fill is now. */
    set level(value) {
        const level = value || 0;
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

    /** The share on screen now: the easing fill's width as a share of its full hundred. */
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

/** A rate in bytes/s, as a human's own words. */
function rate(bytesPerSecond) {
    if (bytesPerSecond < 1024)
        return `${Math.round(bytesPerSecond)} B/s`;
    if (bytesPerSecond < 1024 * 1024)
        return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`;
    return `${(bytesPerSecond / 1024 / 1024).toFixed(1)} MB/s`;
}

/** A size in bytes, as a human's own words. */
function size(bytes) {
    if (bytes < 1024 ** 3)
        return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
    if (bytes < 1024 ** 4)
        return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
    return `${(bytes / 1024 ** 4).toFixed(1)} TB`;
}

/** A share of a whole, as a whole percent. */
function share(used, total) {
    return total > 0 ? Math.round(used / total * 100) : 0;
}

/** An uptime in seconds, as "2d 5h 34m". */
function uptimeText(seconds) {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${days > 0 ? `${days}d ` : ''}${hours}h ${minutes}m`;
}

// The network graph: a minute of download (a filled area) and upload (a dimmer line), both scaled to
// the window's busiest sample either way, newest at the right edge. Each new sample slides the line
// left by one point (the `shift` property, eased) instead of stepping it. Painted with Cairo on
// repaint, as the sparkline is; the scaling itself lives in vitalsScale.js.
const NetGraph = GObject.registerClass({
    Properties: {
        // How far (in samples) the series sits right of rest, gliding back to 0 as a new sample arrives.
        'shift': GObject.ParamSpec.double('shift', null, null, GObject.ParamFlags.READWRITE, 0, 1, 0),
    },
}, class NetGraph extends St.DrawingArea {
    _init() {
        super._init({
            style_class: 'notchfolk-vitals-netgraph',
            x_expand: true, y_align: Clutter.ActorAlign.CENTER,
        });
        /** The plotted rates, oldest first; the paint scales both series to one shared peak. */
        this._down = [];
        this._up = [];
        this._shift = 0;
        this.connect('repaint', area => this._paint(area));
    }

    get shift() {
        return this._shift;
    }

    set shift(value) {
        this._shift = value;
        this.notify('shift');
        this.queue_repaint();
    }

    /** Plots new `down`/`up` samples, sliding them in from one sample to the right (at once when there
     * is nothing yet, off screen, or animations are off). */
    setSeries(down, up) {
        const had = this._down.length > 0;
        this._down = down.slice();
        this._up = up.slice();
        this.remove_transition('shift');
        if (!had || !this.mapped || !St.Settings.get().enable_animations) {
            this._shift = 0;
            this.queue_repaint();
            return;
        }
        this._shift = 1;
        this.ease_property('shift', 0, {duration: NET_SLIDE_MS, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
    }

    _paint(area) {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        if (width <= 0 || height <= 0) {
            cr.$dispose();
            return;
        }
        const down = this._down.slice(-NET_POINTS);
        const up = this._up.slice(-NET_POINTS);
        const base = height - px(2);
        const top = px(2);
        // The zero line, so idle traffic reads as a flat line along the bottom, not an empty graph.
        cr.setSourceRGBA(1, 1, 1, 0.12);
        cr.setLineWidth(px(1));
        cr.moveTo(0, base - px(0.5));
        cr.lineTo(width, base - px(0.5));
        cr.stroke();
        if (down.length < 2) {
            cr.$dispose();
            return;
        }
        // One scale for both directions: the busiest sample in the window, either way.
        const peak = networkPeak([...down, ...up]);
        const count = down.length;
        const step = width / (NET_POINTS - 1);
        const head = base - top;
        // The shift slides the whole line in from one sample to the right, then eases it back to rest.
        const x = i => width - (count - 1 - i) * step + this._shift * step;
        const y = value => base - networkLevel(value, peak) * head;
        const line = points => {
            cr.moveTo(x(0), y(points[0]));
            for (let i = 1; i < points.length; i++)
                cr.lineTo(x(i), y(points[i]));
        };
        cr.setLineCap(1);
        cr.setLineJoin(1);
        cr.setLineWidth(px(1.5));
        // Download: the area under its line, then the line itself, in the page's warm gold.
        line(down);
        cr.lineTo(x(count - 1), base);
        cr.lineTo(x(0), base);
        cr.closePath();
        cr.setSourceRGBA(1, 0.81, 0.36, 0.18);
        cr.fill();
        line(down);
        cr.setSourceRGBA(1, 0.81, 0.36, 0.9);
        cr.stroke();
        // Upload: a dimmer line only, so the two stay told apart where they overlap.
        cr.setSourceRGBA(1, 1, 1, 0.5);
        line(up);
        cr.stroke();
        // A dot on each series' newest point: where it is now.
        cr.setSourceRGBA(1, 0.81, 0.36, 0.9);
        cr.arc(x(count - 1), y(down[count - 1]), px(1.8), 0, Math.PI * 2);
        cr.fill();
        cr.setSourceRGBA(1, 1, 1, 0.5);
        cr.arc(x(count - 1), y(up[count - 1]), px(1.8), 0, Math.PI * 2);
        cr.fill();
        cr.$dispose();
    }
});

export const VitalsPage = GObject.registerClass({
}, class VitalsPage extends Page {
    _init(daemon, settings, {height}) {
        super._init(daemon, {
            style_class: 'notchfolk-page notchfolk-vitals',
            layout_manager: new Clutter.BinLayout(),
            height,
        });
        this.name = 'vitals';
        // The growth fires at build time too, not only when Large toggles.
        this.onPageHeight(height);
        // Taller than the base: the footer was cut off at the base height.
        this.pageHeight = height + EXTRA_HEIGHT;
        this._settings = settings;
        this._cpuHistory = [];
        this._netHistory = {down: [], up: []};
        this._cores = [];
        this._coreSignature = '';

        const column = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-vitals-column',
            x_expand: true, y_align: Clutter.ActorAlign.CENTER});
        this.add_child(column);

        // ── The pulse: the load big left, the sparkline across, the temperature big right ──
        const pulse = new St.BoxLayout({style_class: 'notchfolk-vitals-pulse', x_expand: true});
        const loadFig = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-vitals-figure'});
        this._cpuValue = label('\u2014', 'notchfolk-vitals-figure-value');
        loadFig.add_child(this._cpuValue);
        loadFig.add_child(label('CPU load', 'notchfolk-vitals-figure-name'));
        pulse.add_child(loadFig);

        this._spark = new St.DrawingArea({style_class: 'notchfolk-vitals-spark', x_expand: true});
        this._spark.connect('repaint', area => this._paintSpark(area));
        pulse.add_child(this._spark);

        const heatFig = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-vitals-figure'});
        this._tempValue = label('\u2014', 'notchfolk-vitals-figure-value notchfolk-vitals-temp');
        heatFig.add_child(this._tempValue);
        this._tempNote = label('', 'notchfolk-vitals-figure-note');
        heatFig.add_child(this._tempNote);
        heatFig.add_child(label('Temperature', 'notchfolk-vitals-figure-name'));
        pulse.add_child(heatFig);
        column.add_child(pulse);

        // ── The cores and the machine's own numbers, one row each ──
        const coresRow = new St.BoxLayout({style_class: 'notchfolk-vitals-info-row', x_expand: true});
        coresRow.add_child(label('Cores', 'notchfolk-vitals-info-name'));
        // The bars sit right beside "Cores", not centred in the room left over: with `x_expand` they took all
        // of it and floated to the middle of the row, away from the word they belong to.
        this._coresBox = new St.BoxLayout({style_class: 'notchfolk-vitals-cores',
            x_align: Clutter.ActorAlign.START});
        coresRow.add_child(this._coresBox);
        this._freqNote = label('', 'notchfolk-vitals-info-value', {
            x_expand: true, x_align: Clutter.ActorAlign.END,
        });
        coresRow.add_child(this._freqNote);
        column.add_child(coresRow);

        const loadRow = new St.BoxLayout({style_class: 'notchfolk-vitals-info-row', x_expand: true});
        loadRow.add_child(label('Load', 'notchfolk-vitals-info-name'));
        this._loadNote = label('', 'notchfolk-vitals-info-value', {
            x_expand: true, x_align: Clutter.ActorAlign.END,
        });
        loadRow.add_child(this._loadNote);
        this._procNote = label('', 'notchfolk-vitals-info-proc');
        loadRow.add_child(this._procNote);
        column.add_child(loadRow);

        // ── The GPU, only when the machine has one that reports its use ──
        const gpuRow = new St.BoxLayout({style_class: 'notchfolk-vitals-info-row', x_expand: true});
        gpuRow.add_child(label('GPU', 'notchfolk-vitals-info-name'));
        this._gpuNote = label('', 'notchfolk-vitals-info-value', {
            x_expand: true, x_align: Clutter.ActorAlign.END,
        });
        gpuRow.add_child(this._gpuNote);
        this._gpuFreqNote = label('', 'notchfolk-vitals-info-proc');
        gpuRow.add_child(this._gpuFreqNote);
        this._gpuRow = gpuRow;
        column.add_child(gpuRow);

        // ── The storage that fills slowly, a row each ──
        column.add_child(new St.Widget({style_class: 'notchfolk-vitals-hairline'}));
        this._memBar = this._storageRow('Memory', column);
        this._swapBar = this._storageRow('Swap', column);
        this._diskBar = this._storageRow('Disk', column);

        // ── The network: a minute's graph, the two rates beside it ──
        column.add_child(new St.Widget({style_class: 'notchfolk-vitals-hairline'}));
        const netRow = new St.BoxLayout({style_class: 'notchfolk-vitals-info-row', x_expand: true});
        netRow.add_child(label('Net', 'notchfolk-vitals-info-name'));
        this._netGraph = new NetGraph();
        netRow.add_child(this._netGraph);
        // The rates as their own figures, the arrows a quieter detail beside them.
        this._netDown = label('', 'notchfolk-vitals-rate');
        this._netUp = label('', 'notchfolk-vitals-rate');
        const netValues = new St.BoxLayout({
            style_class: 'notchfolk-vitals-net-values', y_align: Clutter.ActorAlign.CENTER,
        });
        for (const actor of [label('\u2193', 'notchfolk-vitals-arrow'), this._netDown,
            label('\u2191', 'notchfolk-vitals-arrow'), this._netUp])
            netValues.add_child(actor);
        netRow.add_child(netValues);
        column.add_child(netRow);

        // ── The footer: the battery, the uptime ──
        const footer = new St.BoxLayout({style_class: 'notchfolk-vitals-footer', x_expand: true});
        this._battery = label('', 'notchfolk-vitals-footer-value');
        footer.add_child(this._battery);
        this._uptime = label('', 'notchfolk-vitals-footer-value');
        footer.add_child(this._uptime);
        column.add_child(footer);

        this._unit = settings.get_string('vitals-temperature-unit');
        this._unitChanged = settings.connect('changed::vitals-temperature-unit', () => {
            this._unit = settings.get_string('vitals-temperature-unit');
            this._refresh();
        });
        this.connect('destroy', () => settings.disconnect(this._unitChanged));
        this.watch(['vitals', 'system'], () => this._refresh());
        this._refresh();
    }
    /** The page grows above the base (the footer was cut off at it, and the network graph and the GPU row
     * need their own room); only the base heights (150, 210) trigger the growth, so it never loops. */
    onPageHeight(height) {
        if (height !== PAGE_HEIGHT && height !== LARGE_PAGE_HEIGHT)
            return;
        this.pageHeight = height + EXTRA_HEIGHT;
    }

    _storageRow(name, parent) {
        const box = new St.BoxLayout({style_class: 'notchfolk-vitals-storage', x_expand: true});
        box.add_child(label(name, 'notchfolk-vitals-storage-name'));
        const meter = new StorageMeter();
        box.add_child(meter);
        // The figure (the percent) split from its detail (the amounts), the detail dimmer beside it.
        const value = label('', 'notchfolk-vitals-storage-value');
        const detail = label('', 'notchfolk-vitals-detail');
        detail.visible = false;
        const values = new St.BoxLayout({
            style_class: 'notchfolk-vitals-values',
            x_align: Clutter.ActorAlign.END, y_align: Clutter.ActorAlign.CENTER,
        });
        values.add_child(value);
        values.add_child(detail);
        box.add_child(values);
        parent.add_child(box);
        return {value, detail, meter, box};
    }

    /** The sparkline: the last minute of CPU, a smooth line with a warm gradient under. */
    _paintSpark(area) {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        if (width <= 0 || height <= 0 || this._cpuHistory.length < 2) {
            cr.$dispose();
            return;
        }
        const points = this._cpuHistory.slice(-SPARK_POINTS);
        const x = i => width * i / (points.length - 1);
        const top = px(2);
        const bottom = height - px(2);
        // The scale is the CPU's own 0-100: an idle CPU reads as the quiet it is.
        const y = value => bottom - (bottom - top) * (value / 100);
        cr.setLineCap(1);
        cr.setLineJoin(1);
        const draw = () => {
            cr.moveTo(x(0), y(points[0]));
            for (let i = 1; i < points.length; i++)
                cr.lineTo(x(i), y(points[i]));
        };
        draw();
        cr.lineTo(x(points.length - 1), bottom);
        cr.lineTo(x(0), bottom);
        cr.closePath();
        const fill = new Cairo.LinearGradient(0, top, 0, bottom);
        fill.addColorStopRGBA(0, 1, 0.81, 0.36, 0.22);
        fill.addColorStopRGBA(1, 1, 0.81, 0.36, 0);
        cr.setSource(fill);
        cr.fill();
        draw();
        cr.setSourceRGBA(1, 0.81, 0.36, 0.9);
        cr.setLineWidth(1.5);
        cr.stroke();
        cr.$dispose();
    }

    /** One bar per core, made again only when the machine's core count changes. */
    _syncCores(cores) {
        const signature = cores.length.toString();
        if (signature !== this._coreSignature) {
            this._coreSignature = signature;
            this._coresBox.destroy_all_children();
            this._cores = cores.map(() => {
                const fill = new St.Widget({style_class: 'notchfolk-vitals-core-fill'});
                const track = new St.Widget({style_class: 'notchfolk-vitals-core-track'});
                track.add_child(fill);
                this._coresBox.add_child(track);
                return {fill, track};
            });
        }
        cores.forEach((usage, index) => {
            const core = this._cores[index];
            if (!core)
                return;
            const percent = Math.max(0, Math.min(100, Math.round(usage)));
            core.fill.height = Math.max(1, Math.round(percent / 100 * 18));
            core.fill.style = percent >= 85 ? 'background-color: #ff6961;' : null;
            core.track.tooltip_text = `Core ${index}: ${percent}%`;
        });
    }

    _refresh() {
        const vitals = this.daemon.state?.vitals;
        if (!vitals)
            return;

        this._cpuValue.text = `${Math.round(vitals.cpu_percent)}%`;
        this._cpuHistory.push(vitals.cpu_percent);
        if (this._cpuHistory.length > SPARK_POINTS)
            this._cpuHistory.shift();
        this._spark.queue_repaint();

        const celsius = vitals.temperature_c;
        const unit = this._unit === 'F' ? 'F' : 'C';
        const shown = unit === 'F' ? celsius * 9 / 5 + 32 : celsius;
        const level = temperatureLevel(celsius);
        const color = celsius > 0 ? temperatureColor(level) : null;
        this._tempValue.text = celsius > 0 ? `${Math.round(shown)}\u00b0${unit}` : '\u2014';
        this._tempValue.style = color ? `color: ${color};` : null;
        this._tempNote.text = temperatureBand(level);
        this._tempNote.style = color ? `color: ${color};` : null;

        this._syncCores(vitals.cpu_cores ?? []);
        this._freqNote.text = vitals.cpu_frequency_mhz > 0
            ? `${(vitals.cpu_frequency_mhz / 1000).toFixed(2)} GHz` : '\u2014';
        this._loadNote.text = `${(vitals.load_1 ?? 0).toFixed(2)} \u00b7 ${(vitals.load_5 ?? 0).toFixed(2)} \u00b7 ${(vitals.load_15 ?? 0).toFixed(2)}`;
                this._procNote.text = ` \u00b7 ${vitals.process_count ?? 0} proc`;

        // The GPU row only exists when the daemon found a card that reports its use; a daemon that does not
        // know the fields yet (null or absent) leaves it hidden. The share and the frequency are shown
        // independently, so a card that reports only one of them still shows it.
        const gpuPercent = vitals.gpu_percent;
        const gpuMhz = vitals.gpu_frequency_mhz;
        const hasPercent = typeof gpuPercent === 'number';
        const hasMhz = typeof gpuMhz === 'number' && gpuMhz > 0;
        this._gpuRow.visible = hasPercent || hasMhz;
        this._gpuNote.text = hasPercent ? `${Math.round(gpuPercent)}%` : '\u2014';
        this._gpuFreqNote.text = hasMhz ? ` \u00b7 ${(gpuMhz / 1000).toFixed(2)} GHz` : '';

        this._setRow(this._memBar, vitals.memory_used_bytes, vitals.memory_total_bytes);
        this._setRow(this._swapBar, vitals.swap_used_bytes, vitals.swap_total_bytes);
        this._swapBar.box.visible = vitals.swap_total_bytes > 0;
        this._setRow(this._diskBar, vitals.disk_used_bytes, vitals.disk_total_bytes);

        const netDown = vitals.network_down_bytes_per_s ?? 0;
        const netUp = vitals.network_up_bytes_per_s ?? 0;
        this._netHistory.down.push(netDown);
        this._netHistory.up.push(netUp);
        if (this._netHistory.down.length > NET_POINTS)
            this._netHistory.down.shift();
        if (this._netHistory.up.length > NET_POINTS)
            this._netHistory.up.shift();
        this._netGraph.setSeries(this._netHistory.down, this._netHistory.up);
        this._netDown.text = rate(netDown);
        this._netUp.text = rate(netUp);
        const battery = this.daemon.state?.system?.battery;
        this._battery.text = battery
            ? `${battery.charging ? '\u26a1 ' : ''}${battery.percent}%` : '';
        this._battery.visible = Boolean(battery);
        this._uptime.text = `Up ${uptimeText(vitals.uptime_seconds ?? 0)}`;
    }

    /** One storage row: the figure (the percent), its detail (the amounts), and the meter's glide to the
     * share. The bar's warm/hot colour follows the fill as it travels (see StorageMeter). */
    _setRow(row, used, total) {
        const percent = share(used, total);
        row.meter.level = percent / 100;
        row.value.text = total > 0 ? `${percent}%` : '\u2014';
        row.detail.text = total > 0 ? `${size(used)} / ${size(total)}` : '';
        row.detail.visible = total > 0;
    }
});
