// SPDX-License-Identifier: GPL-3.0-or-later

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Pango from 'gi://Pango';
import Gtk from 'gi://Gtk';

import {installedThemes} from '../desktop/control-center/prefs.js';
import {DESKTOP_PROFILES, resolveDesktopProfile} from './desktopProfiles.js';
import {applyPreset, exportPreset, previewPreset} from './desktopPresets.js';

const MAX_BYTES = 256 * 1024;
const GROUPS = {desktop: 'Desktop and widgets', dock: 'Dock', controls: 'Control Center', glass: 'Glass effects'};

export function desktopPresetGroup(window, settings, directory) {
    const group = new Adw.PreferencesGroup({title: 'Desktop presets'});
    const status = new Adw.ActionRow({title: 'Save or restore your desktop setup',
        subtitle: 'Use a local file to keep a copy or move your setup to another computer'});
    const wallpapers = directory.resolve_relative_path('appearance/wallpapers');
    const sources = () => {
        const dock = resolveDesktopProfile(DESKTOP_PROFILES.dock, directory);
        const center = resolveDesktopProfile(DESKTOP_PROFILES.controlCenter, directory);
        return {desktop: settings, dock: dock?.settings(), controls: center?.settings(),
            glass: center?.settings(`${DESKTOP_PROFILES.controlCenter.schema}.glass`)};
    };
    let previous = null;
    const undo = new Gtk.Button({label: 'Undo', sensitive: false, valign: Gtk.Align.CENTER});

    const showError = error => {
        const dialog = new Adw.MessageDialog({transient_for: window, modal: true,
            heading: 'Desktop preset', body: error.message});
        dialog.add_response('close', 'Close');
        dialog.set_close_response('close');
        dialog.present();
    };
    const choose = (saving, action) => {
        const dialog = new Gtk.FileChooserNative({
            title: saving ? 'Save desktop preset' : 'Open desktop preset',
            transient_for: window, modal: true,
            action: saving ? Gtk.FileChooserAction.SAVE : Gtk.FileChooserAction.OPEN,
        });
        if (saving)
            dialog.set_current_name('Notchfolk Desktop.json');
        dialog.connect('response', (_dialog, response) => {
            const file = dialog.get_file();
            dialog.destroy();
            if (response !== Gtk.ResponseType.ACCEPT || !file)
                return;
            try {
                action(file);
            } catch (error) {
                showError(error);
            }
        });
        dialog.show();
    };
    const save = new Gtk.Button({label: 'Export…', valign: Gtk.Align.CENTER});
    save.connect('clicked', () => choose(true, file => {
        const data = exportPreset(sources(), wallpapers);
        file.replace_contents(new TextEncoder().encode(data), null, false, Gio.FileCreateFlags.PRIVATE, null);
        status.subtitle = 'Desktop preset saved';
    }));
    const open = new Gtk.Button({label: 'Import…', valign: Gtk.Align.CENTER});
    open.connect('clicked', () => choose(false, file => {
        if (file.query_info('standard::size', Gio.FileQueryInfoFlags.NONE, null).get_size() > MAX_BYTES)
            throw new Error('This desktop preset is too large.');
        const [, bytes] = file.load_contents(null);
        if (bytes.length > MAX_BYTES)
            throw new Error('This desktop preset is too large.');
        const monitors = window.get_display().get_monitors();
        const connectors = new Set(Array.from({length: monitors.get_n_items()}, (_, index) =>
            monitors.get_item(index).get_connector()).filter(Boolean));
        const themeCache = new Map();
        const themes = type => {
            if (!themeCache.has(type))
                themeCache.set(type, installedThemes(type));
            return themeCache.get(type);
        };
        const {changes, warnings} = previewPreset(new TextDecoder('utf-8', {fatal: true}).decode(bytes),
            sources(), {wallpapers, connectors, themes});
        const counts = new Map();
        for (const {group: name} of changes)
            counts.set(name, (counts.get(name) ?? 0) + 1);
        const lines = [...counts].map(([name, count]) => `${GROUPS[name]} — ${count} ${count === 1 ? 'change' : 'changes'}`);
        const dialog = new Adw.MessageDialog({transient_for: window, modal: true, heading: 'Apply desktop preset?',
            body: [...(lines.length ? lines : ['Your setup already matches the available settings.']), ...warnings].join('\n\n')});
        if (changes.length) {
            const detail = new Gtk.Label({xalign: 0, wrap: true, wrap_mode: Pango.WrapMode.WORD_CHAR,
                label: changes.map(({group: name, key, value}) => {
                    const setting = key.replaceAll('-', ' ');
                    const target = value.unpack();
                    let text;
                    if (key === 'desktop-widgets-layout')
                        text = `${JSON.parse(target).cards.length} widgets`;
                    else if (key.endsWith('-wallpaper') && target)
                        text = Gio.File.new_for_uri(target).get_basename();
                    else if (typeof target === 'boolean')
                        text = target ? 'On' : 'Off';
                    else if (Array.isArray(target))
                        text = target.length ? target.join(', ') : 'Default';
                    else
                        text = String(target || (target === 0 ? 0 : 'Default'));
                    return `${GROUPS[name]} · ${setting} → ${text}`;
                }).join('\n')});
            const scroll = new Gtk.ScrolledWindow({child: detail, hscrollbar_policy: Gtk.PolicyType.NEVER,
                max_content_height: 220, propagate_natural_height: true});
            dialog.set_extra_child(new Gtk.Expander({label: 'Show settings to apply', child: scroll}));
        }
        dialog.add_response('cancel', 'Cancel');
        if (changes.length)
            dialog.add_response('apply', 'Apply');
        dialog.set_default_response('cancel');
        dialog.set_close_response('cancel');
        dialog.connect('response', (_dialog, response) => {
            if (response !== 'apply')
                return;
            try {
                applyPreset(changes);
                previous = changes;
                undo.sensitive = true;
                status.subtitle = 'Preset applied. Undo is available while Settings is open.';
            } catch (error) {
                showError(error);
            }
        });
        dialog.present();
    }));
    undo.connect('clicked', () => {
        if (!previous)
            return;
        try {
            applyPreset(previous, true);
            previous = null;
            undo.sensitive = false;
            status.subtitle = 'Previous desktop settings restored';
        } catch (error) {
            showError(error);
        }
    });
    for (const button of [save, open, undo])
        status.add_suffix(button);
    group.add(status);
    return group;
}
