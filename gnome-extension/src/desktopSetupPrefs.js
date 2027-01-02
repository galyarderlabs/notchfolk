// SPDX-License-Identifier: GPL-3.0-or-later

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

import {ACTIVITIES, activeProfile, changeActivityProfile, saveActivityDesktop} from './activityProfiles.js';
import {DESKTOP_PROFILES, resolveDesktopProfile} from './desktopProfiles.js';

function button(label, action) {
    const widget = new Gtk.Button({label, valign: Gtk.Align.CENTER});
    widget.connect('clicked', action);
    return widget;
}

function wallpaperSources(directory) {
    const source = Gio.SettingsSchemaSource.get_default();
    return {
        background: new Gio.Settings({schema_id: 'org.gnome.desktop.background'}),
        controls: resolveDesktopProfile(DESKTOP_PROFILES.controlCenter, directory)?.settings(),
        lock: source.lookup('org.gnome.desktop.screensaver', true)?.has_key('picture-uri')
            ? new Gio.Settings({schema_id: 'org.gnome.desktop.screensaver'})
            : null,
    };
}

export function desktopSetupGroup(window, settings, directory) {
    const group = new Adw.PreferencesGroup({title: 'Desktop setup'});
    const setup = new Adw.ActionRow({title: 'Set up your desktop',
        subtitle: 'Preview the island, wallpaper, widgets, and Assistant shortcut'});
    setup.add_suffix(button('Open…', () => showDesktopSetup(window, settings, directory)));
    group.add(setup);

    const names = Object.keys(ACTIVITIES);
    const profiles = new Adw.ComboRow({title: 'Activity profile',
        subtitle: 'Personal restores the desktop settings the profile changed',
        model: Gtk.StringList.new(names.map(name => ACTIVITIES[name].title)),
        selected: names.indexOf(activeProfile(settings))});
    profiles.connect('notify::selected', () => {
        try {
            changeActivityProfile(settings, names[profiles.selected], wallpaperSources(directory));
            profiles.subtitle = ACTIVITIES[names[profiles.selected]].quiet
                ? 'Do Not Disturb is available for this profile and can be turned off manually'
                : 'Personal restores the desktop settings the profile changed';
        } catch (error) {
            profiles.selected = names.indexOf(activeProfile(settings));
            profiles.subtitle = error.message;
        }
    });
    group.add(profiles);
    return group;
}

