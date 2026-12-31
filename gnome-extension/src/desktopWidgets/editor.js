// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {VERTICAL, grabsKeyboard, iconSize} from '../compat.js';
import {TYPES} from './cards.js';
import {SIZE_NAMES, galleryChoices, galleryHeading} from './galleryRules.js';
import {bounds, dropPosition, firstFree, fits, placeCards} from './layout.js';

const MOVES = new Map([
    [Clutter.KEY_Left, [-1, 0]], [Clutter.KEY_Right, [1, 0]],
    [Clutter.KEY_Up, [0, -1]], [Clutter.KEY_Down, [0, 1]],
]);
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const fixed = props => new St.Widget({layout_manager: new Clutter.FixedLayout(), ...props});

function button(box, title, action, style_class = 'notchfolk-gallery-button') {
    const actor = new St.Button({label: title, style_class, can_focus: true, reactive: true});
    actor.connect('clicked', action);
    box.add_child(actor);
    return actor;
}

function disableInput(widget) {
    widget.reactive = false;
    if (widget instanceof St.Widget)
        widget.can_focus = false;
    for (const child of widget.get_children())
        disableInput(child);
}

export class WidgetEditor {
    constructor({cards, monitors, monitorIndex, buildCard, loadGeometry, saveGeometry, commit, closed}) {
        this.cards = cards.slice();
        this._monitors = monitors;
        this._monitor = monitors.find(monitor => monitor.index === monitorIndex) ?? monitors[0];
        this._buildCard = buildCard;
        this._loadGeometry = loadGeometry;
        this._saveGeometry = saveGeometry;
        this._selected = null;
        this._type = null;
        this._planes = new Map();
        this._widgets = new Map();
        this._items = new Map();
        this._previews = [];
        this._scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        this._root = fixed({reactive: true, accessible_name: 'Desktop Widgets editor'});
        this._root.add_constraint(new Clutter.BindConstraint({source: global.stage, coordinate: Clutter.BindCoordinate.ALL}));
        for (const monitor of monitors)
            this._addPlane(monitor);

        this._gallery = new St.BoxLayout({...VERTICAL, reactive: true, style_class: 'notchfolk-widget-gallery'});
        this._root.add_child(this._gallery);
        this._showGallery = button(this._root, 'Show Widget Gallery', () => this._setGalleryVisible(true),
            'notchfolk-gallery-button notchfolk-gallery-reveal');
        this._showGallery.visible = false;

        const header = new St.BoxLayout({style_class: 'notchfolk-gallery-header'});
        this._gallery.add_child(header);
        const title = new St.Label({text: 'Desktop Widgets', x_expand: true, reactive: true,
            style_class: 'notchfolk-gallery-title'});
        header.add_child(title);
        title.connect('button-press-event', (_actor, event) => this._beginGalleryDrag(event, false));
        this._root.connect('captured-event', (_actor, event) => {
            const drag = this._galleryDrag;
            if (!drag)
                return Clutter.EVENT_PROPAGATE;
            if (event.type() === Clutter.EventType.BUTTON_RELEASE && event.get_button() === 1) {
                this._galleryDrag = null;
                if (drag.changed)
                    this._rememberGallery();
                return Clutter.EVENT_STOP;
            }
            if (event.type() !== Clutter.EventType.MOTION)
                return Clutter.EVENT_PROPAGATE;
            const [pointerX, pointerY] = event.get_coords();
            const dx = pointerX - drag.pointerX;
            const dy = pointerY - drag.pointerY;
            const {x, y, width, height} = drag.rect;
            this._applyGallery(drag.resize
                ? {x, y, width: width + dx, height: height + dy}
                : {x: x + dx, y: y + dy, width, height}, drag.resize);
            const rect = this._galleryRect;
            drag.changed = x !== rect.x || y !== rect.y || width !== rect.width || height !== rect.height;
            return Clutter.EVENT_STOP;
        });
        if (monitors.length > 1) {
            this._displays = monitors.map((monitor, i) => [monitor, button(header, `Display ${i + 1}`, () => {
                this._monitor = monitor;
                this._positionGallery();
                this._updateGallery();
                this._updateControls();
            })]);
        }
        button(header, 'Hide Gallery', () => this._setGalleryVisible(false));

        const body = new St.BoxLayout({style_class: 'notchfolk-gallery-body', y_expand: true, clip_to_allocation: true});
        this._gallery.add_child(body);
        const sidebar = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-gallery-sidebar'});
        body.add_child(sidebar);
        this._search = new St.Entry({hint_text: 'Search widgets', can_focus: true,
            primary_icon: new St.Icon({icon_name: 'system-search-symbolic', style_class: 'notchfolk-widget-icon'}),
            style_class: 'notchfolk-gallery-search'});
        sidebar.add_child(this._search);
        this._search.clutter_text.connect('text-changed', () => this._updateGallery());
        const categories = new St.ScrollView({hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC, y_expand: true});
        sidebar.add_child(categories);
        const options = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-gallery-categories'});
        categories.set_child(options);
        this._types = [[null, 'All Widgets', 'view-grid-symbolic'], ...Object.entries(TYPES)
            .map(([type, {name, icon}]) => [type, name, icon])].map(([type, name, icon]) => {
            const choice = button(options, name, () => {
                this._type = type;
                if (this._search.get_text())
                    this._search.set_text('');
                else
                    this._updateGallery();
            }, 'notchfolk-gallery-button notchfolk-gallery-category');
            const face = new St.BoxLayout({style_class: 'notchfolk-gallery-row', x_expand: true});
            face.add_child(new St.Icon({icon_name: icon, style_class: 'notchfolk-widget-icon'}));
            face.add_child(new St.Label({text: name, x_expand: true}));
            choice.set_child(face);
            choice.accessible_name = name;
            return [type, choice];
        });
        const main = new St.BoxLayout({...VERTICAL, x_expand: true, style_class: 'notchfolk-gallery-main'});
        body.add_child(main);
        this._heading = new St.Label({style_class: 'notchfolk-gallery-heading'});
        main.add_child(this._heading);
        const scroll = new St.ScrollView({hscrollbar_policy: St.PolicyType.AUTOMATIC,
            vscrollbar_policy: St.PolicyType.NEVER, overlay_scrollbars: true, x_expand: true, y_expand: true});
        this._samples = new St.BoxLayout({style_class: 'notchfolk-gallery-samples'});
        scroll.set_child(this._samples);
        main.add_child(scroll);

        const footer = new St.BoxLayout({style_class: 'notchfolk-gallery-footer'});
        this._gallery.add_child(footer);
        this._status = new St.Label({x_expand: true, y_align: Clutter.ActorAlign.CENTER,
            style_class: 'notchfolk-gallery-status'});
        footer.add_child(this._status);
        this._sizes = Object.entries(SIZE_NAMES).map(([size, name]) =>
            [size, button(footer, name, () => this._resize(size))]);
        this._moveHere = button(footer, 'Move Here', () => {
            const card = this.cards.find(item => item.id === this._selected);
            this._addCard(card.type, card.size, card.id);
        });
        this._remove = button(footer, 'Remove', () => this._removeCard(this._selected));
        button(footer, 'Cancel', () => this.destroy());
        this._done = button(footer, 'Done', () => {
            if (commit(this.cards))
                this.destroy();
            else
                this._status.text = 'The saved layout changed. Close and reopen the editor to try again.';
        }, 'notchfolk-gallery-button notchfolk-gallery-done');
        const resize = new St.Button({child: new St.Icon({icon_name: 'view-restore-symbolic', icon_size: iconSize(14)}),
            accessible_name: 'Resize gallery with arrow keys',
            style_class: 'notchfolk-gallery-button', can_focus: true});
        footer.add_child(resize);
        resize.connect('button-press-event', (_actor, event) => this._beginGalleryDrag(event, true));
        resize.connect('key-press-event', (_actor, event) => {
            const direction = MOVES.get(event.get_key_symbol());
            if (!direction)
                return Clutter.EVENT_PROPAGATE;
            const {x, y, width, height} = this._galleryRect;
            this._applyGallery({x, y, width: width + direction[0] * 24 * this._scale,
                height: height + direction[1] * 24 * this._scale}, true);
            this._rememberGallery();
            return Clutter.EVENT_STOP;
        });
        this._root.connect('key-press-event', (_actor, event) => {
            const symbol = event.get_key_symbol();
            if (symbol === Clutter.KEY_Escape) {
                this.destroy();
                return Clutter.EVENT_STOP;
            }
            if (symbol === Clutter.KEY_Tab || symbol === Clutter.KEY_ISO_Left_Tab) {
                const backwards = symbol === Clutter.KEY_ISO_Left_Tab || (event.get_state() & Clutter.ModifierType.SHIFT_MASK);
                this._root.navigate_focus(global.stage.key_focus, backwards ? St.DirectionType.TAB_BACKWARD :
                    St.DirectionType.TAB_FORWARD, true);
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        });
        this._root.connect('destroy', () => {
            this._destroyed = true;
            this._items.clear();
            this._previews = [];
            if (this._redraw)
                GLib.Source.remove(this._redraw);
            this._redraw = 0;
            if (this._grab) {
                Main.popModal(this._grab);
                this._grab = null;
            }
            closed();
        });
        this._positionGallery();
        this._updateGallery();
        this._update();
    }

    open() {
        // Mount the editor once its gallery and placed cards have been built.
        Main.layoutManager.modalDialogGroup.add_child(this._root);
        this._grab = Main.pushModal(this._root, {actionMode: Shell.ActionMode.SYSTEM_MODAL});
        if (!grabsKeyboard(this._grab))
            return false;
        this._search.grab_key_focus();
        return true;
    }

    destroy() {
        this._root.destroy();
    }

    _setGalleryVisible(visible) {
        this._gallery.visible = visible;
        this._showGallery.visible = !visible;
        (visible ? this._search : this._showGallery).grab_key_focus();
    }

    _beginGalleryDrag(event, resize) {
        if (event.get_button() !== 1)
            return Clutter.EVENT_PROPAGATE;
        const [pointerX, pointerY] = event.get_coords();
        this._galleryDrag = {pointerX, pointerY, resize, rect: this._galleryRect, changed: false};
        return Clutter.EVENT_STOP;
    }

    _galleryArea() {
        const {area, grid} = this._monitor;
        const dock = grid.obstacle;
        if (!dock)
            return area;
        const left = Math.max(0, dock.x);
        const top = Math.max(0, dock.y);
        const right = Math.min(area.width, dock.x + dock.width);
        const bottom = Math.min(area.height, dock.y + dock.height);
        if (left >= right || top >= bottom)
            return area;
        // Use the largest uninterrupted rectangle alongside the Dock.
        const areas = [
            {x: 0, y: 0, width: left, height: area.height},
            {x: right, y: 0, width: area.width - right, height: area.height},
            {x: 0, y: 0, width: area.width, height: top},
            {x: 0, y: bottom, width: area.width, height: area.height - bottom},
        ];
        areas.sort((a, b) => b.width * b.height - a.width * a.height);
        const safe = areas[0];
        return safe.width && safe.height ? {...safe, x: area.x + safe.x, y: area.y + safe.y} : area;
    }

    _positionGallery() {
        const area = this._galleryArea();
        const scale = this._scale;
        const saved = this._loadGeometry(this._monitor.id);
        const origin = this._monitor.origin;
        const width = Math.max(1, Math.min(area.width - 32 * scale, 876 * scale));
        const height = Math.min(320 * scale, area.height);
        this._applyGallery(saved ? {
            x: origin.x + saved[0] * scale, y: origin.y + saved[1] * scale,
            width: saved[2] * scale, height: saved[3] * scale,
        } : {
            x: area.x + (area.width - width) / 2, y: area.y + (area.height - height) / 2, width, height,
        });
        this._showGallery.set_position(area.x + 16 * scale, area.y + area.height - 46 * scale);
    }

    _applyGallery(rect, resize = false) {
        const area = this._galleryArea();
        const minWidth = Math.min(area.width, 680 * this._scale);
        const minHeight = Math.min(area.height, 240 * this._scale);
        const right = area.x + area.width;
        const bottom = area.y + area.height;
        const maxWidth = resize ? right - rect.x : area.width;
        const maxHeight = resize ? bottom - rect.y : area.height;
        const width = clamp(rect.width, minWidth, maxWidth);
        const height = clamp(rect.height, minHeight, maxHeight);
        const x = clamp(rect.x, area.x, right - width);
        const y = clamp(rect.y, area.y, bottom - height);
        this._galleryRect = {x, y, width, height};
        this._gallery.set_position(x, y);
        this._gallery.set_size(width, height);
        const scale = this._scale;
        const sampleScale = clamp((height / scale - 122) / 336, 0.20, 0.85) * scale;
        if (sampleScale !== this._sampleScale) {
            this._sampleScale = sampleScale;
            for (const {viewport, sample, width: w, height: h} of this._previews ?? []) {
                viewport.set_size(Math.ceil(w * sampleScale), Math.ceil(h * sampleScale));
                sample.set_scale(sampleScale, sampleScale);
            }
        }
    }

    _rememberGallery() {
        const {x, y, width, height} = this._galleryRect;
        const origin = this._monitor.origin;
        this._saveGeometry(this._monitor.id,
            [x - origin.x, y - origin.y, width, height].map(value => Math.round(value / this._scale)));
    }

    _addPlane(monitor) {
        const {area} = monitor;
        const plane = fixed({reactive: true, clip_to_allocation: true});
        plane.set_position(area.x, area.y);
        plane.set_size(area.width, area.height);
        const ghost = new St.Widget({style_class: 'notchfolk-widget-grid-drop', visible: false});
        plane.add_child(ghost);
        this._root.add_child(plane);
        this._planes.set(monitor.id, {plane, ghost, grid: monitor.grid});
        plane._delegate = {
            handleDragOver: (source, _actor, x, y) => {
                const target = this._dropTarget(source, monitor, x, y);
                this._showDrop(target);
                return target ? DND.DragMotionResult.MOVE_DROP : DND.DragMotionResult.NO_DROP;
            },
            acceptDrop: (source, _actor, x, y) => {
                const target = this._dropTarget(source, monitor, x, y);
                if (!target)
                    return false;
                this._place(source.add ? this._newCard(target) : target);
                this._queueUpdate();
                return true;
            },
        };
    }

    _dropTarget(source, monitor, x, y) {
        if (!source.widget)
            return null;
        return dropPosition(source.widget, monitor, x, y, source.add ? null : source.offset, this._positions().placed);
    }

    _showDrop(card) {
        for (const [id, {ghost}] of this._planes) {
            ghost.visible = card?.monitor === id;
            if (ghost.visible)
                this._position(ghost, card);
        }
    }

    _position(actor, card) {
        const {x, y, width, height} = bounds(card, this._planes.get(card.monitor).grid);
        actor.set_position(x, y);
        actor.set_size(width, height);
    }

    _draggable(buttonActor, visual, getCard, add) {
        buttonActor._delegate = {
            get widget() {
                return getCard();
            },
            add,
            getDragActor: () => new Clutter.Clone({source: visual}),
            getDragActorSource: () => visual,
        };
        const rememberOffset = (_actor, event) => {
            const [x, y] = event.get_coords();
            const [valid, localX, localY] = visual.transform_stage_point(x, y);
            buttonActor._delegate.offset = valid ? [localX, localY] : null;
            return Clutter.EVENT_PROPAGATE;
        };
        buttonActor.connect('button-press-event', rememberOffset);
        buttonActor.connect('touch-event', (_actor, event) => event.type() === Clutter.EventType.TOUCH_BEGIN
            ? rememberOffset(buttonActor, event) : Clutter.EVENT_PROPAGATE);
        const drag = DND.makeDraggable(buttonActor);
        drag.connect('drag-begin', () => this._setDragging(true));
        drag.connect('drag-end', () => this._setDragging(false));
    }

    _setDragging(dragging) {
        if (this._destroyed)
            return;
        for (const actor of [this._gallery, this._showGallery]) {
            actor.opacity = dragging ? 0 : 255;
            Shell.util_set_hidden_from_pick(actor, dragging);
        }
        if (!dragging)
            this._showDrop(null);
    }

    _updateGallery() {
        const query = this._search.get_text();
        const choices = galleryChoices(TYPES, {type: this._type, query});
        this._heading.text = galleryHeading(TYPES, {type: this._type, query});
        for (const [type, choice] of this._types)
            choice.checked = !query.trim() && this._type === type;
        const wanted = choices.flatMap(({type, sizes}) => sizes.map(size => ({type, size})));
        const keys = new Set(wanted.map(({type, size}) => `${type}:${size}`));
        // Keep the previews that are still listed and build only the new ones,
        // so typing in the search box reuses the cards already made.
        for (const [key, item] of this._items) {
            if (keys.has(key))
                continue;
            item.box.destroy();
            this._items.delete(key);
        }
        this._empty?.destroy();
        this._empty = null;
        this._previews = [];
        for (const [index, {type, size}] of wanted.entries()) {
            const key = `${type}:${size}`;
            let item = this._items.get(key);
            if (!item)
                item = this._createItem(type, size);
            const caption = this._type && !query.trim() ? SIZE_NAMES[size] :
                `${TYPES[type].name} · ${SIZE_NAMES[size]}`;
            if (item.caption.text !== caption)
                item.caption.text = caption;
            if (!item.box.get_parent())
                this._samples.insert_child_at_index(item.box, index);
            else if (this._samples.get_child_at_index(index) !== item.box)
                this._samples.set_child_at_index(item.box, index);
            this._previews.push(item.preview);
        }
        if (!wanted.length) {
            this._empty = new St.Label({text: 'No widgets found', style_class: 'notchfolk-gallery-status'});
            this._samples.add_child(this._empty);
        }
    }

    _createItem(type, size) {
        const {name} = TYPES[type];
        const box = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-gallery-item'});
        const viewport = fixed({});
        const card = {type, size, column: 0, row: 0};
        const {width, height} = bounds(card);
        viewport.set_size(Math.ceil(width * this._sampleScale), Math.ceil(height * this._sampleScale));
        const sample = this._buildCard(card, true);
        const preview = {viewport, sample, width, height};
        sample.set_size(width, height);
        sample.set_scale(this._sampleScale, this._sampleScale);
        disableInput(sample);
        viewport.add_child(sample);
        const choice = new St.Button({child: viewport, can_focus: true,
            accessible_name: `Add ${name}, ${SIZE_NAMES[size]}`, style_class: 'notchfolk-gallery-sample'});
        box.add_child(choice);
        const caption = new St.Label({text: '', style_class: 'notchfolk-gallery-caption'});
        box.add_child(caption);
        choice.connect('clicked', () => this._addCard(type, size));
        this._draggable(choice, viewport, () => card, true);
        const item = {box, caption, preview};
        this._items.set(`${type}:${size}`, item);
        return item;
    }

    setDockRect(rect) {
        const before = this._galleryArea();
        for (const {area, grid} of this._monitors)
            grid.obstacle = rect ? {...rect, x: rect.x - area.x, y: rect.y - area.y} : null;
        const after = this._galleryArea();
        if (Object.keys(before).some(key => before[key] !== after[key])) {
            this._galleryDrag = null;
            this._positionGallery();
        }
        this._queueUpdate();
    }

    _positions() {
        return placeCards(this.cards, this._monitors);
    }

    _newCard(card) {
        return {...card, id: GLib.uuid_string_random(), ...(card.type === 'photos' ? {photoSource: ''} : {})};
    }

    _addCard(type, size, id) {
        const existing = this.cards.find(card => card.id === id);
        const card = {...(existing ?? this._newCard({type, size})), monitor: this._monitor.id};
        const position = firstFree(card, this._monitor.grid, this._positions().placed);
        if (!position) {
            this._status.text = 'No space for this size on this display.';
            return;
        }
        this._place(position);
        this._update();
    }

    _place(card) {
        if (this.cards.some(other => other.id === card.id))
            this.cards = this.cards.map(other => other.id === card.id ? card : other);
        else
            this.cards.push(card);
        this._selected = card.id;
    }

    _removeCard(id) {
        this.cards = this.cards.filter(card => card.id !== id);
        this._selected = null;
        this._update();
    }

    _resize(size) {
        const {placed} = this._positions();
        const current = placed.find(card => card.id === this._selected);
        const saved = this.cards.find(card => card.id === this._selected);
        if (!current || !TYPES[current.type].sizes.includes(size))
            return;
        const monitor = this._monitors.find(item => item.id === current.monitor);
        if (!fits({...current, size}, monitor.grid, placed)) {
            this._status.text = 'The selected widget cannot fit at this size.';
            return;
        }
        this._place({...saved, size});
        this._update();
    }

    _queueUpdate() {
        this._redraw ||= GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._redraw = 0;
            this._update();
            return GLib.SOURCE_REMOVE;
        });
    }

    _updateControls() {
        const {placed, unplaced} = this._positions();
        const selected = placed.find(card => card.id === this._selected);
        const sizes = selected ? TYPES[selected.type].sizes : [];
        this._remove.visible = Boolean(selected);
        this._moveHere.visible = Boolean(selected && selected.monitor !== this._monitor.id);
        for (const [size, control] of this._sizes) {
            control.visible = sizes.length > 1 && sizes.includes(size);
            control.checked = size === selected?.size;
        }
        for (const [monitor, control] of this._displays ?? [])
            control.checked = monitor === this._monitor;
        for (const [id, record] of this._widgets)
            record.actor.checked = id === this._selected;
        this._status.text = unplaced.length ? `${unplaced.length} waiting for space · see below` :
            'Drag onto the desktop or click to add';
    }

    _update() {
        const {placed, unplaced} = this._positions();
        const restoreFocus = [...this._widgets.values()].some(record => record.actor === global.stage.key_focus);
        const keep = new Set(placed.map(card => card.id));
        for (const [id, record] of this._widgets) {
            if (keep.has(id))
                continue;
            record.actor.destroy();
            this._widgets.delete(id);
        }
        for (const card of placed) {
            const {plane, ghost, grid} = this._planes.get(card.monitor);
            let record = this._widgets.get(card.id);
            if (record && (record.type !== card.type || record.size !== card.size)) {
                record.actor.destroy();
                this._widgets.delete(card.id);
                record = null;
            }
            if (!record) {
                record = this._createCard(card, plane, ghost);
                this._widgets.set(card.id, record);
            } else if (record.actor.get_parent() !== plane) {
                plane.insert_child_below(record.actor, ghost);
            } else {
                plane.set_child_below_sibling(record.actor, ghost);
            }
            record.card = card;
            const {width, height} = bounds(card, grid);
            record.visual.set_size(width, height);
            this._position(record.actor, card);
        }
        if (restoreFocus)
            (this._widgets.get(this._selected)?.actor ?? this._search).grab_key_focus();
        this._updateUnplaced(unplaced);
        this._updateControls();
    }

    _createCard(card, plane, ghost) {
        const visual = this._buildCard(card, false);
        disableInput(visual);
        const actor = new St.Button({child: visual, can_focus: true,
            accessible_name: `${TYPES[card.type].name}, ${SIZE_NAMES[card.size]}`,
            style_class: 'notchfolk-widget-edit-card'});
        plane.insert_child_below(actor, ghost);
        const record = {actor, visual, card, type: card.type, size: card.size};
        actor.connect('clicked', () => {
            this._selected = record.card.id;
            this._updateControls();
        });
        actor.connect('key-press-event', (_actor, event) => {
            const key = event.get_key_symbol();
            if (key === Clutter.KEY_Delete) {
                this._removeCard(record.card.id);
                this._search.grab_key_focus();
                return Clutter.EVENT_STOP;
            }
            const move = MOVES.get(key);
            if (!move)
                return Clutter.EVENT_PROPAGATE;
            const current = record.card;
            const target = {...current, column: current.column + move[0], row: current.row + move[1]};
            const monitor = this._monitors.find(item => item.id === current.monitor);
            if (fits(target, monitor.grid, this._positions().placed)) {
                this._place(target);
                this._queueUpdate();
            }
            return Clutter.EVENT_STOP;
        });
        this._draggable(actor, visual, () => record.card, false);
        return record;
    }

    _updateUnplaced(cards) {
        this._unplaced?.destroy();
        this._unplaced = null;
        if (!cards.length)
            return;
        this._unplaced = new St.ScrollView({hscrollbar_policy: St.PolicyType.AUTOMATIC,
            vscrollbar_policy: St.PolicyType.NEVER});
        this._gallery.add_child(this._unplaced);
        const row = new St.BoxLayout({style_class: 'notchfolk-gallery-row'});
        this._unplaced.set_child(row);
        for (const {id, type, size} of cards) {
            button(row, `Place ${TYPES[type].name}`, () => this._addCard(type, size, id));
            button(row, `Remove ${TYPES[type].name}`, () => this._removeCard(id));
        }
    }
}
