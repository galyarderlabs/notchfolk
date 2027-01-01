// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// Notchfolk: a notch-style island for the GNOME top bar. The extension only draws;
// notchfolkd (the Rust daemon) tracks media, timers and system state over D-Bus.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {Controller} from './src/controller.js';
import {DesktopIntegrations} from './src/desktopIntegrations.js';
import {DesktopWidgets} from './src/desktopWidgets/manager.js';
import {migrateDockSwitch} from './src/desktopProfiles.js';
import {Lockscreen} from './src/lockscreen.js';
import {setMotionTime} from './src/motion.js';
import {DISPLAY_KEYS, TAB_KEYS, applyZoom, wantedZoom} from './src/textSize.js';
import {WindowEdgeLayouts} from './src/windowEdgeLayouts.js';
import {releaseIconTheme, setIconDir} from './src/widgets.js';

/** The entry point GNOME Shell loads; everything else hangs off the controller. */
export default class NotchfolkExtension extends Extension {
    /** The song last seen playing (title and artist), kept across the islands built as the screen unlocks or the
     * size changes, so only a new one peeks (see `Controller._onNowPlaying`). */
    lastTrack = null;

    /** Icons first: the widgets the controller builds look them up; then the size Text Size gives it. */
    enable() {
        setIconDir(this.dir.get_child('icons'));
        this._settings = this.getSettings();
        this._lockscreen = new Lockscreen(this._settings);
        migrateDockSwitch(this._settings);
        this._edgeLayouts = new WindowEdgeLayouts(this._settings);
        this._desktop = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        const motion = () => setMotionTime(this._settings.get_int('island-motion-ms'));
        motion();
        this._zoom = wantedZoom(this._settings, this._desktop);
        applyZoom(this, this._zoom);
        this._controller = new Controller(this);
        // Text Size, a display or Settings → Size changed what fits: at a new zoom the island is built anew, as
        // after unlocking. Icons and what code measures take the size they are built with (compat.js).
        const resize = () => {
            this._rebuild ||= GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                this._rebuild = 0;
                const zoom = wantedZoom(this._settings, this._desktop);
                if (zoom !== this._zoom) {
                    this._zoom = zoom;
                    this._desktopWidgets?.setDaemon(null);
                    this._controller?.destroy();
                    applyZoom(this, zoom);
                    this._controller = new Controller(this);
                    this._desktopWidgets?.setDaemon(this._controller.daemon);
                }
                return GLib.SOURCE_REMOVE;
            });
        };
        this._resizers = [
            [this._settings, this._settings.connect('changed::island-motion-ms', motion)],
            [this._settings, this._settings.connect('changed::desktop-setup-pending', () => this._offerDesktopSetup())],
            [this._desktop, this._desktop.connect('changed::text-scaling-factor', resize)],
            [Main.layoutManager, Main.layoutManager.connect('monitors-changed', resize)],
            [this._settings, this._settings.connect('changed::open-size', resize)],
            // More tabs make the header wider: at a large Text Size it may then fit only smaller.
            ...TAB_KEYS.map(key => [this._settings, this._settings.connect(`changed::${key}`, resize)]),
            ...DISPLAY_KEYS.map(key => [this._settings, this._settings.connect(`changed::${key}`, resize)]),
        ];
        this._desktopIntegrations = new DesktopIntegrations(this,
            () => this._desktopWidgets?.dockGeometryChanged());
        this._desktopWidgets = new DesktopWidgets(this._settings, this._desktop, this._controller.daemon,
            page => this._controller?.openWidgetPage(page),
            visible => this._controller?.setWidgetVitalsVisible(visible),
            () => this._desktopIntegrations?.dockRect);
        this.setCapturePrivacy(this._controller.sharing);
        this._offerDesktopSetup();
    }

    _offerDesktopSetup() {
        if (this._setupSource || !this._settings?.get_boolean('desktop-setup-pending') || Main.sessionMode.isLocked)
            return;
        this._setupSource = new MessageTray.Source({title: 'NotchFolk', iconName: 'preferences-desktop-symbolic'});
        Main.messageTray.add(this._setupSource);
        const notification = new MessageTray.Notification({
            source: this._setupSource,
            title: this.gettext('Make NotchFolk yours'),
            body: this.gettext('Preview your island, wallpaper, and widgets. You can keep the defaults.'),
        });
        notification.addAction(this.gettext('Set up desktop'), () => {
            this._settings.set_string('prefs-page', 'desktop-setup');
            this.openPreferences();
        });
        this._setupSource.addNotification(notification);
        this._settings.set_boolean('desktop-setup-pending', false);
    }

    setCapturePrivacy(sharing) {
        if (this._desktopIntegrations)
            this._desktopIntegrations.sharing = sharing;
        if (this._desktopWidgets)
            this._desktopWidgets.sharing = sharing;
    }

    /** Takes the island down; GNOME also calls this when the screen locks, and takes the stylesheet off after. */
    disable() {
        this._edgeLayouts?.destroy();
        this._edgeLayouts = null;
        this._setupSource?.destroy();
        this._setupSource = null;
        this._resizers?.forEach(([source, id]) => source.disconnect(id));
        this._resizers = null;
        if (this._rebuild)
            GLib.Source.remove(this._rebuild);
        this._rebuild = 0;
        this._desktopIntegrations?.destroy();
        this._desktopIntegrations = null;
        this._desktopWidgets?.destroy();
        this._desktopWidgets = null;
        this._controller?.destroy();
        this._controller = null;
        this._lockscreen?.destroy();
        this._lockscreen = null;
        // Turned off for good (not by GNOME at the lock screen): on again, a song playing then is new.
        if (!Main.sessionMode.isLocked)
            this.lastTrack = null;
        this._settings = this._desktop = null;
        releaseIconTheme();
    }
}
