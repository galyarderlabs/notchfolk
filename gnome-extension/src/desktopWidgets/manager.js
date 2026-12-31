// SPDX-License-Identifier: GPL-3.0-or-later

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import Clutter from 'gi://Clutter';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as ModalDialog from 'resource:///org/gnome/shell/ui/modalDialog.js';

import {protectContent} from '../privateContent.js';
import {VERTICAL} from '../compat.js';
import {GlassBackdrop} from '../glass.js';
import {lookOf} from '../theme.js';
import {buildCard, TYPES} from './cards.js';
import {NOTE_KEY} from './essentials.js';
import {choosePhoto} from './photoPicker.js';
import {WidgetEditor} from './editor.js';
import {DesktopLayer, monitors, readMonitorIds} from './layer.js';
import {bounds, parseLayout, placeCards} from './layout.js';

const ENABLED = 'desktop-widgets';
const LAYOUT = 'desktop-widgets-layout';
const STYLE = 'desktop-widgets-monochrome';
const MATERIAL = 'desktop-widgets-material';
const EDITOR_REQUEST = 'desktop-widgets-editor-request';
const GALLERY_GEOMETRY = 'desktop-widgets-gallery-geometry';
const SHORTCUT = 'shortcut-desktop-widgets';
const CRYSTAL = {...lookOf('crystal').blur, radius: 31, lo: 0.035, span: 0.92,
    small: 1.16, large: 1.16, sheen: 0.035, rim: 0.11, rimWidth: 1.3, grain: 0.015};

export class DesktopWidgets {
    constructor(settings, desktop, daemon, openPage, onVitalsVisible, getDockRect = () => null) {
        this._getDockRect = getDockRect;
        this._settings = settings;
        this._desktop = desktop;
        this._daemon = daemon;
        this._openPage = openPage;
        this._onVitalsVisible = onVitalsVisible;
        this._vitalsVisible = false;
        this._signals = [];
        this._menuItems = new Map();
        this._cards = new Map();
        this._privateCards = new Set();
        this._enabledId = settings.connect(`changed::${ENABLED}`, () => this._syncEnabled());
        this._syncEnabled();
    }

    set sharing(sharing) {
        this._sharing = sharing;
        for (const card of this._privateCards)
            card.setPrivate(sharing);
        this._noteDialog?.setPrivate(sharing);
    }

    setDaemon(daemon) {
        this._editor?.destroy();
        this._noteDialog?.destroy();
        this._clearCards();
        this._daemon = daemon;
        this._render();
    }

    _connect(object, signal, callback) {
        this._signals.push([object, object.connect(signal, callback)]);
    }

