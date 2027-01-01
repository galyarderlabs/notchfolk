// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import GLib from 'gi://GLib';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {LockBar} from './lockBar.js';

export const LOCKSCREEN_SCHEMA = 'org.gnome.shell.extensions.notchfolk.lockscreen';

/** Run the bundled WACK lock screen only for a locked user session. */
export class Lockscreen {
    constructor(extension) {
        this._extension = extension;
        this._settings = extension.getSettings();
        this._stylesheet = extension.dir.resolve_relative_path('desktop/lockscreen/stylesheet.css');
        this._bar = new LockBar(this._settings);
        this._dialogGroup = Main.screenShield?._lockDialogGroup;
        this._dialogAdded = this._dialogGroup?.connect('child-added', () => {
            if (!this._wanted() || this._dialogIdle)
                return;
            // The constructor adds the actor before ScreenShield assigns _dialog.
            this._dialogIdle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                this._dialogIdle = 0;
                this._sync();
                return GLib.SOURCE_REMOVE;
            });
        });
        this._mode = Main.sessionMode.connect('updated', () => this._sync());
        this._setting = this._settings.connect('changed::lockscreen-appearance', () => this._sync());
        this._sync();
    }

    updateMedia() {
        this._runtime?.updateMedia();
    }

    _wanted() {
        return Main.sessionMode.currentMode === 'unlock-dialog' &&
            this._settings.get_boolean('lockscreen-appearance');
    }

    async _sync() {
        if (!this._wanted()) {
            this._stop();
            return;
        }
        const dialog = Main.screenShield?._dialog;
        if (!dialog) {
            this._stopRuntime();
            if (!this._dialogTimeout && !this._reportedMissingDialog) {
                this._dialogTimeout = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 1, () => {
                    this._dialogTimeout = 0;
                    if (!Main.screenShield?._dialog) {
                        this._reportedMissingDialog = true;
                        console.warn('Notchfolk Lockscreen: GNOME unlock dialog unavailable');
                    }
                    this._sync();
                    return GLib.SOURCE_REMOVE;
                });
            }
            return;
        }
        this._clearDialogTimeout();
        if (dialog === this._dialog)
            return;
        this._stopRuntime();
        if (!dialog._clock || !dialog._stack || !dialog._backgroundGroup || !dialog._adjustment) {
            console.warn('Notchfolk Lockscreen: unsupported GNOME unlock dialog layout');
            return;
        }
        this._dialog = dialog;
        const load = this._load = {};
        try {
            const {default: WackLockscreen} = await import('../desktop/lockscreen/runtime.js');
            if (this._load !== load || Main.screenShield?._dialog !== dialog || !this._wanted())
                return;
            this._runtime = new WackLockscreen(this._extension.getSettings(LOCKSCREEN_SCHEMA),
                text => this._extension.gettext(text), () => this._extension._controller?.daemon);
            this._theme = St.ThemeContext.get_for_stage(global.stage).get_theme();
            this._theme.load_stylesheet(this._stylesheet);
            this._runtime.enable();
        } catch (error) {
            logError(error, 'Notchfolk Lockscreen');
            if (this._load === load)
                this._stop();
        }
    }

    _stop() {
        this._clearDialogTimeout();
        this._stopRuntime();
    }

    _clearDialogTimeout() {
        if (this._dialogTimeout) {
            GLib.source_remove(this._dialogTimeout);
            this._dialogTimeout = 0;
        }
        this._reportedMissingDialog = false;
    }

    _stopRuntime() {
        this._load = null;
        this._dialog = null;
        try {
            this._runtime?.disable();
        } catch (error) {
            logError(error, 'Notchfolk Lockscreen cleanup');
        } finally {
            this._runtime = null;
            this._theme?.unload_stylesheet(this._stylesheet);
            this._theme = null;
        }
    }

    destroy() {
        Main.sessionMode.disconnect(this._mode);
        this._settings.disconnect(this._setting);
        if (this._dialogAdded)
            this._dialogGroup.disconnect(this._dialogAdded);
        if (this._dialogIdle)
            GLib.source_remove(this._dialogIdle);
        this._stop();
        this._bar.destroy();
    }
}
