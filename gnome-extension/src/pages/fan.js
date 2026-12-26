// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {VERTICAL, px} from '../compat.js';
import {fanGraphLines, formatFanRpm, pushHistory} from '../vitalsScale.js';
import {label} from '../widgets.js';
import {VitalsGraph} from './vitalsGraph.js';

const FanRow = GObject.registerClass(
class FanRow extends St.BoxLayout {
    _init(id) {
        super._init({...VERTICAL, style_class: 'notchfolk-vitals-fan',
            x_expand: true, height: px(58)});
        this.id = id;
        this.history = [];
        const head = new St.BoxLayout({style_class: 'notchfolk-vitals-fan-head', x_expand: true});
        this._label = label(id, 'notchfolk-vitals-fan-label', {x_expand: true});
        this._label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        this._value = label('Not available', 'notchfolk-vitals-fan-value');
        head.add_child(this._label);
        head.add_child(this._value);
        this._graph = new VitalsGraph([0.19, 0.82, 0.35]);
        this._graph.visible = false;
        this.add_child(head);
        this.add_child(this._graph);
    }

    update(fan, {fresh, record, interval, at, graphs}) {
        const rpm = fresh && Number.isInteger(fan.rpm) && fan.rpm >= 0 ? fan.rpm : null;
        const text = typeof fan.label === 'string' && fan.label.trim() ? fan.label.trim() : this.id;
        this._label.text = text;
        this._value.text = formatFanRpm(rpm);
        this.accessible_name = `${text} ${this._value.text}`;
        if (record)
            this.history = pushHistory(this.history, rpm ?? NaN, at, interval);
        const newest = this.history.at(-1)?.at ?? at;
        this._graph.lines = [fanGraphLines(this.history, newest)];
        this._graph.visible = graphs;
    }

    clearHistory() {
        this.history = [];
        this._graph.lines = [[]];
    }
});

export const FanSection = GObject.registerClass(
class FanSection extends St.BoxLayout {
    _init() {
        super._init({...VERTICAL, style_class: 'notchfolk-vitals-fans',
            x_expand: true, height: px(170), visible: false});
        this._rows = new Map();
        this._order = '';
        this.add_child(label('Fans', 'notchfolk-vitals-fans-title'));
        this._scroll = new St.ScrollView({
            style_class: 'notchfolk-vitals-fans-scroll',
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            x_expand: true,
            height: px(132),
        });
        this._list = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-vitals-fans-list',
            x_expand: true});
        this._scroll.set_child(this._list);
        this.add_child(this._scroll);
    }

    update(fans, {fresh, record, interval, at, graphs}) {
        const seen = new Set();
        const known = (Array.isArray(fans) ? fans : []).filter(fan => {
            if (!fan || typeof fan.id !== 'string' || !fan.id || seen.has(fan.id))
                return false;
            seen.add(fan.id);
            return true;
        });
        const before = this._order ?? [...this._rows.keys()].join('\n');
        for (const [id, row] of this._rows) {
            if (!seen.has(id)) {
                row.destroy();
                this._rows.delete(id);
            }
        }
        known.forEach((fan, index) => {
            let row = this._rows.get(fan.id);
            if (!row) {
                row = new FanRow(fan.id);
                this._rows.set(fan.id, row);
                this._list.add_child(row);
            }
            this._list.set_child_at_index(row, index);
            row.update(fan, {fresh, record, interval, at, graphs});
        });
        const order = known.map(fan => fan.id).join('\n');
        const membership = before !== order;
        const visible = known.length > 0;
        const changed = membership || visible !== this.visible;
        this._order = order;
        this.visible = visible;
        return changed;
    }

    clearHistory() {
        for (const row of this._rows.values())
            row.clearHistory();
    }
});
