// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';

import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import * as ModalDialog from 'resource:///org/gnome/shell/ui/modalDialog.js';

import {VERTICAL} from '../compat.js';
import {TYPES} from './cards.js';
import {bounds, firstFree, fits, GAP, placeCards, STEP} from './layout.js';

const MOVES = new Map([
    [Clutter.KEY_Left, [-1, 0]], [Clutter.KEY_Right, [1, 0]],
    [Clutter.KEY_Up, [0, -1]], [Clutter.KEY_Down, [0, 1]],
]);
const SIZE_NAMES = {small: 'Small', medium: 'Medium', large: 'Large'};

function button(box, title, action) {
    const actor = new St.Button({label: title, style_class: 'button', can_focus: true, reactive: true});
    actor.connect('clicked', action);
    box.add_child(actor);
    return actor;
}

export class WidgetEditor {
    constructor({cards, monitors, monitorIndex, commit, closed}) {
        this.cards = cards.slice();
        this._monitors = monitors;
        this._monitor = monitors.find(monitor => monitor.index === monitorIndex) ?? monitors[0];
        this._type = 'calendar';
        this._size = 'small';
        this._selected = null;
        this._dialog = new ModalDialog.ModalDialog({styleClass: 'notchfolk-widget-editor', destroyOnClose: true});
        const content = this._dialog.contentLayout;
        const scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        const {width, height} = this._monitor.area;
        const dialogWidth = Math.min(760 * scale, width - 24 * scale);
        // The stock Shell dialog has a fixed width that would clip the gallery beside the grid.
        content.get_parent().set_width(dialogWidth);
        this._previewWidth = Math.max(60 * scale, dialogWidth - 310 * scale);
        this._previewHeight = Math.max(90 * scale, Math.min(340 * scale, height - 250 * scale));
        content.add_child(new St.Label({text: 'Edit Desktop Widgets', style_class: 'notchfolk-widget-editor-title'}));
        const displays = new St.BoxLayout({style_class: 'notchfolk-widget-editor-row'});
        content.add_child(displays);
        if (monitors.length > 1) {
            monitors.forEach((monitor, i) => button(displays, `Display ${i + 1}`, () => {
                this._monitor = monitor;
                this._update();
            }));
        }
        const body = new St.BoxLayout({style_class: 'notchfolk-widget-editor-row'});
        content.add_child(body);
        this._preview = new St.Widget({style_class: 'notchfolk-widget-grid-preview', reactive: true,
            layout_manager: new Clutter.FixedLayout()});
        body.add_child(this._preview);
        this._preview._delegate = {
            handleDragOver: (source, _actor, x, y) => {
                const target = this._dropTarget(source, x, y);
                const valid = target && fits(target, this._monitor.grid, this._positions().placed);
                this._showDrop(valid ? target : null);
                return valid ? DND.DragMotionResult.MOVE_DROP : DND.DragMotionResult.NO_DROP;
            },
            acceptDrop: (source, _actor, x, y) => {
                const target = this._dropTarget(source, x, y);
                if (!target || !fits(target, this._monitor.grid, this._positions().placed))
                    return false;
                this._replace(target);
                this._queueUpdate();
                return true;
            },
        };

        const sidebar = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-widget-editor-sidebar'});
        const gallery = new St.ScrollView({width: 214 * scale,
            height: Math.max(130 * scale, Math.min(418 * scale, height - 240 * scale)),
            hscrollbar_policy: St.PolicyType.NEVER, vscrollbar_policy: St.PolicyType.AUTOMATIC});
        gallery.set_child(sidebar);
        body.add_child(gallery);
        sidebar.add_child(new St.Label({text: 'Add Widget', style_class: 'notchfolk-widget-title'}));
        this._types = Object.entries(TYPES).map(([type, {name, icon}]) => {
            const choice = button(sidebar, name, () => {
                this._type = type;
                this._size = TYPES[type].sizes[0];
                this._updateControls();
            });
            const face = new St.BoxLayout({style_class: 'notchfolk-widget-editor-row'});
            face.add_child(new St.Icon({icon_name: icon, style_class: 'notchfolk-widget-icon'}));
            face.add_child(new St.Label({text: name}));
            choice.set_child(face);
            choice.accessible_name = name;
            return [type, choice];
        });
        const sizes = new St.BoxLayout({style_class: 'notchfolk-widget-editor-row'});
        sidebar.add_child(sizes);
        const resize = new St.BoxLayout({style_class: 'notchfolk-widget-editor-row'});
        this._resizeLabel = new St.Label({text: 'Resize selected widget'});
        sidebar.add_child(this._resizeLabel);
        sidebar.add_child(resize);
        this._sizes = Object.entries(SIZE_NAMES).map(([size, name]) => [
            size,
            button(sizes, name, () => {
                this._size = size;
                this._updateControls();
            }),
            button(resize, name, () => this._resize(size)),
        ]);
        this._add = button(sidebar, 'Add to Display', () => this._addCard());
        // Keep adding and resizing in distinct groups in the keyboard focus order.
        sidebar.set_child_below_sibling(this._add, this._resizeLabel);
        this._moveDisplay = button(sidebar, 'Move to This Display', () => {
            const selected = this.cards.find(card => card.id === this._selected);
            const target = firstFree({...selected, monitor: this._monitor.id}, this._monitor.grid,
                this._positions().placed);
            if (!target) {
                this._status.text = 'No free space for this widget on this display.';
                return;
            }
            this._replace(target);
            this._update();
        });
        this._remove = button(sidebar, 'Remove Selected', () => {
            this.cards = this.cards.filter(card => card.id !== this._selected);
            this._selected = null;
            this._update();
        });
        this._unplaced = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-widget-editor-sidebar'});
        sidebar.add_child(this._unplaced);
        this._status = new St.Label({text: '', style_class: 'notchfolk-widget-detail'});
        content.add_child(this._status);

        this._dialog.addButton({label: 'Cancel', action: () => this.close(), key: Clutter.KEY_Escape});
        this._dialog.addButton({label: 'Done', action: () => {
            if (commit(this.cards))
                this.close();
            else
                this._status.text = 'The saved layout changed. Close and reopen the editor to try again.';
        }, default: true});
        this._dialog.connect('destroy', () => {
            if (this._redraw)
                GLib.Source.remove(this._redraw);
            this._redraw = 0;
            closed();
        });
        this._update();
    }

