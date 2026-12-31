// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {COMPETING_DOCKS, DESKTOP_PROFILES, LEGACY_DESKTOP, resolveDesktopProfile} from './desktopProfiles.js';

const LEGACY_ACTIVE = 1;
const HANDOFF_KEY = 'desktop-imported-handoff';

export class DesktopIntegrations {
    constructor(extension, onDockGeometryChanged = () => {}) {
        this._onDockGeometryChanged = onDockGeometryChanged;
        this._extension = extension;
        this._settings = extension.getSettings();
        this._shellSettings = new Gio.Settings({schema_id: 'org.gnome.shell'});
        this._profiles = Object.entries(DESKTOP_PROFILES).map(([name, profile]) => ({name, profile}));
        this._settingsSignals = [...this._profiles.map(({profile}) => profile.switchKey), 'standalone-island', HANDOFF_KEY]
            .map(key => this._settings.connect(`changed::${key}`, () => this._queue()));
        this._shellSignals = ['enabled-extensions', 'disabled-extensions', 'disable-user-extensions']
            .map(key => this._shellSettings.connect(`changed::${key}`, () => this._queue()));
        this._mode = Main.sessionMode.connect('updated', () => {
            if (Main.sessionMode.isLocked || !Main.sessionMode.isPrimary)
                [...this._profiles].reverse().forEach(entry => this._stop(entry));
            else
                this._queue();
        });
        this._themeContext = St.ThemeContext.get_for_stage(global.stage);
        this._themeSignal = this._themeContext.connect('changed', () => this._refreshThemes());
        this._legacy = Main.extensionManager.connect('extension-state-changed', (_manager, extension) => {
            if (LEGACY_DESKTOP.includes(extension.uuid))
                this._queue();
        });
        this._queue();
    }

    get ownsDock() {
        return this._profiles[0].resource !== undefined;
    }

    set sharing(sharing) {
        this._sharing = sharing;
        const dock = this._profiles?.find(entry => entry.name === 'dock')?.resource;
        if (dock)
            dock.sharing = sharing;
    }

    get dockRect() {
        return this._profiles.find(entry => entry.name === 'dock')?.resource?.rect ?? null;
    }

    get ownsPanelClock() {
        return this._profiles[1].resource !== undefined;
    }

    toggleControlCenter() {
        const center = this._profiles[1].resource;
        if (!center)
            return false;
        center.toggleControlCenter();
        return true;
    }

