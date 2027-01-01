// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
// Clock arrangement adapted from WACK - Sonoma Lockscreen by rinzler69-wastaken.

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {LockBar} from './lockBar.js';

const STYLE = 'notchfolk-lockscreen';

/** Style the existing unlock dialog, including its original clock and prompt. */
export class Lockscreen {
    constructor(settings) {
        this._settings = settings;
        this._dialog = null;
        this._bar = new LockBar(settings);
        this._mode = Main.sessionMode.connect('updated', () => this._sync());
        this._setting = settings.connect('changed::lockscreen-appearance', () => this._sync());
        this._sync();
    }

    _sync() {
        const dialog = Main.sessionMode.currentMode === 'unlock-dialog' &&
            this._settings.get_boolean('lockscreen-appearance') ? Main.screenShield?._dialog : null;
        if (dialog === this._dialog)
            return;
        this._restore();
        const clock = dialog?._clock;
        const { _date: date, _time: time } = clock ?? {};
        if (!date || !time || date.get_parent() !== clock || time.get_parent() !== clock)
            return;

        this._dialog = dialog;
        this._originalIndex = clock.get_children().indexOf(date);
        dialog.add_style_class_name(STYLE);
        clock.set_child_below_sibling(date, time);
        this._dialogDestroy = dialog.connect('destroy', () => {
            this._dialog = null;
            this._dialogDestroy = 0;
        });
    }

    _restore() {
        const dialog = this._dialog;
        if (!dialog)
            return;
        dialog.disconnect(this._dialogDestroy);
        this._dialog = null;
        this._dialogDestroy = 0;
        dialog.remove_style_class_name(STYLE);
        const clock = dialog._clock;
        if (clock?._date?.get_parent() === clock)
            clock.set_child_at_index(clock._date, this._originalIndex);
    }

    destroy() {
        Main.sessionMode.disconnect(this._mode);
        this._settings.disconnect(this._setting);
        this._restore();
        this._bar.destroy();
    }
}
