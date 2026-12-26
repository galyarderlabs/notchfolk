// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import GObject from 'gi://GObject';
import St from 'gi://St';

import {px} from '../compat.js';
import * as Theme from '../theme.js';

export const VitalsGraph = GObject.registerClass(
class VitalsGraph extends St.DrawingArea {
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