    _queue() {
        this._idle ||= GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._idle = 0;
            this._advanceHandoff();
            // Control Center's glass follows the dock actors, so let it detach before stopping the dock.
            [...this._profiles].reverse().forEach(entry => this._sync(entry));
            return GLib.SOURCE_REMOVE;
        });
    }

    _want({name, profile}) {
        if (this._destroyed || !this._settings.get_boolean(profile.switchKey) ||
            !resolveDesktopProfile(profile, this._extension.dir))
            return false;
        const legacyIds = name === 'dock' ? COMPETING_DOCKS : [profile.legacy];
        if (legacyIds.some(uuid => Main.extensionManager.lookup(uuid)?.state === LEGACY_ACTIVE))
            return false;
        // The new module may be enabled before the old extension finishes loading at session start.
        const enabled = this._shellSettings.get_strv('enabled-extensions');
        const disabled = this._shellSettings.get_strv('disabled-extensions');
        if (legacyIds.some(uuid => enabled.includes(uuid) && !disabled.includes(uuid)))
            return false;
        return !this._handoff?.waiting && !this._handoff?.remaining.length && Main.sessionMode.isPrimary &&
            !Main.sessionMode.isLocked &&
            (name !== 'controlCenter' || !this._settings.get_boolean('standalone-island'));
    }

    _advanceHandoff() {
        if (!Main.sessionMode.isPrimary || Main.sessionMode.isLocked || this._settings.get_boolean('standalone-island'))
            return;
        if (!this._handoff && this._settings.get_boolean(HANDOFF_KEY) &&
            this._profiles.every(({profile}) => resolveDesktopProfile(profile, this._extension.dir))) {
            const keys = [...this._profiles.map(({profile}) => profile.switchKey), 'top-bar-items', 'top-bar-app'];
            this._handoff = {
                enabled: this._shellSettings.get_strv('enabled-extensions'),
                settings: keys.map(key => [key, this._settings.get_boolean(key)]),
                extras: ['top-bar-window', 'top-bar-workspaces', 'top-bar-assistant']
                    .filter(key => this._settings.get_user_value(key) === null),
                remaining: [...LEGACY_DESKTOP],
                waiting: null,
            };
        }
        const handoff = this._handoff;
        if (!handoff)
            return;
        if (handoff.waiting && Main.extensionManager.lookup(handoff.waiting)?.state === LEGACY_ACTIVE)
            return;
        handoff.waiting = null;
        const enabled = this._shellSettings.get_strv('enabled-extensions');
        while (handoff.remaining.length) {
            const uuid = handoff.remaining.shift();
            if (!enabled.includes(uuid))
                continue;
            handoff.waiting = uuid;
            this._shellSettings.set_strv('enabled-extensions', enabled.filter(id => id !== uuid));
            return;
        }
        for (const [key] of handoff.settings)
            this._settings.set_boolean(key, true);
        for (const key of handoff.extras)
            this._settings.set_boolean(key, false);
        this._completeHandoff();
    }

    _completeHandoff() {
        if (this._handoff && this._profiles.every(({resource}) => resource)) {
            this._handoff = null;
            this._settings.set_boolean(HANDOFF_KEY, false);
        }
    }

    _recoverHandoff() {
        const handoff = this._handoff;
        if (!handoff)
            return;
        this._handoff = null;
        this._settings.set_boolean(HANDOFF_KEY, false);
        for (const [key, value] of handoff.settings)
            this._settings.set_boolean(key, value);
        for (const key of handoff.extras)
            this._settings.reset(key);
        [...this._profiles].reverse().forEach(entry => this._stop(entry));
        this._shellSettings.set_strv('enabled-extensions', handoff.enabled);
    }

    _refreshThemes() {
        const current = this._themeContext.get_theme();
        for (const entry of this._profiles) {
            if (!entry.stylesheet || entry.theme === current)
                continue;
            const previous = entry.theme;
            entry.theme = current;
            previous.unload_stylesheet(entry.stylesheet);
            current.load_stylesheet(entry.stylesheet);
        }
    }

    async _sync(entry) {
        if (!this._want(entry)) {
            this._stop(entry);
            return;
        }
        if (entry.resource || entry.loading)
            return;
        entry.loading = true;
        const {profile, name} = entry;
        const {dir, entry: moduleFile, imported, settings} = resolveDesktopProfile(profile, this._extension.dir);
        try {
            const module = await import(moduleFile.get_uri());
            // Settings or session mode may have changed while the module imported.
            if (!this._want(entry))
                return;
            entry.theme = this._themeContext.get_theme();
            entry.stylesheet = dir.get_child('stylesheet.css');
            entry.theme.load_stylesheet(entry.stylesheet);
            if (name === 'dock') {
                this._extension._controller?._dock?.setExternalOwner(true);
                entry.resource = new module.Dock(settings(), dir, this._onDockGeometryChanged);
                entry.resource.sharing = Boolean(this._sharing);
                this._onDockGeometryChanged();
            } else {
                entry.resource = new module.ControlCenter({
                    dir, getSettings: settings, iconDir: imported,
                    gettext: this._extension.gettext.bind(this._extension),
                });
                this._extension._controller?._topBar?.setControlCenterClock(true);
                entry.resource.enable();
            }
            this._completeHandoff();
        } catch (error) {
            console.error(`Notchfolk: could not start ${profile.label}: ${error.message}`);
            this._stop(entry);
            if (name === 'dock')
                this._extension._controller?._dock?.setExternalOwner(false);
            this._recoverHandoff();
        } finally {
            entry.loading = false;
        }
    }

    _stop(entry) {
        const {resource, theme, stylesheet, name} = entry;
        entry.resource = entry.theme = entry.stylesheet = undefined;
        if (resource && name === 'dock')
            this._onDockGeometryChanged();
        try {
            if (name === 'dock') {
                resource?.destroy();
            } else {
                resource?.disable();
            }
        } catch (error) {
            console.error(`Notchfolk: could not stop ${entry.profile.label}: ${error.message}`);
        } finally {
            if (resource && name === 'controlCenter' && !this._destroyed)
                this._extension._controller?._topBar?.setControlCenterClock(false);
            if (stylesheet)
                theme.unload_stylesheet(stylesheet);
        }
    }

    destroy() {
        this._destroyed = true;
        if (this._idle)
            GLib.Source.remove(this._idle);
        this._settingsSignals.forEach(id => this._settings.disconnect(id));
        this._shellSignals.forEach(id => this._shellSettings.disconnect(id));
        Main.sessionMode.disconnect(this._mode);
        this._themeContext.disconnect(this._themeSignal);
        Main.extensionManager.disconnect(this._legacy);
        [...this._profiles].reverse().forEach(entry => this._stop(entry));
    }
}
