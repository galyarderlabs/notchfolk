// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import {VERTICAL} from '../compat.js';
import {smallCover} from '../widgets.js';
import {PHOTO_INTERVAL_MS, PHOTO_SOURCE, firstReadablePhoto, photoNames, photoRotation} from './photoRules.js';

const SOURCES = new WeakMap();
const PRIORITY = GLib.PRIORITY_LOW;
const ATTRIBUTES = 'standard::name,standard::type';

Gio._promisify(Gio.File.prototype, 'query_info_async');
Gio._promisify(Gio.File.prototype, 'enumerate_children_async');
Gio._promisify(Gio.FileEnumerator.prototype, 'next_files_async');
Gio._promisify(Gio.FileEnumerator.prototype, 'close_async');

async function listPhotos(directory, cancellable) {
    const enumerator = await directory.enumerate_children_async(ATTRIBUTES,
        Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, PRIORITY, cancellable);
    const names = [];
    try {
        while (!cancellable.is_cancelled()) {
            const batch = await enumerator.next_files_async(64, PRIORITY, cancellable);
            if (!batch.length)
                break;
            for (const item of batch) {
                if (item.get_file_type() === Gio.FileType.REGULAR)
                    names.push(item.get_name());
            }
        }
    } finally {
        await enumerator.close_async(PRIORITY, null);
    }
    return photoNames(names).map(name => directory.get_child(name).get_path());
}

/** Loads a photo or rotates the images in its source folder. */
class PhotoSource {
    constructor(settings, path) {
        this._settings = settings;
        this._path = path;
        this._listeners = new Set();
        this._picture = null;
        this._settingsId = path === undefined
            ? settings.connect(`changed::${PHOTO_SOURCE}`, () => this._refresh(true)) : 0;
        this._refresh(true);
    }

    subscribe(callback) {
        this._listeners.add(callback);
        callback(this._picture, this._status);
        return () => {
            this._listeners.delete(callback);
            if (!this._listeners.size) {
                this._stop();
                if (this._settingsId) {
                    this._settings.disconnect(this._settingsId);
                    SOURCES.delete(this._settings);
                }
            }
        };
    }

    _publish(picture, status = '') {
        this._picture = picture;
        this._status = status;
        for (const callback of this._listeners)
            callback(picture, status);
    }

    _stop() {
        this._request?.cancel();
        this._request = null;
        if (this._timer)
            GLib.Source.remove(this._timer);
        this._timer = 0;
    }

    async _refresh(changed) {
        this._stop();
        const path = this._path ?? this._settings.get_string(PHOTO_SOURCE);
        if (!GLib.path_is_absolute(path)) {
            this._publish(null, 'Choose a photo');
            return;
        }
        if (changed)
            this._publish(null, 'Loading photo…');
        const request = this._request = new Gio.Cancellable();
        const file = Gio.File.new_for_path(path);
        let folder = false;
        let picture = null;
        try {
            const info = await file.query_info_async('standard::type', Gio.FileQueryInfoFlags.NONE, PRIORITY, request);
            const kind = info.get_file_type();
            folder = kind === Gio.FileType.DIRECTORY;
            const paths = folder ? photoRotation(await listPhotos(file, request), Date.now()) :
                kind === Gio.FileType.REGULAR ? [path] : [];
            picture = await firstReadablePhoto(paths, smallCover, () => request.is_cancelled());
        } catch {
            // A removed or unreadable source has the same placeholder as an empty folder.
        }
        if (request.is_cancelled())
            return;
        this._request = null;
        if (folder) {
            const delay = PHOTO_INTERVAL_MS - Date.now() % PHOTO_INTERVAL_MS;
            this._timer = GLib.timeout_add(PRIORITY, delay, () => {
                this._timer = 0;
                this._refresh(false);
                return GLib.SOURCE_REMOVE;
            });
        }
        this._publish(picture, 'No photo available');
    }
}

async function wallpaperPreview(show) {
    const background = new Gio.Settings({schema_id: 'org.gnome.desktop.background'});
    const file = Gio.File.new_for_uri(background.get_string('picture-uri'));
    const path = file.get_path();
    const thumbnail = path && await smallCover(path);
    if (thumbnail)
        show({path, thumbnail});
}

export function buildPhotoCard(settings, path, open, preview) {
    let current = null;
    let sharing = false;
    let disposed = false;
    const placeholder = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-photos-empty',
        y_align: Clutter.ActorAlign.CENTER, x_align: Clutter.ActorAlign.CENTER});
    placeholder.add_child(new St.Icon({icon_name: 'image-x-generic-symbolic', style_class: 'notchfolk-photos-icon'}));
    const caption = new St.Label({text: preview ? 'Photos' : 'Choose a photo',
        x_align: Clutter.ActorAlign.CENTER});
    placeholder.add_child(caption);
    let currentStatus = caption.text;
    const card = new St.Button({child: placeholder, can_focus: !preview,
        button_mask: (St.ButtonMask.PRIMARY ?? St.ButtonMask.ONE) |
            (St.ButtonMask.SECONDARY ?? St.ButtonMask.THREE),
        style_class: 'notchfolk-desktop-widget photos small', accessible_name: 'Choose a photo', clip_to_allocation: true});
    const render = () => {
        const picture = sharing ? null : current;
        placeholder.visible = !picture;
        if (picture) {
            const uri = Gio.File.new_for_path(picture.thumbnail).get_uri().replace(/"/g, '%22');
            card.style = `background-image: url("${uri}"); background-size: cover; border-width: 0;`;
        } else {
            card.style = null;
            caption.text = sharing ? 'Hidden for privacy' : currentStatus;
        }
        card.accessible_name = picture ? `Open ${GLib.path_get_basename(picture.path)}` : caption.text;
    };
    const show = (picture, status = preview ? 'Photos' : 'Choose a photo') => {
        if (disposed)
            return;
        current = picture;
        currentStatus = status;
        render();
    };
    card.setPrivate = hidden => {
        if (sharing === hidden)
            return;
        sharing = hidden;
        render();
    };
    card.connect('destroy', () => (disposed = true));
    if (preview) {
        wallpaperPreview(show).catch(() => {});
    } else {
        let source = path === undefined ? SOURCES.get(settings) : null;
        if (!source) {
            source = new PhotoSource(settings, path);
            if (path === undefined)
                SOURCES.set(settings, source);
        }
        card.connect('destroy', source.subscribe(show));
        card.connect('clicked', (_card, button) => {
            if (!sharing)
                open('photos', button !== 3 && current ? Gio.File.new_for_path(current.path).get_uri() : null);
        });
    }
    return card;
}