    open() {
        return this._dialog.open();
    }

    close() {
        this._dialog.close();
    }

    destroy() {
        this._dialog.destroy();
    }

    _positions() {
        return placeCards(this.cards, this._monitors);
    }

    _addCard() {
        const card = {id: GLib.uuid_string_random(), type: this._type, size: this._size, monitor: this._monitor.id};
        const position = firstFree(card, this._monitor.grid, this._positions().placed);
        if (!position) {
            this._status.text = 'No space for this size on this display.';
            return;
        }
        this.cards.push(position);
        this._selected = card.id;
        this._update();
    }

    _resize(size) {
        const {placed} = this._positions();
        const original = this.cards.find(card => card.id === this._selected);
        const current = placed.find(card => card.id === this._selected);
        if (!current || !TYPES[current.type].sizes.includes(size))
            return;
        if (!fits({...current, size}, this._monitor.grid, placed)) {
            this._status.text = 'The selected widget cannot fit at this size.';
            return;
        }
        // A size change preserves the saved position if the card has temporarily reflowed.
        this._replace({...original, size});
        this._update();
    }

    _replace(card) {
        this.cards = this.cards.map(other => other.id === card.id ? card : other);
        this._selected = card.id;
    }

    _dropTarget(source, x, y) {
        if (!source.widget || source.widget.monitor !== this._monitor.id)
            return null;
        const [offsetX, offsetY] = source.offset ?? [0, 0];
        return {...source.widget, column: Math.round(((x - offsetX) / this._scale - GAP) / STEP),
            row: Math.round(((y - offsetY) / this._scale - GAP) / STEP)};
    }

    _showDrop(card) {
        this._drop.visible = Boolean(card);
        if (card)
            this._position(this._drop, card);
    }

    _position(actor, card) {
        const {x, y, width, height} = bounds(card);
        actor.set_position(Math.round(x * this._scale), Math.round(y * this._scale));
        actor.set_size(Math.round(width * this._scale), Math.round(height * this._scale));
    }

