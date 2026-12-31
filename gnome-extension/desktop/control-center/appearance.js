// SPDX-License-Identifier: MIT

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {isEvening} from './wallpaperSchedule.js';

const INTERFACE_SCHEMA = 'org.gnome.desktop.interface';
const BACKGROUND_SCHEMA = 'org.gnome.desktop.background';
const USER_THEME_SCHEMA = 'org.gnome.shell.extensions.user-theme';
const WALLPAPER_SLOTS = {light: 'picture-uri', dark: 'picture-uri-dark'};
const USER_THEME_UUID = 'user-theme@gnome-shell-extensions.gcampax.github.com';

function optionalSettings(schemaId) {
    const source = Gio.SettingsSchemaSource.get_default();
    const schema = source?.lookup(schemaId, true);
    return schema ? new Gio.Settings({settings_schema: schema}) : null;
}

/** Applies the user's selected light/dark appearance alongside GNOME's scheme. */
export class AppearanceController {
    constructor(extension, onModeChanged) {
        this._settings = extension.getSettings();
        this._interface = optionalSettings(INTERFACE_SCHEMA);
        this._background = optionalSettings(BACKGROUND_SCHEMA);
        this._shellTheme = optionalSettings(USER_THEME_SCHEMA);
        this._baseline = {
            gtkTheme: this._interface?.settings_schema.has_key('gtk-theme')
                ? this._interface.get_string('gtk-theme') : '',
            iconTheme: this._interface?.settings_schema.has_key('icon-theme')
                ? this._interface.get_string('icon-theme') : '',
            cursorTheme: this._interface?.settings_schema.has_key('cursor-theme')
                ? this._interface.get_string('cursor-theme') : '',
            shellTheme: this._shellTheme?.settings_schema.has_key('name')
                ? this._shellTheme.get_string('name') : '',
            lightWallpaper: this._background?.settings_schema.has_key('picture-uri')
                ? this._background.get_string('picture-uri') : '',
            darkWallpaper: this._background?.settings_schema.has_key('picture-uri-dark')
                ? this._background.get_string('picture-uri-dark') : '',
            fontName: this._interface?.settings_schema.has_key('font-name')
                ? this._interface.get_string('font-name') : '',
            documentFont: this._interface?.settings_schema.has_key('document-font-name')
                ? this._interface.get_string('document-font-name') : '',
            monospaceFont: this._interface?.settings_schema.has_key('monospace-font-name')
                ? this._interface.get_string('monospace-font-name') : '',
        };
        this._onModeChanged = onModeChanged;
        this._signalIds = [];
        this._wallpaperSignals = [];
        this._wallpaperTimer = 0;
        this._expectedWallpapers = new Map();
        this._pausingSchedule = false;
        this._modeSignal = 0;
        this._destroyed = false;
        this._restoring = false;
        this._appliedValues = new Map();
        this._appliedShell = null;
        this._extensionStateSignal = 0;

        this._themeContext = St.ThemeContext.get_for_stage(global.stage);
        this._theme = this._themeContext.get_theme();
        this._shellStylesheet = null;
        this._shellStylesheetPath = '';
        this._userThemeActive = Main.extensionManager.lookup(USER_THEME_UUID)?.state === 1;
        this._themeDirs = [
            GLib.build_filenamev([extension.path, '..', '..', 'appearance', 'themes']),
            GLib.build_filenamev([GLib.get_home_dir(), '.themes']),
            GLib.build_filenamev([GLib.get_user_data_dir(), 'themes']),
            ...GLib.get_system_data_dirs().map(dir => GLib.build_filenamev([dir, 'themes'])),
        ];
        this._extensionStateSignal = Main.extensionManager.connect('extension-state-changed',
            (_manager, extension) => {
                if (extension.uuid !== USER_THEME_UUID)
                    return;
                const active = extension.state === 1;
                if (active === this._userThemeActive)
                    return;
                if (this._shellStylesheet) {
                    this._theme.unload_stylesheet(this._shellStylesheet);
                    this._shellStylesheet = null;
                    this._shellStylesheetPath = '';
                }
                this._userThemeActive = active;
                this._appliedShell = null;
                this._applyCurrent();
            });

        for (const key of [
            'appearance-enabled',
            'light-shell-theme', 'dark-shell-theme',
            'light-gtk-theme', 'dark-gtk-theme',
            'light-icon-theme', 'dark-icon-theme',
            'light-cursor-theme', 'dark-cursor-theme',
            'light-font', 'dark-font',
            'light-monospace-font', 'dark-monospace-font',
            'light-wallpaper', 'dark-wallpaper', 'evening-wallpaper', 'wallpaper-schedule-enabled',
            'wallpaper-morning-hour', 'wallpaper-evening-hour',
        ]) {
            // Imported profiles made by older versions do not have the new keys.
            if (!this._settings.settings_schema.has_key(key))
                continue;
            const id = this._settings.connect(`changed::${key}`, () => this._applyCurrent());
            this._signalIds.push(id);
        }

        if (this._interface?.settings_schema.has_key('color-scheme')) {
            this._modeSignal = this._interface.connect('changed::color-scheme',
                () => this._syncMode());
        }

        for (const key of Object.values(WALLPAPER_SLOTS)) {
            if (this._background?.settings_schema.has_key(key))
                this._wallpaperSignals.push(this._background.connect(`changed::${key}`, () => this._keepManualWallpapers()));
        }
        this._syncMode();
    }

