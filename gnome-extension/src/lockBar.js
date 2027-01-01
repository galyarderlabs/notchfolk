// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import GLib from 'gi://GLib';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const LEGACY_UUID = 'lockbar-clean@galyarder';
const LEGACY_ACTIVE = 1;
const KEEP_ROLES = new Set(['quickSettings', 'a11y', 'dwellClick', 'screenRecording', 'screenSharing']);
const POWER_FALLBACK = 'system-shutdown-symbolic';

/** Lock Bar Clean, built into Notchfolk's unlock-dialog session mode. */
export class LockBar {
    constructor(settings) {
        this._settings = settings;
        this._actors = new Map();
        this._idle = 0;
        this._rightBox = Main.panel._rightBox;
        this._mode = Main.sessionMode.connect('updated', () => this._sync());
        this._setting = settings.connect('changed::clean-lock-bar', () => this._sync());
        this._legacy = Main.extensionManager.connect('extension-state-changed', (_manager, extension) => {
            if (extension.uuid === LEGACY_UUID)
                this._sync();
        });
        // Wait until addToStatusArea has assigned the role to a newly inserted actor.
        this._quickIndicators = Main.panel.statusArea.quickSettings?._indicators;
        const queueSync = () => {
            if (!Main.sessionMode.isLocked || this._idle)
                return;
            this._idle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                this._idle = 0;
                this._sync();
                return GLib.SOURCE_REMOVE;
            });
        };
        this._added = this._rightBox?.connect('child-added', queueSync);
        this._indicatorAdded = this._quickIndicators?.connect('child-added', queueSync);
        this._sync();
    }

    _sync() {
        if (!Main.sessionMode.isLocked || !this._settings.get_boolean('clean-lock-bar') ||
            Main.extensionManager.lookup(LEGACY_UUID)?.state === LEGACY_ACTIVE) {
            this._restore();
            return;
        }

        const keep = new Set();
        for (const [role, item] of Object.entries(Main.panel.statusArea)) {
            if (item && (KEEP_ROLES.has(role) || role.startsWith('macos-control-center@keyunge.dev') ||
                role.startsWith('notchfolk-macos-control-center')))
                keep.add(item.container ?? item);
        }
        const powerIcon = Main.panel.statusArea.quickSettings?._system?._indicator;
        if (powerIcon && this._powerIcon !== powerIcon) {
            this._powerIcon = powerIcon;
            this._powerIcon.connectObject('notify::icon-name', () => this._sync(), this);
        }
        const hidePowerIcon = powerIcon?.icon_name === POWER_FALLBACK;
        if (powerIcon && !hidePowerIcon)
            this._restoreActor(powerIcon);
        const actors = [Main.panel._leftBox, Main.panel._centerBox, ...(this._rightBox?.get_children() ?? [])];
        if (hidePowerIcon)
            actors.push(powerIcon);
        for (const actor of actors) {
            if (!actor || keep.has(actor) || this._actors.has(actor))
                continue;

            const entry = {hidden: false};
            const hide = () => {
                if (actor.visible && Main.sessionMode.isLocked) {
                    entry.hidden = true;
                    actor.hide();
                }
            };
            entry.visibility = actor.connect('notify::visible', hide);
            entry.destroy = actor.connect('destroy', () => this._actors.delete(actor));
            this._actors.set(actor, entry);
            hide();
        }
    }

    _restoreActor(actor) {
        const entry = this._actors.get(actor);
        if (!entry)
            return;
        this._actors.delete(actor);
        actor.disconnect(entry.visibility);
        actor.disconnect(entry.destroy);
        if (entry.hidden)
            actor.show();
    }

    _restore() {
        for (const actor of this._actors.keys())
            this._restoreActor(actor);
    }

    destroy() {
        Main.sessionMode.disconnect(this._mode);
        this._settings.disconnect(this._setting);
        Main.extensionManager.disconnect(this._legacy);
        if (this._added)
            this._rightBox.disconnect(this._added);
        if (this._indicatorAdded)
            this._quickIndicators.disconnect(this._indicatorAdded);
        this._powerIcon?.disconnectObject(this);
        if (this._idle)
            GLib.source_remove(this._idle);
        this._restore();
    }
}
