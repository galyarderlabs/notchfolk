// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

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
        this._mode = Main.sessionMode.connect('updated', () => this._sync());
        this._setting = this._settings.connect('changed::lockscreen-appearance', () => this._sync());
        this._sync();
    }

    async _sync() {
        const dialog = Main.sessionMode.currentMode === 'unlock-dialog' &&
            this._settings.get_boolean('lockscreen-appearance') ? Main.screenShield?._dialog : null;
        if (dialog === this._dialog)
            return;
        this._stop();
        if (!dialog)
            return;
        this._dialog = dialog;
        try {
            const {default: WackLockscreen} = await import('../desktop/lockscreen/runtime.js');
            if (this._dialog !== dialog || Main.screenShield?._dialog !== dialog ||
                Main.sessionMode.currentMode !== 'unlock-dialog')
                return;
            this._runtime = new WackLockscreen(this._extension.getSettings(LOCKSCREEN_SCHEMA), text => this._extension.gettext(text));
            this._theme = St.ThemeContext.get_for_stage(global.stage).get_theme();
            this._theme.load_stylesheet(this._stylesheet);
            this._runtime.enable();
        } catch (error) {
            logError(error, 'Notchfolk Lockscreen');
            if (this._dialog === dialog)
                this._stop();
        }
    }

    _stop() {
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
        this._stop();
        this._bar.destroy();
    }
}