    get isDark() {
        return this._interface?.get_string('color-scheme') === 'prefer-dark';
    }

    setDark(dark) {
        if (!this._interface?.settings_schema.has_key('color-scheme')) {
            console.warn('[Notchfolk Control Center] GNOME color-scheme setting is unavailable');
            return;
        }

        this._interface.set_string('color-scheme', dark ? 'prefer-dark' : 'prefer-light');
        this._applyCurrent();
    }

    _syncMode() {
        if (this._destroyed)
            return;

        this._onModeChanged?.(this.isDark);
        this._applyCurrent();
    }

    _applyCurrent() {
        if (this._destroyed || this._pausingSchedule)
            return;

        const mode = this.isDark ? 'dark' : 'light';
        const hasKey = key => this._settings.settings_schema.has_key(key);
        const readString = key => hasKey(key) ? this._settings.get_string(key) : '';
        const enabled = !this._restoring && hasKey('appearance-enabled') &&
            this._settings.get_boolean('appearance-enabled');
        if (!enabled) {
            this._setWallpaperTimer(false);
            this._expectedWallpapers.clear();
            this._restoreApplied();
            return;
        }

        const remember = (settings, key, applied, baseline) => {
            if (!this._appliedValues.has(settings))
                this._appliedValues.set(settings, new Map());
            this._appliedValues.get(settings).set(key, {applied, baseline});
        };
        const restore = (settings, key) => {
            const keys = this._appliedValues.get(settings);
            const record = keys?.get(key);
            if (!record)
                return;
            keys.delete(key);
            if (keys.size === 0)
                this._appliedValues.delete(settings);
            if (settings.get_string(key) === record.applied &&
                settings.get_string(key) !== record.baseline)
                settings.set_string(key, record.baseline);
        };
        const applyString = (settings, schemaKey, extensionKey, baseline) => {
            if (!settings?.settings_schema.has_key(schemaKey))
                return;
            const configured = readString(`${mode}-${extensionKey}`);
            if (!configured) {
                restore(settings, schemaKey);
                return;
            }
            if (settings.get_string(schemaKey) === configured)
                return;
            settings.set_string(schemaKey, configured);
            remember(settings, schemaKey, configured, baseline);
        };

        applyString(this._interface, 'gtk-theme', 'gtk-theme', this._baseline.gtkTheme);
        applyString(this._interface, 'icon-theme', 'icon-theme', this._baseline.iconTheme);
        applyString(this._interface, 'cursor-theme', 'cursor-theme', this._baseline.cursorTheme);
        applyString(this._interface, 'font-name', 'font', this._baseline.fontName);
        applyString(this._interface, 'document-font-name', 'font', this._baseline.documentFont);
        applyString(this._interface, 'monospace-font-name', 'monospace-font',
            this._baseline.monospaceFont);

        const shellConfigured = readString(`${mode}-shell-theme`);
        if (!shellConfigured) {
            this._restoreShell();
        } else if (this._applyShellTheme(shellConfigured)) {
            this._appliedShell = {
                value: shellConfigured,
                baseline: this._baseline.shellTheme,
                path: this._shellStylesheetPath,
                userTheme: this._userThemeActive,
            };
        }

        this._applyWallpapers();
    }

