// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {profileSettings} from '../../gnome-extension/src/desktopProfiles.js';

const dir = GLib.build_filenamev([
    GLib.get_tmp_dir(),
    `notchfolk-empty-schemas-${GLib.uuid_string_random()}`,
]);
const schemas = GLib.build_filenamev([dir, 'schemas']);
GLib.mkdir_with_parents(schemas, 0o700);

try {
    const settings = profileSettings(
        Gio.File.new_for_path(dir),
        'org.gnome.shell.extensions.notchfolk.macos-control-center');
    if (!settings.settings_schema.has_key('appearance-enabled'))
        throw new Error('The system schema fallback did not expose appearance-enabled');
    print('desktopProfiles: system schema fallback passed');
} finally {
    Gio.File.new_for_path(schemas).delete(null);
    Gio.File.new_for_path(dir).delete(null);
}
