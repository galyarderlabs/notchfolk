// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// Turns Do Not Disturb on for focus sessions, and only ever undoes what it did (see focusRules.js).
// That is saved, so it survives the lock screen (DND stays on) and shell crashes.

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {ACTIVITIES, ACTIVITY_KEY, activeProfile} from './activityProfiles.js';
import {NONE, focusSession, focusStep} from './focusRules.js';

/** Keeps Do Not Disturb in step with the focus timer. */
export class FocusMode {
    /** Follows the pomodoro phase, the DND switch and the focus-dnd setting. */
    constructor(daemon, notifications, settings) {
        this._daemon = daemon;
        this._notifications = notifications;
        this._settings = settings;
        this._changing = false;
        // Turned off by hand while Notchfolk was not running: it is theirs again.
        if (!notifications.dnd)
            this._owned = false;

        this._daemonId = daemon.connect('changed', (_daemon, key) => {
            if (key === 'pomodoro')
                this._sync();
        });
        this._dndId = notifications.connect('dnd-changed', () => {
            // The user turned it off themselves: it is theirs again, and stays off for the rest of the session.
            if (this._changing || notifications.dnd)
                return;
            this._owned = false;
            const session = this._session();
            if (session !== null)
                this._declined = session;
            if (this._activity)
                this._settings.set_string('activity-dnd-declined', this._activity);
        });
        this._settingsId = settings.connect('changed::focus-dnd', () => this._sync());
        this._activityId = settings.connect(`changed::${ACTIVITY_KEY}`, () => {
            settings.reset('activity-dnd-declined');
            this._sync();
        });
        this._sync();
    }

    /** Whether Notchfolk turned Do Not Disturb on and owes turning it off. */
    get _owned() {
        return this._settings.get_boolean('focus-dnd-owned');
    }

    /** Saves the claim, writing only when it changes. */
    set _owned(owned) {
        if (owned !== this._owned)
            this._settings.set_boolean('focus-dnd-owned', owned);
    }

    /** The session (its start) the user turned Do Not Disturb off in, saved past the lock screen. */
    get _declined() {
        return this._settings.get_int64('focus-dnd-declined');
    }

    /** Saves it, writing only when it changes. */
    set _declined(session) {
        if (session !== this._declined)
            this._settings.set_int64('focus-dnd-declined', session);
    }

    /** The focus session under way that wants Do Not Disturb (see `focusSession`), or null. */
    _session() {
        return this._settings.get_boolean('focus-dnd') ? focusSession(this._daemon.state.pomodoro) : null;
    }

    get _activity() {
        const name = activeProfile(this._settings);
        return ACTIVITIES[name]?.quiet ? name : null;
    }

    /** Turns DND on as a focus session starts and off when Notchfolk's own claim ends. */
    _sync() {
        // Not known until notchfolkd answers; don't switch anything off before.
        const pomodoro = this._daemon.state.pomodoro;
        const activeFocus = focusSession(pomodoro);
        const focus = this._settings.get_boolean('focus-dnd') ? activeFocus : null;
        const activity = this._activity;
        const activityWantsDnd = activity !== null && activity !== this._settings.get_string('activity-dnd-declined');
        if (pomodoro?.phase === undefined && this._owned && !activityWantsDnd)
            return;
        // Keep a declined session when its DND setting is toggled during that session.
        // Older daemons use zero for focus sessions without a start timestamp.
        if ((activeFocus !== null && this._declined !== activeFocus) ||
            (activeFocus === null && pomodoro?.phase !== undefined && this._declined === 0))
            this._declined = NONE;
        const session = activityWantsDnd ? -2 : focus;
        const step = focusStep({session, dnd: this._notifications.dnd, owned: this._owned, declined: this._declined});
        this._owned = step.owned;
        if (step.dnd !== null)
            this._setDnd(step.dnd);
    }

    /** Sets DND without mistaking the change for the user's own. */
    _setDnd(on) {
        this._changing = true;
        try {
            this._notifications.dnd = on;
        } finally {
            this._changing = false;
        }
    }

    /** Disconnects, and gives DND back unless the screen is locked. */
    destroy() {
        this._daemon.disconnect(this._daemonId);
        this._notifications.disconnect(this._dndId);
        this._settings.disconnect(this._settingsId);
        this._settings.disconnect(this._activityId);
        // Stay quiet on the lock screen during a focus session; otherwise
        // leave the desktop as the user had it.
        if (this._owned && !Main.sessionMode.isLocked) {
            this._owned = false;
            this._setDnd(false);
        }
    }
}