    _setWallpaperTimer(enabled) {
        if (enabled && !this._wallpaperTimer) {
            this._wallpaperTimer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, 20, () => {
                this._applyWallpapers();
                return this._wallpaperTimer ? GLib.SOURCE_CONTINUE : GLib.SOURCE_REMOVE;
            });
        } else if (!enabled && this._wallpaperTimer) {
            GLib.Source.remove(this._wallpaperTimer);
            this._wallpaperTimer = 0;
        }
    }

    _applyWallpapers() {
        const schema = this._settings.settings_schema;
        const scheduled = schema.has_key('wallpaper-schedule-enabled') &&
            this._settings.get_boolean('wallpaper-schedule-enabled');
        const evening = scheduled ? this._settings.get_string('evening-wallpaper') : '';
        this._setWallpaperTimer(Boolean(evening));
        if (this._keepManualWallpapers())
            return;

        const useEvening = evening && isEvening(GLib.DateTime.new_now_local().get_hour(),
            this._settings.get_int('wallpaper-morning-hour'), this._settings.get_int('wallpaper-evening-hour'));
        for (const [mode, key] of Object.entries(WALLPAPER_SLOTS)) {
            if (!this._background?.settings_schema.has_key(key))
                continue;

            const configured = schema.has_key(`${mode}-wallpaper`) ? this._settings.get_string(`${mode}-wallpaper`) : '';
            const records = this._appliedValues.get(this._background) ?? new Map();
            const current = this._background.get_string(key);
            const record = records.get(key);
            const desired = useEvening ? evening : configured;
            const baseline = record?.baseline ?? this._baseline[`${mode}Wallpaper`];
            const next = desired || (record?.applied === current ? baseline : current);

            this._expectedWallpapers.set(mode, next);
            if (desired && next !== current) {
                records.set(key, {applied: next, baseline});
                this._appliedValues.set(this._background, records);
            } else if (!desired) {
                records.delete(key);
            }
            if (next !== current && !this._background.set_string(key, next))
                this._expectedWallpapers.set(mode, current);
        }
    }

    /** Changing wallpaper in GNOME Settings stops the schedule and keeps that choice. */
    _keepManualWallpapers() {
        if (this._destroyed || this._pausingSchedule || !this._expectedWallpapers.size)
            return false;

        const edits = [...this._expectedWallpapers].flatMap(([mode, expected]) => {
            const current = this._background.get_string(WALLPAPER_SLOTS[mode]);
            return current === expected ? [] : [[mode, current]];
        });
        if (!edits.length)
            return false;

        this._pausingSchedule = true;
        this._expectedWallpapers.clear();
        try {
            for (const [mode, current] of edits) {
                this._baseline[`${mode}Wallpaper`] = current;
                this._appliedValues.get(this._background)?.delete(WALLPAPER_SLOTS[mode]);
                if (this._settings.settings_schema.has_key(`${mode}-wallpaper`))
                    this._settings.set_string(`${mode}-wallpaper`, current);
            }
            if (this._settings.settings_schema.has_key('wallpaper-schedule-enabled'))
                this._settings.set_boolean('wallpaper-schedule-enabled', false);
        } finally {
            this._pausingSchedule = false;
        }
        this._applyWallpapers();
        return true;
    }

    _restoreShell() {
        const applied = this._appliedShell;
        if (!applied)
            return;
        this._appliedShell = null;
        if (applied.userTheme) {
            if (this._shellTheme?.settings_schema.has_key('name') &&
                this._shellTheme.get_string('name') === applied.value)
                this._applyShellTheme(applied.baseline);
        } else if (this._shellStylesheetPath === applied.path) {
            this._applyShellTheme(applied.baseline);
        }
    }

    _restoreApplied() {
        for (const [settings, keys] of this._appliedValues) {
            for (const [key, record] of keys) {
                // A value changed outside this controller is the user's new
                // choice, not something restore may overwrite.
                if (settings.get_string(key) !== record.applied)
                    continue;
                if (settings.get_string(key) !== record.baseline)
                    settings.set_string(key, record.baseline);
            }
        }
        this._appliedValues.clear();
        this._restoreShell();
    }

    _applyShellTheme(name) {
        if (name.includes('/') || name.includes('\\') || name.includes('\0') || name.includes('..')) {
            console.warn('[Notchfolk Control Center] Ignoring unsafe shell theme name');
            return false;
        }

        if (this._userThemeActive) {
            if (!this._shellTheme?.settings_schema.has_key('name') ||
                this._shellTheme.get_string('name') === name)
                return false;
            this._shellTheme.set_string('name', name);
            return true;
        }

        let next = null;
        if (name) {
            for (const dir of this._themeDirs) {
                const file = Gio.File.new_for_path(`${dir}/${name}/gnome-shell/gnome-shell.css`);
                if (file.query_exists(null)) {
                    next = file;
                    break;
                }
            }
        }

        const path = next?.get_path() ?? '';
        if (path === this._shellStylesheetPath)
            return false;
        if (this._shellStylesheet)
            this._theme.unload_stylesheet(this._shellStylesheet);
        this._shellStylesheet = next;
        this._shellStylesheetPath = path;
        if (next)
            this._theme.load_stylesheet(next);
        return true;
    }

    destroy() {
        if (!this._destroyed) {
            const enabled = this._settings.settings_schema.has_key('appearance-enabled') &&
                this._settings.get_boolean('appearance-enabled');
            if (enabled) {
                this._restoring = true;
                this._applyCurrent();
                this._restoring = false;
            }
        }
        this._destroyed = true;
        this._setWallpaperTimer(false);
        this._wallpaperSignals.forEach(id => this._background.disconnect(id));
        for (const id of this._signalIds)
            this._settings.disconnect(id);
        this._signalIds = [];
        if (this._modeSignal && this._interface) {
            this._interface.disconnect(this._modeSignal);
            this._modeSignal = 0;
        }
        if (this._extensionStateSignal) {
            Main.extensionManager.disconnect(this._extensionStateSignal);
            this._extensionStateSignal = 0;
        }
        this._onModeChanged = null;
        this._settings = null;
        this._interface = null;
        this._background = null;
        this._shellTheme = null;
        this._baseline = null;
        this._theme = null;
        this._themeContext = null;
        this._themeDirs = [];
        this._shellStylesheet = null;
        this._shellStylesheetPath = '';
        this._appliedValues.clear();
        this._appliedShell = null;
    }
}
