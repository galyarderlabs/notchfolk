// SPDX-License-Identifier: GPL-3.0-or-later

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

const BUS_NAME = 'io.galyarderlabs.notchfolk.Daemon';
const OBJECT_PATH = '/io/galyarderlabs/notchfolk/Daemon';
const FORMAT = 'notchfolk-app-backup';
const MAX_BYTES = 5 * 1024 * 1024;
const CATEGORIES = {
    notes: {label: 'Desktop Note'},
    tasks: {label: 'Tasks', bus: 'Todo1'},
    reminders: {label: 'Reminders', bus: 'Reminders1'},
    calendar: {label: 'Local calendar', bus: 'Calendar1'},
    calories: {label: 'Calorie log', bus: 'Calories1'},
    water: {label: 'Water log', bus: 'Water1'},
    favorites: {label: 'Favorite apps'},
};

function callBackup(category, method, params = null) {
    return new Promise((resolve, reject) => {
        Gio.DBus.session.call(BUS_NAME, OBJECT_PATH, `io.galyarderlabs.notchfolk.${CATEGORIES[category].bus}`,
            method, params, null, Gio.DBusCallFlags.NONE, 15000, null, (connection, result) => {
                try {
                    resolve(connection.call_finish(result).deep_unpack());
                } catch (error) {
                    Gio.DBusError.strip_remote_error(error);
                    reject(error);
                }
            });
    });
}

function chooseFile(window, category = '') {
    return new Promise(resolve => {
        const dialog = new Gtk.FileChooserNative({transient_for: window, modal: true,
            title: category ? 'Save NotchFolk backup' : 'Open NotchFolk backup',
            action: category ? Gtk.FileChooserAction.SAVE : Gtk.FileChooserAction.OPEN});
        if (category)
            dialog.set_current_name(`NotchFolk-${category}.json`);
        dialog.connect('response', (_dialog, response) => {
            const file = response === Gtk.ResponseType.ACCEPT ? dialog.get_file() : null;
            dialog.destroy();
            resolve(file);
        });
        dialog.show();
    });
}

export function appBackupGroup(window, settings) {
    const group = new Adw.PreferencesGroup({title: 'NotchFolk Backup'});
    const selector = new Adw.ComboRow({title: 'Data to export',
        model: Gtk.StringList.new(Object.values(CATEGORIES).map(({label}) => label))});
    group.add(selector);
    const actions = new Adw.ActionRow({title: 'Local backup',
        subtitle: 'Export one category or restore it from a backup file'});
    const save = new Gtk.Button({label: 'Export…', valign: Gtk.Align.CENTER});
    const open = new Gtk.Button({label: 'Restore…', valign: Gtk.Align.CENTER});
    const shell = new Gio.Settings({schema_id: 'org.gnome.shell'});
    const note = 'desktop-widget-note';
    const favorites = 'favorite-apps';
    const withButtons = async action => {
        save.sensitive = open.sensitive = false;
        try {
            await action();
        } catch (error) {
            const message = new Adw.MessageDialog({transient_for: window, modal: true,
                heading: 'NotchFolk backup', body: error.message});
            message.add_response('close', 'Close');
            message.set_close_response('close');
            message.present();
        } finally {
            save.sensitive = open.sensitive = true;
        }
    };
    save.connect('clicked', () => withButtons(async () => {
        const category = Object.keys(CATEGORIES)[selector.selected];
        const file = await chooseFile(window, category);
        if (!file)
            return;
        let data;
        if (category === 'notes')
            data = settings.get_string(note);
        else if (category === 'favorites')
            data = shell.get_strv(favorites);
        else {
            const [payload] = await callBackup(category, 'ExportBackup');
            data = JSON.parse(payload);
        }
        const bytes = new TextEncoder().encode(JSON.stringify({format: FORMAT, version: 1, category, data}, null, 2));
        if (bytes.length > MAX_BYTES)
            throw new Error('This category is too large to back up.');
        file.replace_contents(bytes, null, false,
            Gio.FileCreateFlags.PRIVATE | Gio.FileCreateFlags.REPLACE_DESTINATION, null);
        actions.subtitle = `${CATEGORIES[category].label} backup saved`;
    }));
    open.connect('clicked', () => withButtons(async () => {
        const file = await chooseFile(window);
        if (!file)
            return;
        if (file.query_info('standard::size', Gio.FileQueryInfoFlags.NONE, null).get_size() > MAX_BYTES)
            throw new Error('This backup is too large.');
        const [, bytes] = file.load_contents(null);
        if (bytes.length > MAX_BYTES)
            throw new Error('This backup is too large.');
        const backup = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
        if (backup?.format !== FORMAT || backup.version !== 1 ||
            !Object.hasOwn(CATEGORIES, backup.category) || !Object.hasOwn(backup, 'data'))
            throw new Error('This file is not a supported NotchFolk backup.');
        const {category, data} = backup;
        if (category === 'notes' && (typeof data !== 'string' || [...data].length > 4096 || data.includes('\0')))
            throw new Error('The backup has an invalid Desktop Note.');
        if (category === 'favorites' && (!Array.isArray(data) || data.length > 512 ||
            data.some(id => typeof id !== 'string' || !id.endsWith('.desktop') || /[/\0]/.test(id))))
            throw new Error('The backup has an invalid favorite apps list.');
        const missing = category === 'favorites' ? data.filter(id => !Gio.DesktopAppInfo.new(id)).length : 0;
        const label = CATEGORIES[category].label;
        const dialog = new Adw.MessageDialog({transient_for: window, modal: true, heading: `Restore ${label}?`,
            body: `This replaces the current ${label.toLowerCase()} on this computer.` +
                (missing ? ` ${missing} favorite apps are unavailable. Install them to make them appear in the Dock.` : '')});
        dialog.add_response('cancel', 'Cancel');
        dialog.add_response('restore', 'Restore');
        dialog.set_response_appearance('restore', Adw.ResponseAppearance.DESTRUCTIVE);
        dialog.set_default_response('cancel');
        dialog.set_close_response('cancel');
        const confirmed = await new Promise(resolve => {
            dialog.connect('response', (_dialog, response) => resolve(response === 'restore'));
            dialog.present();
        });
        if (!confirmed)
            return;
        if (category === 'notes') {
            if (!settings.set_string(note, data))
                throw new Error('Could not restore the Desktop Note.');
        } else if (category === 'favorites') {
            if (!shell.set_strv(favorites, [...new Set(data)]))
                throw new Error('Could not restore favorite apps.');
        } else {
            await callBackup(category, 'RestoreBackup', new GLib.Variant('(s)', [JSON.stringify(data)]));
        }
        actions.subtitle = `${label} restored`;
    }));
    actions.add_suffix(save);
    actions.add_suffix(open);
    group.add(actions);
    return group;
}
