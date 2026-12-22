// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const strip = source => source.replace(/^import .*;\n/gm, '').replaceAll('export ', '');

function owner(properties = {}) {
    let next = 0;
    return {
        ...properties,
        connect: () => ++next,
        disconnect: () => {},
    };
}

function quickFixture() {
    const events = [];
    const button = owner({
        mapped: true,
        add_style_pseudo_class: name => events.push(['active', name]),
        remove_style_pseudo_class: name => events.push(['inactive', name]),
    });
    const menuAnchor = {get_allocation_box: () => events.push(['layout'])};
    const expanded = owner({quickSettingsButton: button, menuAnchor});
    const source = {};
    const focus = {};
    const menu = owner({
        sourceActor: source,
        focusActor: focus,
        isOpen: false,
        actor: {navigate_focus: () => events.push(['focus'])},
        _boxPointer: {setPosition: (anchor, alignment) => events.push(['position', anchor, alignment])},
        open: () => {
            events.push(['open']);
            menu.isOpen = true;
        },
        close: () => (menu.isOpen = false),
    });
    const stockToggle = () => events.push(['stock']);
    const panel = {statusArea: {quickSettings: {menu}}, toggleQuickSettings: stockToggle};
    const controller = {
        _expanded: expanded,
        _island: {mapped: true, syncHover: () => events.push(['hover'])},
        _presentation: 'expanded',
        _destroying: false,
        _setKeyboard: value => events.push(['keyboard', value]),
        _onHoverChanged: () => events.push(['hover-changed']),
        expand: () => events.push(['expand']),
    };
    class MenuGlass {
        show() { events.push(['skin-show']); }
        hide() { events.push(['skin-hide']); }
        refresh() { events.push(['skin-refresh']); }
        destroy() { events.push(['skin-destroy']); }
    }
    const api = runInNewContext(strip(read('src/quickSettings.js')) + '\n({QuickSettingsLink})', {
        GLib: {PRIORITY_DEFAULT: 0, SOURCE_REMOVE: false, timeout_add: () => 1, Source: {remove: () => {}}},
        St: {DirectionType: {TAB_FORWARD: 1}},
        Main: {panel},
        PopupAnimation: {FULL: 1, NONE: 0},
        MenuGlass,
    });
    return {api, events, button, menu, menuAnchor, expanded, panel, stockToggle, controller, source, focus};
}

test('Quick Settings resolves layout before opening and restores GNOME ownership on close and destroy', () => {
    const fixture = quickFixture();
    const link = new fixture.api.QuickSettingsLink(fixture.controller);
    link._open();
    const names = fixture.events.map(([name]) => name);
    assert.ok(names.indexOf('layout') < names.indexOf('open'));
    assert.ok(names.indexOf('skin-show') < names.indexOf('open'));
    assert.ok(names.indexOf('open') < names.indexOf('position'));
    assert.equal(fixture.menu.sourceActor, fixture.button);
    assert.equal(fixture.menu.focusActor, fixture.button);
    assert.ok(fixture.events.some(([name, anchor, alignment]) => name === 'position' && anchor === fixture.menuAnchor && alignment === 0.5));
    link.refresh();
    assert.ok(fixture.events.some(([name]) => name === 'skin-refresh'));
    link._closed();
    assert.equal(fixture.menu.sourceActor, fixture.source);
    assert.equal(fixture.menu.focusActor, fixture.focus);
    link.destroy();
    assert.equal(fixture.panel.toggleQuickSettings, fixture.stockToggle);
    assert.ok(fixture.events.some(([name]) => name === 'skin-destroy'));
});

test('Quick Settings falls back to GNOME when the island is not mapped', () => {
    const fixture = quickFixture();
    fixture.controller._island.mapped = false;
    const link = new fixture.api.QuickSettingsLink(fixture.controller);
    link.toggle();
    assert.ok(fixture.events.some(([name]) => name === 'stock'));
    assert.ok(!fixture.events.some(([name]) => name === 'expand'));
    link.destroy();
});

test('menu glass follows the current look without replacing native controls and restores its actor', () => {
    let tone = {radius: 22};
    const backdrops = [];
    class GlassBackdrop {
        constructor() {
            this._tone = null;
            backdrops.push(this);
        }
        set look(value) { this._tone = value; }
        set_position(x, y) { this.position = [x, y]; }
        place(placement) { this.placement = placement; }
        destroy() { this.destroyed = true; }
    }
    const host = {
        insert_child_below: (glass, pointer) => (host.inserted = [glass, pointer]),
        get_transformed_position: () => [10, 20],
    };
    const pointer = owner({
        bin: owner({get_allocation_box: () => ({x1: 2, y1: 6})}),
        get_allocation_box: () => ({x1: 1, y1: 5}),
        get_parent: () => host,
        bind_property: () => ({unbind: () => {}}),
    });
    const classes = new Set();
    const box = owner({
        mapped: true,
        width: 100,
        height: 50,
        get_allocation_box: () => ({x1: 3, y1: 7, get_size: () => [100, 50]}),
        get_theme_node: () => ({get_border_radius: () => 12}),
        add_style_class_name: name => classes.add(name),
        remove_style_class_name: name => classes.delete(name),
    });
    const menu = owner({actor: pointer, box, _boxPointer: pointer});
    const settings = owner();
    let idleCallback;
    const api = runInNewContext(strip(read('src/menuGlass.js')) + '\n({MenuGlass})', {
        GLib: {PRIORITY_DEFAULT_IDLE: 0, SOURCE_REMOVE: false, idle_add: (priority, callback) => (idleCallback = callback, 1), Source: {remove: () => {}}},
        GObject: {BindingFlags: {SYNC_CREATE: 1}},
        St: {ThemeContext: {get_for_stage: () => ({scale_factor: 2})}, Corner: {TOPLEFT: 0}},
        GlassBackdrop,
        Theme: {blur: () => tone},
        global: {stage: {}},
    });
    const skin = new api.MenuGlass(menu, {_settings: settings});
    skin.show();
    assert.equal(pointer.name, 'notchfolkQuickMenu');
    skin._queued = 0;
    skin._place();
    const glass = backdrops[0];
    assert.equal(host.inserted[0], glass);
    assert.equal(host.inserted[1], pointer);
    assert.deepEqual(glass.position, [6, 18]);
    assert.equal(glass.placement.stageX, 16);
    assert.equal(glass.placement.stageY, 38);
    assert.equal(glass.placement.width, 100);
    assert.equal(glass.placement.height, 50);
    assert.equal(glass.placement.reach, 8);
    assert.ok(classes.has('notchfolk-menu-glass'));
    tone = {radius: 40, brightness: 0.8};
    skin.refresh();
    assert.equal(skin._queued, 1);
    assert.equal(typeof idleCallback, 'function');
    idleCallback();
    assert.equal(backdrops.length, 1);
    assert.equal(glass._tone, tone);
    tone = {radius: 22};
    skin.refresh();
    idleCallback();
    assert.equal(glass._tone, tone);
    skin.hide();
    assert.equal(glass.destroyed, true);
    assert.equal(pointer.name, undefined);
    assert.ok(!classes.has('notchfolk-menu-glass'));
    skin.destroy();
});
