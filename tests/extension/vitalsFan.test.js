// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import * as Scale from '../../gnome-extension/src/vitalsScale.js';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');

function method(source, signature, from = 0) {
    const start = source.indexOf(signature, from);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

test('Fan section is a compact More row with inline shared graph and no timer', () => {
    const fan = read('src/pages/fan.js');
    const graph = read('src/pages/vitalsGraph.js');
    const page = read('src/pages/vitals.js');
    assert.ok(fan.includes('export const FanSection = GObject.registerClass('));
    assert.ok(fan.includes('const FAN_ROW_HEIGHT = 24;'));
    assert.ok(fan.includes('const MAX_VISIBLE_FANS = 3;'));
    assert.ok(fan.includes('this._scroll.height = px(height);'));
    assert.ok(fan.includes('new VitalsGraph([0.19, 0.82, 0.35])'));
    assert.ok(!fan.includes("from './vitals.js'"));
    assert.doesNotMatch(fan, /setTimeout|setInterval/);
    assert.ok(graph.includes('export const VitalsGraph = GObject.registerClass('));
    assert.ok(graph.includes("style_class: 'notchfolk-vitals-card-graph'"));
    assert.ok(page.includes("import {VitalsGraph} from './vitalsGraph.js';"));
    assert.ok(page.includes("import {FanSection} from './fan.js';"));
    assert.ok(!page.includes('class Graph extends'));

    const css = read('stylesheet.css');
    assert.ok(css.includes('.notchfolk-vitals-fans {'));
    assert.ok(css.includes('.notchfolk-vitals-fans-scroll {'));
    assert.ok(css.includes('.notchfolk-vitals-fan .notchfolk-vitals-card-graph { width: 72px; height: 14px; margin-top: 0; }'));
    assert.ok(css.includes('.notchfolk-page.notchfolk-large .notchfolk-vitals-fan-label'));
    assert.ok(css.includes('#notchfolkIsland.notchfolk-translucent .notchfolk-vitals-fan'));
});

test('Vitals page and controller wire fan freshness, height, Settings, and visible-only recording', () => {
    const page = read('src/pages/vitals.js');
    assert.ok(page.includes('this._fan = new FanSection();'));
    assert.ok(page.indexOf('this._frequency =') < page.indexOf('this._fan = new FanSection();'));
    assert.ok(page.indexOf('this._fan = new FanSection();') < page.indexOf('column.add_child(footer);'));
    assert.ok(page.includes('return EXTRA_HEIGHT + this._fan.extraHeight;'));
    assert.ok(page.includes('this.pageHeight = height + this.extraHeight;'));
    assert.ok(!page.includes('onPageHeight(height)'));
    assert.ok(page.includes('fanReadings(current)'));
    assert.ok(page.includes("metricFresh(current, 'fan')"));
    assert.ok(page.includes('const record = sample && this._graphs && this.active && this.visible && this.mapped;'));
    assert.ok(page.includes('this._fan.clearHistory();'));
    assert.ok(page.includes("this.emit('extra-height-changed');"));
    assert.ok(page.includes("this._settings.get_boolean('vitals-fan')"));

    const controller = read('src/controller.js');
    assert.ok(controller.includes("const fan = this._settings.get_boolean('vitals-fan');"));
    assert.ok(!controller.includes('const fan = false;'));
    const prefs = read('prefs.js');
    assert.ok(prefs.includes("switchRow(settings, 'vitals-fan', 'Fans'"));
    assert.match(prefs, /Read-only RPM/);
    const home = read('src/pages/home.js');
    assert.ok(!home.includes('FanSection'));
    assert.ok(!home.includes('fanReadings'));
});

test('Fan rows distinguish zero from unavailable and record only fresh valid samples', () => {
    const source = read('src/pages/fan.js');
    const update = runInNewContext(`({${method(source,
        'update(fan, {fresh, record, interval, at, graphs}) {', source.indexOf('class FanRow'))}}).update`, {
        pushHistory: Scale.pushHistory,
        fanGraphLines: Scale.fanGraphLines,
        formatFanRpm: Scale.formatFanRpm,
    });
    const row = {
        id: 'hwmon0-fan1', history: [], _label: {text: ''}, _value: {text: ''},
        _graph: {visible: false, lines: []}, accessible_name: '',
    };
    update.call(row, {label: ' CPU fan ', rpm: 0},
        {fresh: true, record: true, interval: 2, at: 1000, graphs: true});
    assert.equal(row._label.text, 'CPU fan');
    assert.equal(row._value.text, '0 RPM');
    assert.equal(row.accessible_name, 'CPU fan 0 RPM');
    assert.equal(row._graph.visible, true);
    assert.equal(row.history.length, 1);
    assert.equal(row.history[0].at, 1000);
    assert.equal(row.history[0].value, 0);

    const history = row.history;
    update.call(row, {label: 'CPU fan', rpm: 1200},
        {fresh: true, record: false, interval: 2, at: 999999, graphs: false});
    assert.strictEqual(row.history, history, 'record=false appended or pruned history');
    assert.equal(row._value.text, '1200 RPM');
    assert.equal(row._graph.visible, false);
    update.call(row, {label: 'CPU fan', rpm: 1200},
        {fresh: false, record: true, interval: 2, at: 1000, graphs: true});
    assert.equal(row._value.text, 'Not available');
    assert.equal(row.history.length, 1);
    assert.equal(row.history[0].value, 0);
    update.call(row, {label: 'CPU fan', rpm: 0},
        {fresh: true, record: true, interval: 2, at: 62000, graphs: true});
    assert.equal(row.history.length, 1);
    assert.equal(row.history[0].at, 62000);
    assert.equal(row.history[0].value, 0);
});

test('Fan section keeps independent stable IDs, reorders rows, and hides absent or empty data', () => {
    const source = read('src/pages/fan.js');
    class FakeRow {
        constructor(id) {
            this.id = id;
            this.history = [];
            this.destroyed = false;
        }
        update(fan, options) {
            this.fan = fan;
            this.options = options;
            if (options.record && Number.isInteger(fan.rpm) && fan.rpm >= 0)
                this.history.push(fan.rpm);
        }
        clearHistory() {
            this.history = [];
        }
        destroy() {
            this.destroyed = true;
        }
    }
    const start = source.indexOf('class FanSection');
    const context = {FanRow: FakeRow, FAN_ROW_HEIGHT: 24, FAN_ROW_GAP: 4, MAX_VISIBLE_FANS: 3, px: n => n};
    const update = runInNewContext(`({${method(source,
        'update(fans, {fresh, record, interval, at, graphs}) {', start)}}).update`, context);
    const clearHistory = runInNewContext(`({${method(source, 'clearHistory() {', start)}}).clearHistory`, context);
    const order = [];
    const section = {
        _rows: new Map(),
        _scroll: {height: 0},
        extraHeight: 0,
        _list: {
            add_child(row) {
                if (!order.includes(row.id))
                    order.push(row.id);
            },
            set_child_at_index(row, index) {
                const current = order.indexOf(row.id);
                if (current >= 0)
                    order.splice(current, 1);
                order.splice(index, 0, row.id);
            },
        },
        visible: false,
    };
    const options = {fresh: true, record: true, interval: 2, at: 1000, graphs: true};
    const changed = update.call(section, [
        {id: 'hwmon1-fan1', label: 'GPU fan', rpm: null},
        {id: 'hwmon0-fan1', label: 'CPU fan', rpm: 0},
    ], options);
    assert.equal(changed, true);
    assert.equal(section.visible, true, 'a known null-RPM fan still has a row');
    assert.equal(section._scroll.height, 52);
    assert.equal(section.extraHeight, 56);
    assert.deepEqual([...section._rows.keys()], ['hwmon1-fan1', 'hwmon0-fan1']);
    assert.deepEqual(section._rows.get('hwmon0-fan1').history, [0]);
    assert.deepEqual(section._rows.get('hwmon1-fan1').history, []);
    const cpu = section._rows.get('hwmon0-fan1');
    const gpu = section._rows.get('hwmon1-fan1');

    const reordered = update.call(section, [
        {id: 'hwmon0-fan1', label: 'CPU fan', rpm: 0},
        {id: 'hwmon1-fan1', label: 'GPU fan', rpm: null},
    ], {...options, record: false, at: 999999});
    assert.equal(reordered, true);
    assert.strictEqual(section._rows.get('hwmon0-fan1'), cpu);
    assert.strictEqual(section._rows.get('hwmon1-fan1'), gpu);
    assert.deepEqual(order, ['hwmon0-fan1', 'hwmon1-fan1']);
    assert.deepEqual(cpu.history, [0]);
    assert.equal(update.call(section, [
        {id: 'hwmon0-fan1', label: 'CPU fan', rpm: 0},
        {id: 'hwmon1-fan1', label: 'GPU fan', rpm: null},
    ], {...options, record: false}), false);
    clearHistory.call(section);
    assert.deepEqual(cpu.history, []);
    assert.deepEqual(gpu.history, []);

    assert.equal(update.call(section, [], {...options, record: false}), true);
    assert.equal(section.visible, false);
    assert.equal(section._rows.size, 0);
    assert.equal(cpu.destroyed, true);
    assert.equal(gpu.destroyed, true);
    assert.equal(section.extraHeight, 0);
    assert.equal(section._scroll.height, 0);
    assert.equal(update.call(section, null, {...options, record: false}), false);

    const many = Array.from({length: 5}, (_, index) => ({id: `fan-${index}`, rpm: 1200}));
    assert.equal(update.call(section, many.slice(0, 1), options), true);
    assert.equal(section._scroll.height, 24);
    assert.equal(section.extraHeight, 28);
    assert.equal(update.call(section, many, options), true);
    assert.equal(section._rows.size, 5, 'overflow fans remain accessible in the scroller');
    assert.equal(section._scroll.height, 80);
    assert.equal(section.extraHeight, 84);
    assert.equal(update.call(section, many.slice(0, 1), options), true);
    assert.equal(section.extraHeight, 28, 'height shrinks when fans disappear');
});
