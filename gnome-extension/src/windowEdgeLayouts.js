// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {bottomQuarter} from './edgeLayouts.js';

/** Extends pointer drags with two bottom-edge targets while enabled. */
export class WindowEdgeLayouts {
    constructor(settings) {
        this._settings = settings;
        this._watch = settings.connect('changed::edge-window-layouts', () => this._sync());
        this._sync();
    }

    _sync() {
        if (!this._settings.get_boolean('edge-window-layouts')) {
            global.display.disconnectObject(this);
            return;
        }

        global.display.connectObject('grab-op-end', (_display, window, op) => {
            if ((op !== Meta.GrabOp.MOVING && op !== Meta.GrabOp.MOVING_UNCONSTRAINED) || !window || window.get_window_type() !== Meta.WindowType.NORMAL ||
                window.is_fullscreen() || !window.allows_move() || !window.allows_resize())
                return;

            const event = Clutter.get_current_event();
            if (event?.type() === Clutter.EventType.KEY_PRESS && event.get_key_symbol() === Clutter.KEY_Escape)
                return;

            const [x, y] = global.get_pointer();
            const monitor = Main.layoutManager.monitors.find(m =>
                x >= m.x && x < m.x + m.width && y >= m.y && y < m.y + m.height);
            const workspace = window.get_workspace();
            if (!monitor || !workspace)
                return;

            const area = workspace.get_work_area_for_monitor(monitor.index);
            const frame = bottomQuarter(monitor, area, x, y);
            if (frame)
                window.move_resize_frame(true, frame.x, frame.y, frame.width, frame.height);
        }, this);
    }

    destroy() {
        global.display.disconnectObject(this);
        this._settings.disconnect(this._watch);
    }
}