export function showDesktopSetup(window, settings, directory) {
    const dialog = new Adw.MessageDialog({transient_for: window, modal: true,
        heading: 'Set up your desktop',
        body: `Preview and save choices for the ${ACTIVITIES[activeProfile(settings)].title} profile.`});
    const content = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 10});
    const preview = new Gtk.Overlay({height_request: 140, css_classes: ['card'], overflow: Gtk.Overflow.HIDDEN});
    const sources = wallpaperSources(directory);
    const {background, controls, lock} = sources;
    const appearance = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
    const currentUri = background.get_string(appearance.get_string('color-scheme') === 'prefer-dark'
        ? 'picture-uri-dark' : 'picture-uri');
    const picture = new Gtk.Picture({content_fit: Gtk.ContentFit.COVER, can_shrink: true});
    preview.set_child(picture);
    const sketch = new Gtk.DrawingArea({hexpand: true, vexpand: true});
    preview.add_overlay(sketch);
    content.append(preview);

    const options = new Gtk.ListBox({selection_mode: Gtk.SelectionMode.NONE, css_classes: ['boxed-list']});
    content.append(options);
    const choose = (title, labels, index) => {
        const row = new Adw.ComboRow({title, model: Gtk.StringList.new(labels), selected: index});
        options.append(row);
        return row;
    };

    const shapes = ['pill', 'notch'];
    const materials = ['crystal', 'glass', 'clear', 'black'];
    const shape = choose('Island shape', ['Pill', 'Notch'], Math.max(0, shapes.indexOf(settings.get_string('island-shape'))));
    const material = choose('Island material', ['Crystal', 'Glass', 'Clear Glass', 'Black'],
        Math.max(0, materials.indexOf(settings.get_string('island-theme'))));
    const wallpapers = directory.resolve_relative_path('appearance/wallpapers');
    const images = [['misty-coast.jpg', 'Misty Coast'], ['cloud-forest.jpg', 'Cloud Forest'],
        ['turquoise-lake.jpg', 'Turquoise Lake'], ['turquoise-coast.jpg', 'Turquoise Coast'], ['snow-peaks.jpg', 'Snow Peaks']]
        .map(([name, title]) => [wallpapers.get_child(name), title]).filter(([file]) => file.query_exists(null));
    const wallpaper = choose('Wallpaper', ['Keep current wallpaper', ...images.map(([, title]) => title)], 0);
    const widgets = choose('Desktop widgets', ['Show', 'Hide'], settings.get_boolean('desktop-widgets') ? 0 : 1);
    const assistant = choose('Assistant shortcut', ['Show', 'Hide'], settings.get_boolean('top-bar-assistant') ? 0 : 1);
    assistant.subtitle = 'Provider and sign-in are configured separately in Assistant settings';

    // A small diagram over the selected wallpaper, rendered without changing the session.
    sketch.set_draw_func((_actor, cr, width, height) => {
        const rounded = (x, y, w, h, r) => {
            for (const [dx, dy, angle] of [[w - r, r, -0.5], [w - r, h - r, 0], [r, h - r, 0.5], [r, r, 1]])
                cr.arc(x + dx, y + dy, r, Math.PI * angle, Math.PI * (angle + 0.5));
            cr.closePath();
        };
        cr.setSourceRGBA(0.09, 0.12, 0.18, 0.34);
        cr.rectangle(0, 0, width, 14);
        cr.fill();
        const pill = shape.selected === 0;
        const surface = [[0.55, 0.68, 0.79, 0.55], [0.16, 0.22, 0.31, 0.8],
            [0.58, 0.67, 0.75, 0.33], [0.06, 0.07, 0.09, 1]][material.selected];
        cr.setSourceRGBA(...surface);
        rounded((width - 86) / 2, pill ? 4 : -7, 86, pill ? 16 : 25, pill ? 8 : 7);
        cr.fill();
        if (widgets.selected === 0) {
            cr.setSourceRGBA(0.13, 0.19, 0.27, 0.6);
            for (const [x, y, w] of [[12, 26, 28], [45, 26, 28], [12, 59, 28], [45, 59, 28], [12, 92, 61]]) {
                rounded(x, y, w, 28, 6);
                cr.fill();
            }
        }
        if (assistant.selected === 0) {
            cr.setSourceRGBA(1, 1, 1, 0.9);
            cr.moveTo(width - 28, 5);
            cr.lineTo(width - 26, 8);
            cr.lineTo(width - 23, 10);
            cr.lineTo(width - 26, 12);
            cr.lineTo(width - 28, 15);
            cr.lineTo(width - 30, 12);
            cr.lineTo(width - 33, 10);
            cr.lineTo(width - 30, 8);
            cr.fill();
        }
        rounded(width * 0.25, height - 15, width * 0.5, 10, 5);
        cr.setSourceRGBA(0.65, 0.72, 0.82, 0.45);
        cr.fill();
    });
    const refreshWallpaper = () => {
        const file = images[wallpaper.selected - 1]?.[0] ??
            (currentUri.startsWith('file:') ? Gio.File.new_for_uri(currentUri) : null);
        picture.set_file(file);
    };
    refreshWallpaper();
    wallpaper.connect('notify::selected', refreshWallpaper);
    for (const row of [shape, material, widgets, assistant])
        row.connect('notify::selected', () => sketch.queue_draw());

    dialog.set_extra_child(content);
    dialog.add_response('skip', 'Skip');
    dialog.add_response('apply', 'Apply choices');
    dialog.set_close_response('skip');
    dialog.set_response_appearance('apply', Adw.ResponseAppearance.SUGGESTED);
    dialog.connect('response::apply', () => {
        try {
            const changes = [];
            const stage = (source, key, type, next) => {
                const before = source.get_value(key);
                const value = new GLib.Variant(type, next);
                changes.push({source, key, before, value});
            };
            stage(settings, 'island-shape', 's', shapes[shape.selected]);
            stage(settings, 'island-theme', 's', materials[material.selected]);
            stage(settings, 'desktop-widgets', 'b', widgets.selected === 0);
            stage(settings, 'top-bar-assistant', 'b', assistant.selected === 0);
            const selected = images[wallpaper.selected - 1]?.[0];
            if (selected) {
                const uri = selected.get_uri();
                if (controls) {
                    stage(controls, 'light-wallpaper', 's', uri);
                    stage(controls, 'dark-wallpaper', 's', uri);
                }
                stage(background, 'picture-uri', 's', uri);
                stage(background, 'picture-uri-dark', 's', uri);
                if (lock?.is_writable('picture-uri'))
                    stage(lock, 'picture-uri', 's', uri);
            }
            saveActivityDesktop(settings, changes, sources);
        } catch (error) {
            const failure = new Adw.MessageDialog({transient_for: window, modal: true,
                heading: 'Desktop setup could not be applied', body: error.message});
            failure.add_response('close', 'Close');
            failure.set_close_response('close');
            failure.present();
        }
    });
    dialog.present();
    return dialog;
}
