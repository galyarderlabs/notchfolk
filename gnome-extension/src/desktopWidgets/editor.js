// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {VERTICAL, grabsKeyboard} from '../compat.js';
import {TYPES} from './cards.js';
import {bounds, dropPosition, firstFree, fits, placeCards} from './layout.js';

const MOVES = new Map([
    [Clutter.KEY_Left, [-1, 0]], [Clutter.KEY_Right, [1, 0]],
    [Clutter.KEY_Up, [0, -1]], [Clutter.KEY_Down, [0, 1]],
]);
const SIZE_NAMES = {small: 'Small', medium: 'Medium', large: 'Large'};
const FEATURED = {calendar: 'small', weather: 'medium', calories: 'medium', usage: 'medium'};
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
    constructor({cards, monitors, monitorIndex, buildCard, commit, closed}) {
        this.cards = cards.slice();
        this._monitors = monitors;
        this._monitor = monitors.find(monitor => monitor.index === monitorIndex) ?? monitors[0];
        this._buildCard = buildCard;
        this._selected = null;
        this._type = null;
        this._planes = new Map();
        this._widgets = new Map();
        this._scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        this._root = fixed({reactive: true, accessible_name: 'Desktop Widgets editor'});
        this._root.add_constraint(new Clutter.BindConstraint({source: global.stage, coordinate: Clutter.BindCoordinate.ALL}));
        Main.layoutManager.modalDialogGroup.add_child(this._root);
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
        title.connect('button-press-event', (_actor, event) => {
            if (event.get_button() !== 1)
                return Clutter.EVENT_PROPAGATE;
            this._galleryDrag = event.get_coords();
            return Clutter.EVENT_STOP;
        });
        this._root.connect('captured-event', (_actor, event) => {
            if (!this._galleryDrag)
                return Clutter.EVENT_PROPAGATE;
            if (event.type() === Clutter.EventType.BUTTON_RELEASE) {
                this._galleryDrag = null;
                return Clutter.EVENT_STOP;
            }
            if (event.type() !== Clutter.EventType.MOTION)
                return Clutter.EVENT_PROPAGATE;
            const area = this._monitor.area;
            const [x, y] = this._gallery.get_position();
            const [pointerX, pointerY] = event.get_coords();
            const [oldX, oldY] = this._galleryDrag;
            this._galleryDrag = [pointerX, pointerY];
            this._gallery.set_position(
                Math.max(area.x, Math.min(area.x + area.width - this._gallery.width, x + pointerX - oldX)),
                Math.max(area.y, Math.min(area.y + area.height - this._gallery.height, y + pointerY - oldY)));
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

    _positionGallery() {
        const {width, height, x, y} = this._monitor.area;
        const scale = this._scale;
        const trayWidth = Math.max(1, Math.min(width - 32 * scale, 876 * scale));
        const trayHeight = Math.min(height, Math.min(320 * scale, Math.max(208 * scale, height * 0.55)));
        this._gallery.set_position(x + (width - trayWidth) / 2, y + (height - trayHeight) / 2);
        this._gallery.set_size(trayWidth, trayHeight);
        this._showGallery.set_position(x + 16 * scale, y + height - 46 * scale);
        this._sampleScale = Math.max(0.20, Math.min(0.52, (trayHeight / scale - 122) / 336)) * scale;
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

    _draggable(buttonActor, visual, card, add) {
        buttonActor._delegate = {
            widget: card, add,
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
        const query = this._search.get_text().trim().toLowerCase();
        const choices = Object.entries(TYPES).filter(([type, {name}]) =>
            query ? name.toLowerCase().includes(query) : !this._type || this._type === type);
        this._heading.text = query ? 'Search results' : this._type ? TYPES[this._type].name : 'Available widgets';
        for (const [type, choice] of this._types)
            choice.checked = !query && this._type === type;
        this._samples.destroy_all_children();
        for (const [type, {name, sizes}] of choices) {
            for (const size of this._type || query ? sizes : [FEATURED[type] ?? sizes[0]]) {
                const item = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-gallery-item'});
                this._samples.add_child(item);
                const viewport = fixed({});
                const card = {type, size, column: 0, row: 0};
                const {width, height} = bounds(card);
                viewport.set_size(Math.ceil(width * this._sampleScale), Math.ceil(height * this._sampleScale));
                const sample = this._buildCard(card, true);
                sample.set_size(width, height);
                sample.set_scale(this._sampleScale, this._sampleScale);
                disableInput(sample);
                viewport.add_child(sample);
                const choice = new St.Button({child: viewport, can_focus: true,
                    accessible_name: `Add ${name}, ${SIZE_NAMES[size]}`, style_class: 'notchfolk-gallery-sample'});
                item.add_child(choice);
                const caption = this._type && !query ? SIZE_NAMES[size] : `${name} · ${SIZE_NAMES[size]}`;
                item.add_child(new St.Label({text: caption, style_class: 'notchfolk-gallery-caption'}));
                choice.connect('clicked', () => this._addCard(type, size));
                this._draggable(choice, viewport, card, true);
            }
        }
        if (!choices.length)
            this._samples.add_child(new St.Label({text: 'No widgets found', style_class: 'notchfolk-gallery-status'}));
    }

    setDockRect(rect) {
        for (const {area, grid} of this._monitors)
            grid.obstacle = rect ? {...rect, x: rect.x - area.x, y: rect.y - area.y} : null;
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
        for (const [id, actor] of this._widgets)
            actor.checked = id === this._selected;
        this._status.text = unplaced.length ? `${unplaced.length} waiting for space · see below` :
            'Drag onto the desktop or click to add';
    }

    _update() {
        const {placed, unplaced} = this._positions();
        const restoreFocus = [...this._widgets.values()].includes(global.stage.key_focus);
        for (const widget of this._widgets.values())
            widget.destroy();
        this._widgets.clear();
        for (const card of placed) {
            const {plane, ghost, grid} = this._planes.get(card.monitor);
            const visual = this._buildCard(card, false);
            const {width, height} = bounds(card, grid);
            visual.set_size(width, height);
            disableInput(visual);
            const buttonActor = new St.Button({child: visual, can_focus: true,
                accessible_name: `${TYPES[card.type].name}, ${SIZE_NAMES[card.size]}`,
                style_class: 'notchfolk-widget-edit-card'});
            plane.insert_child_below(buttonActor, ghost);
            this._position(buttonActor, card);
            this._widgets.set(card.id, buttonActor);
            this._draggable(buttonActor, visual, card, false);
            buttonActor.connect('clicked', () => {
                this._selected = card.id;
                this._updateControls();
            });
            buttonActor.connect('key-press-event', (_actor, event) => {
                const key = event.get_key_symbol();
                if (key === Clutter.KEY_Delete) {
                    this._removeCard(card.id);
                    this._search.grab_key_focus();
                    return Clutter.EVENT_STOP;
                }
                const move = MOVES.get(key);
                if (!move)
                    return Clutter.EVENT_PROPAGATE;
                const target = {...card, column: card.column + move[0], row: card.row + move[1]};
                const monitor = this._monitors.find(item => item.id === card.monitor);
                if (fits(target, monitor.grid, placed)) {
                    this._place(target);
                    this._queueUpdate();
                }
                return Clutter.EVENT_STOP;
            });
        }
        if (restoreFocus)
            (this._widgets.get(this._selected) ?? this._search).grab_key_focus();
        this._updateUnplaced(unplaced);
        this._updateControls();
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