    _syncEnabled() {
        if (!this._settings.get_boolean(ENABLED)) {
            this._stop();
            return;
        }
        if (this._signals.length)
            return;
        const sync = () => this._syncVisibility();
        this._connect(this._settings, `changed::${EDITOR_REQUEST}`, () => this.openEditor());
        // GSettings only emits changed for keys read after the signal is connected.
        this._settings.get_uint(EDITOR_REQUEST);
        const topology = () => {
            this._editor?.destroy();
            this._attachMenus();
            this._refreshMonitorIds();
        };
        this._connect(Main.sessionMode, 'updated', sync);
        this._connect(Main.overview, 'showing', sync);
        this._connect(Main.overview, 'hidden', sync);
        this._connect(Main.layoutManager, 'monitors-changed', topology);
        this._connect(global.display, 'workareas-changed', () => {
            this._editor?.destroy();
            this._render();
        });
        const backgrounds = Main.layoutManager._backgroundGroup;
        if (backgrounds) {
            this._connect(backgrounds, 'child-added', () => {
                this._menuIdle ||= GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                    this._menuIdle = 0;
                    this._attachMenus();
                    return GLib.SOURCE_REMOVE;
                });
            });
        }
        this._a11y = new Gio.Settings({schema_id: 'org.gnome.desktop.a11y.interface'});
        this._connect(this._a11y, 'changed::high-contrast', () => this._render());
        this._connect(this._settings, `changed::${LAYOUT}`, () => this._render());
        const surface = () => {
            const monochrome = this._settings.get_boolean(STYLE);
            const material = this._settings.get_string(MATERIAL);
            return monochrome ? 'monochrome' : material;
        };
        let lastSurface;
        const syncSurface = () => {
            const next = surface();
            if (next !== lastSurface) {
                lastSurface = next;
                this._render();
            }
        };
        this._connect(this._settings, `changed::${STYLE}`, syncSurface);
        this._connect(this._settings, `changed::${MATERIAL}`, syncSurface);
        lastSurface = surface();
        this._connect(this._desktop, 'changed::color-scheme', () => this._render());
        Main.wm.addKeybinding(SHORTCUT, this._settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL, () => this.openEditor());
        this._refreshMonitorIds();
        this._syncVisibility();
    }

    _refreshMonitorIds() {
        this._monitorRequest?.cancel();
        this._monitorIds = null;
        this._clearCards();
        this._monitorRequest = new Gio.Cancellable();
        readMonitorIds(this._monitorRequest, ids => {
            this._monitorRequest = null;
            this._monitorIds = ids;
            this._render();
        });
    }

    _syncVisibility() {
        if (Main.sessionMode.isLocked || Main.sessionMode.currentMode === 'unlock-dialog') {
            this._editor?.destroy();
            this._noteDialog?.destroy();
            this._clearMenus();
            this._clearCards();
            this._layer?.destroy();
            this._layer = null;
            return;
        }
        if (Main.overview.visible) {
            this._editor?.destroy();
            this._noteDialog?.destroy();
            this._layer?.actor.hide();
            this._setVitalsVisible(false);
            return;
        }
        if (!this._layer) {
            try {
                this._layer = new DesktopLayer();
            } catch (error) {
                console.warn(`Notchfolk desktop widgets unavailable: ${error.message}`);
                return;
            }
            this._attachMenus();
        }
        this._render();
        if (!this._editor)
            this._layer.actor.show();
    }

    dockGeometryChanged() {
        if (!this._layer || this._dockLayoutIdle)
            return;
        this._dockLayoutIdle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._dockLayoutIdle = 0;
            this._editor?.setDockRect(this._getDockRect());
            this._render();
            return GLib.SOURCE_REMOVE;
        });
    }

    _clearMenus() {
        for (const item of this._menuItems.values())
            item.destroy();
        this._menuItems.clear();
    }

    _attachMenus() {
        if (!this._layer)
            return;
        for (const manager of Main.layoutManager._bgManagers ?? []) {
            const menu = manager.backgroundActor?._backgroundMenu;
            if (!menu || this._menuItems.has(menu))
                continue;
            const item = menu.addAction('Edit Desktop Widgets…', () => this.openEditor());
            this._menuItems.set(menu, item);
            item.actor.connect('destroy', () => this._menuItems.delete(menu));
        }
    }

    _setVitalsVisible(visible) {
        if (visible === this._vitalsVisible)
            return;
        this._vitalsVisible = visible;
        this._onVitalsVisible(visible);
    }

    _clearCards() {
        this._setVitalsVisible(false);
        for (const card of this._cards.values())
            this._destroyCard(card);
        this._cards.clear();
    }

    _destroyCard({actor, backdrop}) {
        backdrop?.destroy();
        actor.destroy();
    }

    _render() {
        if (!this._layer || !this._daemon || !this._monitorIds)
            return;
        const displays = monitors(this._monitorIds, this._getDockRect());
        const {cards} = parseLayout(this._settings.get_string(LAYOUT), TYPES);
        const {placed} = placeCards(cards, displays);
        const ids = new Set(placed.map(card => card.id));
        for (const [id, card] of this._cards) {
            if (!ids.has(id)) {
                this._destroyCard(card);
                this._cards.delete(id);
            }
        }
        for (const card of placed) {
            let existing = this._cards.get(card.id);
            if (existing && (existing.type !== card.type || existing.size !== card.size ||
                existing.photoSource !== card.photoSource)) {
                this._destroyCard(existing);
                this._cards.delete(card.id);
                existing = null;
            }
            if (!existing) {
                try {
                    const actor = this._buildCard(card);
                    this._layer.actor.add_child(actor);
                    existing = {actor, type: card.type, size: card.size, photoSource: card.photoSource};
                    this._cards.set(card.id, existing);
                } catch (error) {
                    console.warn(`Notchfolk could not create ${card.type} widget: ${error.message}`);
                    continue;
                }
            }
            const {area, grid} = displays.find(monitor => monitor.id === card.monitor);
            const {x, y, width, height} = bounds(card, grid);
            existing.actor.set_position(area.x + x, area.y + y);
            existing.actor.set_size(width, height);
            const crystal = this._styleCard(existing.actor);
            if (crystal) {
                if (!existing.backdrop) {
                    existing.backdrop = new GlassBackdrop({wallpaperOnly: true});
                    this._layer.actor.insert_child_below(existing.backdrop, existing.actor);
                    existing.backdrop.look = CRYSTAL;
                }
                const stageX = area.x + x;
                const stageY = area.y + y;
                const radius = 28 * St.ThemeContext.get_for_stage(global.stage).scale_factor;
                existing.backdrop.set_position(stageX, stageY);
                existing.backdrop.place({stageX, stageY, width, height, left: 0, right: width,
                    radius, crown: radius, reach: 4, open: 1});
            } else if (existing.backdrop) {
                existing.backdrop.destroy();
                existing.backdrop = null;
            }
        }
        this._setVitalsVisible(!Main.overview.visible && [...this._cards.values()].some(card => card.type === 'vitals'));
    }

    _styleCard(actor) {
        const monochrome = this._settings.get_boolean(STYLE);
        const highContrast = this._a11y.get_boolean('high-contrast');
        const crystal = !monochrome && !highContrast && !actor.has_style_class_name('photos') &&
            this._settings.get_string(MATERIAL) === 'crystal';
        for (const [name, enabled] of [
            ['dark', this._desktop.get_string('color-scheme') === 'prefer-dark'],
            ['monochrome', monochrome],
            ['high-contrast', highContrast],
            ['crystal', crystal],
        ]) {
            if (enabled)
                actor.add_style_class_name(name);
            else
                actor.remove_style_class_name(name);
        }
        return crystal;
    }

    _buildCard(card, preview = false) {
        const actor = buildCard(card.type, card.size, {
            daemon: this._daemon, settings: this._settings, photoSource: card.photoSource, preview,
            openPage: (page, uri) => {
                if (this._editor || this._noteDialog)
                    return;
                if (page === 'notes')
                    this._editNote();
                else if (page === 'photos' && uri)
                    this._openPhoto(uri);
                else if (page === 'photos')
                    this._choosePhoto(card);
                else
                    this._openPage(page);
            },
        });
        if (actor.setPrivate) {
            this._privateCards.add(actor);
            actor.connect('destroy', () => this._privateCards.delete(actor));
            actor.setPrivate(Boolean(this._sharing));
        }
        this._styleCard(actor);
        return actor;
    }

    _choosePhoto(card) {
        if (this._photoPicker)
            return;
        this._photoPicker = choosePhoto(path => {
            this._photoPicker = null;
            if (!path)
                return;
            const raw = this._settings.get_string(LAYOUT);
            const {cards, unknown, writable} = parseLayout(raw, TYPES);
            const target = cards.find(item => item.id === card.id && item.type === 'photos');
            if (writable && target && target.photoSource === card.photoSource) {
                target.photoSource = path;
                this._settings.set_string(LAYOUT, JSON.stringify({version: 1, cards: [...cards, ...unknown]}));
            }
        }, message => {
            this._photoPicker = null;
            Main.notifyError('Photos', message);
        });
    }

    _openPhoto(uri) {
        const context = global.create_app_launch_context(0, -1);
        Gio.AppInfo.launch_default_for_uri_async(uri, context, null, (_source, result) => {
            try {
                Gio.AppInfo.launch_default_for_uri_finish(result);
            } catch {
                Main.notifyError('Photos', 'Could not open this photo in the default image viewer.');
            }
        });
    }

    _editNote() {
        if (this._sharing)
            return;
        const original = this._settings.get_string(NOTE_KEY);
        const dialog = new ModalDialog.ModalDialog({styleClass: 'notchfolk-note-editor'});
        this._noteDialog = dialog;
        dialog.connect('destroy', () => (this._noteDialog = null));
        dialog.contentLayout.add_child(new St.Label({text: 'Desktop Note', style_class: 'notchfolk-gallery-title'}));
        const entry = new St.Entry({text: original, hint_text: 'Write a note', can_focus: true,
            style_class: 'notchfolk-note-entry'});
        entry.clutter_text.set_single_line_mode(false);
        entry.clutter_text.set_activatable(false);
        entry.clutter_text.set_line_wrap(true);
        entry.clutter_text.set_max_length(4096);
        const scroller = new St.ScrollView({style_class: 'notchfolk-note-scroll',
            hscrollbar_policy: St.PolicyType.NEVER, vscrollbar_policy: St.PolicyType.AUTOMATIC});
        const field = new St.BoxLayout({...VERTICAL});
        field.add_child(entry);
        entry.x_expand = true;
        entry.clutter_text.connect('key-focus-in', () => scroller.add_style_pseudo_class('focus'));
        entry.clutter_text.connect('key-focus-out', () => scroller.remove_style_pseudo_class('focus'));
        scroller.set_child(field);
        dialog.contentLayout.add_child(scroller);
        dialog.setPrivate = protectContent(dialog.contentLayout, scroller);
        const message = new St.Label({visible: false});
        dialog.contentLayout.add_child(message);
        dialog.setInitialKeyFocus(entry);
        dialog.addButton({label: 'Cancel', key: Clutter.KEY_Escape, action: () => dialog.close()});
        dialog.addButton({label: 'Save', action: () => {
            if (this._sharing)
                return;
            if (this._settings.get_string(NOTE_KEY) === original && this._settings.set_string(NOTE_KEY, entry.get_text()))
                dialog.close();
            else {
                message.text = 'Reopen the note to edit the latest text.';
                message.show();
            }
        }});
        if (!dialog.open())
            dialog.destroy();
    }

    _readGalleryGeometry() {
        try {
            return this._settings.get_value(GALLERY_GEOMETRY).deep_unpack();
        } catch (error) {
            console.warn(`Notchfolk: could not read widget gallery geometry: ${error.message}`);
            return {};
        }
    }

    openEditor() {
        if (Main.sessionMode.isLocked || Main.overview.visible || !this._layer || this._editor ||
            this._noteDialog || !this._monitorIds || !this._daemon)
            return;
        const displays = monitors(this._monitorIds, this._getDockRect());
        const raw = this._settings.get_string(LAYOUT);
        const {cards, unknown, writable} = parseLayout(raw, TYPES);
        if (!writable) {
            Main.notify('Desktop Widgets', 'Restore the default layout in Notchfolk Preferences to edit widgets.');
            return;
        }
        if (!displays.length)
            return;
        this._editor = new WidgetEditor({
            cards, monitors: displays, monitorIndex: global.display.get_current_monitor(),
            loadGeometry: id => {
                const saved = this._readGalleryGeometry();
                const geometry = Object.hasOwn(saved, id) ? saved[id] : null;
                return geometry?.[2] > 0 && geometry[3] > 0 ? geometry : null;
            },
            saveGeometry: (id, geometry) => {
                try {
                    const saved = this._readGalleryGeometry();
                    this._settings.set_value(GALLERY_GEOMETRY,
                        new GLib.Variant('a{s(iiii)}', {...saved, [id]: geometry}));
                } catch (error) {
                    console.warn(`Notchfolk: could not save widget gallery geometry: ${error.message}`);
                }
            },
            buildCard: (card, preview) => this._buildCard(card, preview),
            commit: draft => this._settings.get_string(LAYOUT) === raw &&
                this._settings.set_string(LAYOUT, JSON.stringify({version: 1, cards: [...draft, ...unknown]})),
            closed: () => {
                this._editor = null;
                if (!Main.overview.visible)
                    this._layer?.actor.show();
            },
        });
        if (this._editor.open())
            this._layer.actor.hide();
        else
            this._editor.destroy();
    }

    _stop() {
        if (this._dockLayoutIdle)
            GLib.Source.remove(this._dockLayoutIdle);
        this._dockLayoutIdle = 0;
        this._photoPicker?.();
        this._photoPicker = null;
        if (this._signals.length)
            Main.wm.removeKeybinding(SHORTCUT);
        for (const [object, id] of this._signals)
            object.disconnect(id);
        this._signals = [];
        this._monitorRequest?.cancel();
        this._monitorRequest = this._monitorIds = null;
        if (this._menuIdle)
            GLib.Source.remove(this._menuIdle);
        this._menuIdle = 0;
        this._a11y = null;
        this._editor?.destroy();
        this._noteDialog?.destroy();
        this._clearMenus();
        this._clearCards();
        this._layer?.destroy();
        this._layer = null;
    }

    destroy() {
        this._settings.disconnect(this._enabledId);
        this._stop();
    }
}