    _queueUpdate() {
        this._redraw ||= GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._redraw = 0;
            this._update();
            return GLib.SOURCE_REMOVE;
        });
    }

    _updateControls() {
        const selected = this._positions().placed.find(card => card.id === this._selected && card.monitor === this._monitor.id);
        this._remove.visible = Boolean(this._selected);
        this._moveDisplay.visible = Boolean(this._selected && !selected);
        const sizes = selected ? TYPES[selected.type].sizes : [];
        this._resizeLabel.visible = sizes.length > 1;
        for (const [type, actor] of this._types)
            actor.checked = type === this._type;
        for (const [size, add, resize] of this._sizes) {
            add.visible = TYPES[this._type].sizes.includes(size);
            add.checked = size === this._size;
            resize.visible = sizes.length > 1 && sizes.includes(size);
            resize.checked = size === selected?.size;
        }
    }

    _update() {
        const {area, id, grid} = this._monitor;
        this._scale = Math.min(this._previewWidth / Math.max(1, area.width),
            this._previewHeight / Math.max(1, area.height), 1);
        this._preview.set_size(Math.round(area.width * this._scale), Math.round(area.height * this._scale));
        const {placed, unplaced} = this._positions();
        const oldFocus = global.stage.get_key_focus();
        const restoreFocus = oldFocus && this._preview.contains(oldFocus);
        this._preview.destroy_all_children();
        const previews = [];
        for (const card of placed.filter(item => item.monitor === id)) {
            const widget = new St.Button({label: TYPES[card.type].name, checked: card.id === this._selected,
                accessible_name: `${TYPES[card.type].name}, ${SIZE_NAMES[card.size]}`,
                can_focus: true, style_class: `notchfolk-widget-grid-card ${card.type}`});
            previews.push([card, widget]);
            this._preview.add_child(widget);
            this._position(widget, card);
            widget._delegate = {widget: card,
                getDragActor: () => new Clutter.Clone({source: widget}),
                getDragActorSource: () => widget};
            const rememberOffset = (_actor, event) => {
                const [x, y] = event.get_coords();
                const [ok, localX, localY] = widget.transform_stage_point(x, y);
                widget._delegate.offset = ok ? [localX, localY] : null;
                return Clutter.EVENT_PROPAGATE;
            };
            widget.connect('button-press-event', rememberOffset);
            widget.connect('touch-event', (_actor, event) => event.type() === Clutter.EventType.TOUCH_BEGIN
                ? rememberOffset(widget, event) : Clutter.EVENT_PROPAGATE);
            DND.makeDraggable(widget, {restoreOnSuccess: false})
                .connect('drag-end', () => this._showDrop(null));
            widget.connect('clicked', () => {
                this._selected = card.id;
                for (const [other, actor] of previews)
                    actor.checked = other.id === card.id;
                this._updateControls();
            });
            widget.connect('key-press-event', (_actor, event) => {
                const move = MOVES.get(event.get_key_symbol());
                if (!move)
                    return Clutter.EVENT_PROPAGATE;
                const target = {...card, column: card.column + move[0], row: card.row + move[1]};
                if (fits(target, grid, placed)) {
                    this._replace(target);
                    this._queueUpdate();
                }
                return Clutter.EVENT_STOP;
            });
        }
        this._drop = new St.Widget({style_class: 'notchfolk-widget-grid-drop', visible: false});
        this._preview.add_child(this._drop);
        if (restoreFocus)
            previews.find(([card]) => card.id === this._selected)?.[1].grab_key_focus();
        this._unplaced.destroy_all_children();
        for (const card of unplaced) {
            button(this._unplaced, `Place ${TYPES[card.type].name}`, () => {
                const candidate = firstFree({...card, monitor: id}, grid, placed);
                if (candidate) {
                    this._replace(candidate);
                    this._update();
                } else {
                    this._status.text = 'No free space for this widget on this display.';
                }
            });
            button(this._unplaced, `Remove unplaced ${TYPES[card.type].name}`, () => {
                this.cards = this.cards.filter(other => other.id !== card.id);
                this._selected = null;
                this._update();
            });
        }
        this._updateControls();
        this._status.text = unplaced.length ? `${unplaced.length} widget(s) waiting for space.` :
            'Drag or use arrow keys to move a widget.';
    }
}
