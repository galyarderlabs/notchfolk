// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {gridFor} from './layout.js';

/** Mutter exposes connector names over DisplayConfig and can map them to Shell monitor indices. */
export function readMonitorIds(cancellable, callback) {
    const service = 'org.gnome.Mutter.DisplayConfig';
    Gio.DBus.session.call(service, '/org/gnome/Mutter/DisplayConfig', service,
        'GetCurrentState', null, null, Gio.DBusCallFlags.NONE, 2000, cancellable,
        (connection, result) => {
            const ids = new Map();
            try {
                const [, physical] = connection.call_finish(result).deep_unpack();
                const manager = global.backend.get_monitor_manager();
                for (const [[connector]] of physical) {
                    const index = manager.get_monitor_for_connector(connector);
                    const previous = ids.get(index);
                    if (index >= 0 && (!previous || connector < previous))
                        ids.set(index, connector);
                }
            } catch (error) {
                if (error.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                    return;
                console.warn(`Notchfolk could not read monitor identifiers: ${error.message}`);
            }
            callback(ids);
        });
}

export function monitors(ids, dockRect) {
    const layout = Main.layoutManager;
    return layout.monitors.map(({index, x, y}) => {
        const area = layout.getWorkAreaForMonitor(index);
        const connector = ids.get(index);
        const grid = gridFor(area);
        if (dockRect)
            grid.obstacle = {...dockRect, x: dockRect.x - area.x, y: dockRect.y - area.y};
        return {id: connector || `monitor-${index}`, index, origin: {x, y}, area, grid};
    }).sort((a, b) => Number(b.index === layout.primaryIndex) - Number(a.index === layout.primaryIndex));
}

export class DesktopLayer {
    constructor() {
        const background = Main.layoutManager._backgroundGroup;
        this._parent = background?.get_parent();
        if (this._parent !== global.window_group)
            throw new Error('Desktop wallpaper is outside the window group');

        this.actor = new St.Widget({name: 'notchfolk-desktop-widgets', reactive: false,
            layout_manager: new Clutter.FixedLayout()});
        this._parent.insert_child_above(this.actor, background);
        const restack = () => {
            // Real desktop windows (when present) are below ordinary application windows.
            let anchor = background;
            for (const child of this._parent.get_children()) {
                if (child.meta_window?.get_window_type() === Meta.WindowType.DESKTOP)
                    anchor = child;
            }
            if (this.actor.get_previous_sibling() !== anchor)
                this._parent.set_child_above_sibling(this.actor, anchor);
        };
        this._restackedId = global.display.connect('restacked', restack);
        restack();
    }

    destroy() {
        global.display.disconnect(this._restackedId);
        this.actor.destroy();
    }
}
