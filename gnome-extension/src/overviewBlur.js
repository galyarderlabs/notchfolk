// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import Shell from 'gi://Shell';
import St from 'gi://St';

import * as Background from 'resource:///org/gnome/shell/ui/background.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {BMS_UUID} from './bmsRules.js';
import {displayScale} from './compat.js';

const KEY = 'overview-blur';
const ACTIVE = 1;
const RADIUS = 60;
const BRIGHTNESS = 0.6;

export class OverviewBlur {
    constructor(settings) {
        this._settings = settings;
        this._layers = [];
        this._changed = settings.connect(`changed::${KEY}`, () => this._sync());
        this._extensions = Main.extensionManager.connect('extension-state-changed', () => this._sync());
        Main.layoutManager.connectObject('monitors-changed', () => this._rebuild(), this);
        St.ThemeContext.get_for_stage(global.stage).connectObject('notify::scale-factor', () => this._rebuild(), this);
        this._sync();
    }

    _wanted() {
        return this._settings.get_boolean(KEY) && Main.extensionManager.lookup(BMS_UUID)?.state !== ACTIVE;
    }

    _sync() {
        if (this._wanted() !== Boolean(this._layers.length))
            this._rebuild();
    }

    _rebuild() {
        this._clear();
        if (!this._wanted())
            return;
        const group = Main.layoutManager.overviewGroup;
        for (const monitor of Main.layoutManager.monitors) {
            const actor = new St.Widget({x: monitor.x, y: monitor.y, width: monitor.width, height: monitor.height,
                clip_to_allocation: true});
            actor.add_effect(new Shell.BlurEffect({mode: Shell.BlurMode.ACTOR, radius: RADIUS * displayScale(),
                brightness: BRIGHTNESS}));
            const manager = new Background.BackgroundManager({container: actor, monitorIndex: monitor.index,
                controlPosition: false});
            group.insert_child_at_index(actor, 0);
            this._layers.push({actor, manager});
        }
    }

    _clear() {
        for (const {actor, manager} of this._layers) {
            manager.destroy();
            actor.destroy();
        }
        this._layers = [];
    }

    destroy() {
        this._settings.disconnect(this._changed);
        Main.extensionManager.disconnect(this._extensions);
        Main.layoutManager.disconnectObject(this);
        St.ThemeContext.get_for_stage(global.stage).disconnectObject(this);
        this._clear();
    }
}
