// SPDX-License-Identifier: GPL-2.0-or-later

import Gio from 'gi://Gio';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const STYLE_CLASS = 'glidedock-show-apps';

/**
 * Show Apps artwork for GlideDock and the shell's own dash.
 *
 * Looking 'view-app-grid' up in the icon theme gives a different picture
 * depending on the theme and on the size asked for, and shell themes such as
 * WhiteSur go further and paint a coloured image over the dash's button from
 * their stylesheet. Use explicit files so the dock keeps the bundled MacTahoe
 * artwork and the dash keeps its symbolic icon.
 */
export class ShowAppsIcon {
    /**
     * @param {Gio.File} extensionDir - where the extension's own files are
     */
    constructor(extensionDir) {
        this._dashGicon = new Gio.FileIcon({
            file: extensionDir.get_child('icons').get_child('glidedock-show-apps-symbolic.svg'),
        });
        const themeIcon = extensionDir.get_parent().get_parent()
            .resolve_relative_path('appearance/icons/MacTahoe/apps/scalable/view-app-grid.svg');
        this._dockGicon = themeIcon.query_exists(null) ? new Gio.FileIcon({file: themeIcon}) : this._dashGicon;
        this._dashIcon = null;
        this._createDashIcon = null;
    }

    /**
     * @param {number} size - icon size, in logical pixels
     * @returns {St.Icon}
     */
    create(size) {
        return this._restyle(new St.Icon({icon_size: size}), this._dockGicon);
    }

    _restyle(icon, gicon) {
        icon.gicon = gicon;
        icon.style_class = STYLE_CLASS;
        return icon;
    }

    // The shell's dash builds its Show Apps icon again whenever its icon size
    // changes. Its own function still makes the actor, since the dash keeps
    // track of that one; only the picture and the style class are replaced.
    overrideDash() {
        const dashIcon = Main.overview.dash?.showAppsButton?.child;
        if (!dashIcon?.createIcon || this._dashIcon)
            return;

        this._dashIcon = dashIcon;
        this._createDashIcon = dashIcon.createIcon;
        dashIcon.createIcon = size => this._restyle(this._createDashIcon(size), this._dashGicon);
        dashIcon.update();
    }

    restoreDash() {
        const dashIcon = this._dashIcon;
        if (!dashIcon)
            return;

        dashIcon.createIcon = this._createDashIcon;
        this._dashIcon = null;
        this._createDashIcon = null;
        // Gone already when the shell itself is shutting down.
        if (Main.overview.dash?.showAppsButton?.child === dashIcon)
            dashIcon.update();
    }
}
