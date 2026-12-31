// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {PACKAGE_VERSION} from 'resource:///org/gnome/shell/misc/config.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as Signals from 'resource:///org/gnome/shell/misc/signals.js';
import * as SystemActions from 'resource:///org/gnome/shell/misc/systemActions.js';

import {anchoredFit, overflowRange} from './barRules.js';
import {createAboutSystemDialog} from './aboutSystem.js';
import {iconSize, maximize, NO_MENU_ANIMATION, unmaximize} from './compat.js';
import {menuLogoIcon} from './logoIcons.js';
import {MenuGlass} from './menuGlass.js';
import {icon} from './widgets.js';

/** Notchfolk's items in the bar, by their role there; each has a switch in Settings (`top-bar-<name>`). */
const ROLE = {
    menu: 'notchfolk-menu', appName: 'notchfolk-app-name', app: 'notchfolk-app', window: 'notchfolk-window', workspaces: 'notchfolk-workspaces',
    more: 'notchfolk-more', separator: 'notchfolk-separator', assistant: 'notchfolk-assistant',
};
/** The left side's, in the order they stand; and in the order they stay where the island leaves them no room (the
 * last gives way first). */
const LEFT = ['menu', 'appName', 'window', 'workspaces'];
/** GNOME's own items on the right: never counted among other extensions', nor put behind "+n". */
const GNOME_ROLES = ['quickSettings', 'screenRecording', 'screenSharing', 'keyboard', 'a11y', 'dwellClick', 'dateMenu',
    'activities'];
const KEYS = ['top-bar-items', 'top-bar-menu', 'top-bar-app', 'top-bar-window', 'top-bar-workspaces',
    'top-bar-assistant', 'top-bar-global-menu', 'standalone-island', 'desktop-control-center'];
const LOGO_KEYS = ['top-bar-logo-custom', 'top-bar-logo-path', 'top-bar-logo-preset', 'top-bar-logo-size'];
const PRIMARY_BUTTON = 1;
const LOGO_MENU_UUID = 'logomenu@aryan_k';
const CONTROL_CENTER_UUID = 'macos-control-center@keyunge.dev';
const GLOBAL_MENU_UUID = 'global-menu@unmade.space';
const EXTENSION_ACTIVE = 1;
export const HAS_BUNDLED_GLOBAL_MENU = parseInt(PACKAGE_VERSION, 10) >= 48;

const DesktopMenuButton = GObject.registerClass(class DesktopMenuButton extends PanelMenu.Button {
    vfunc_event(event) {
        switch (event.type()) {
        case Clutter.EventType.BUTTON_PRESS:
            if (this.middleOpensOverview && event.get_button() === 2) {
                this.menu.close();
                Main.overview.toggle();
            } else {
                this.menu.toggle();
            }
            return Clutter.EVENT_STOP;
        case Clutter.EventType.TOUCH_BEGIN:
            this.menu.toggle();
            return Clutter.EVENT_STOP;
        case Clutter.EventType.KEY_PRESS:
            if ([Clutter.KEY_Return, Clutter.KEY_KP_Enter, Clutter.KEY_space].includes(event.get_key_symbol())) {
                this.menu.toggle();
                return Clutter.EVENT_STOP;
            }
        }
        return Clutter.EVENT_PROPAGATE;
    }
});

/** A bar button of Notchfolk's: `child` in it, a menu unless `plain`. A plain one acts on release: the bar's items moving
 * under a button still held (a workspace's app name, "+n" pages) would open as menus, GNOME handing the press on. */
function barButton(name, child, {plain = false} = {}) {
    const button = new PanelMenu.Button(0, name, plain);
    button.add_style_class_name('notchfolk-bar-item');
    button.add_child(child);
    return button;
}

// Notchfolk's own items in GNOME's top bar (Settings → Bar and Dock): left of the island its menu, Window and workspaces;
// right of it the focused app, a line between other extensions' items and the system's, and the assistant.
// Each is an item of Notchfolk's added to the bar; no other item is moved or removed: GNOME's workspace button
// is hidden while Notchfolk's shows, and other extensions' items that do not fit beside the island wait behind "+n".
// Gone, with everything as it was, while the bar is hidden, off the top or held by another extension's panel.
export class BarItems extends Signals.EventEmitter {
    /** `topBar` tells where the bar is and what the island keeps of it; `controller` lends the menus its glass. */
    constructor(settings, topBar, controller) {
        super();
        this._settings = settings;
        this._topBar = topBar;
        this._controller = controller;
        this._items = {};
        this._skins = [];
        this._watch = [];
        this._laters = {};
        this._themeContext = St.ThemeContext.get_for_stage(global.stage);
        this._themeSignal = this._themeContext.connect('changed', () => {
            const theme = this._themeContext.get_theme();
            if (this._globalMenu && theme !== this._globalMenuTheme) {
                this._globalMenuTheme.unload_stylesheet(this._globalMenuStylesheet);
                this._globalMenuTheme = theme;
                theme.load_stylesheet(this._globalMenuStylesheet);
            }
        });
        /** Other extensions' items Notchfolk keeps behind "+n" now. */
        this._tucked = new Set();
        this._leftTucked = new Set();
        this._page = 0;
        this._settingsChanged = [
            ...KEYS.map(key => settings.connect(`changed::${key}`, () => this._sync())),
            ...LOGO_KEYS.map(key => settings.connect(`changed::${key}`, () => this._syncLogo())),
        ];
        this._moved = topBar.connect('moved', () => this._sync());
        this._sessionChanged = Main.sessionMode.connect('updated', () => this._sync());
        this._menuExtensionsChanged = Main.extensionManager.connect('extension-state-changed', (_manager, extension) => {
            if ([LOGO_MENU_UUID, CONTROL_CENTER_UUID, GLOBAL_MENU_UUID].includes(extension.uuid))
                this._sync();
        });
        this._sync();
    }

    refresh() {
        this._skins.forEach(skin => skin.refresh());
    }

    /** Whether the bar is one to put items in: shown, along the top, and GNOME's own (not within another's panel). */
    get _wanted() {
        return Main.sessionMode.isPrimary && !Main.sessionMode.isLocked &&
            this._settings.get_boolean('top-bar-items') && !this._settings.get_boolean('standalone-island') &&
            this._topBar.isOn(Main.layoutManager.primaryMonitor) && Main.panel.get_parent() === Main.layoutManager.panelBox;
    }

    /** Whether Notchfolk's items are in the bar now. */
    get shown() {
        return Boolean(this._built);
    }

    get assistantShown() {
        return Boolean(this._items.assistant?.mapped);
    }

    _on(name) {
        return this._settings.get_boolean(`top-bar-${name}`);
    }

    get _globalMenuWanted() {
        return !this._destroyed && HAS_BUNDLED_GLOBAL_MENU && this._wanted && this._on('global-menu') &&
            Main.extensionManager.lookup(GLOBAL_MENU_UUID)?.state !== EXTENSION_ACTIVE;
    }

    async _syncGlobalMenu() {
        if (!this._globalMenuWanted) {
            this._stopGlobalMenu();
            return;
        }
        if (this._globalMenu || this._globalMenuLoading)
            return;
        this._globalMenuLoading = true;
        try {
            const {default: GlobalMenu} = await import('../desktop/global-menu/extension.js');
            if (!this._globalMenuWanted)
                return;
            const extension = this._controller._extension;
            const dir = extension.dir.resolve_relative_path('desktop/global-menu');
            const settings = extension.getSettings('org.gnome.shell.extensions.notchfolk.global-menu');
            this._globalMenuStylesheet = dir.get_child('stylesheet.css');
            this._globalMenuTheme = this._themeContext.get_theme();
            this._globalMenuTheme.load_stylesheet(this._globalMenuStylesheet);
            this._globalMenu = new GlobalMenu(dir, settings);
            this._globalMenu.enable();
            this._sync();
        } catch (error) {
            this._stopGlobalMenu();
            console.error('Notchfolk: could not start Global Menu', error);
        } finally {
            this._globalMenuLoading = false;
        }
    }

    _stopGlobalMenu() {
        const menu = this._globalMenu;
        this._globalMenu = null;
        try {
            menu?.disable();
        } catch (error) {
            console.error('Notchfolk: could not stop Global Menu', error);
        } finally {
            this._globalMenuTheme?.unload_stylesheet(this._globalMenuStylesheet);
            this._globalMenuTheme = this._globalMenuStylesheet = null;
        }
    }

    /** Builds, rebuilds or removes the items as Settings and the bar are. */
    _sync() {
        this._clear();
        this._syncGlobalMenu();
        if (!this._wanted) {
            this.emit('changed');
            return;
        }
        this._built = true;
        const tracker = Shell.WindowTracker.get_default();
        const workspaces = global.workspace_manager;
        const listen = (source, signal, callback) => this._watch.push([source, source.connect(signal, callback)]);

        const controlCenter = this._settings.get_boolean('desktop-control-center');
        const left = (controlCenter ? ['menu'] : LEFT).filter(name => name !== 'appName' && this._on(name));
        if (left.includes('menu') && Main.extensionManager.lookup(LOGO_MENU_UUID)?.state !== EXTENSION_ACTIVE)
            this._add('menu', this._buildMenu(), 'left');
        if (this._on('app')) {
            if (!this._globalMenu && Main.extensionManager.lookup(GLOBAL_MENU_UUID)?.state !== EXTENSION_ACTIVE) {
                const name = new St.Label({style_class: 'notchfolk-bar-app-name', y_align: Clutter.ActorAlign.CENTER});
                const label = barButton('Focused application name', name, {plain: true});
                label.reactive = label.can_focus = false;
                this._add('appName', label, 'left');
            }
            if (!Main.panel.statusArea[`${CONTROL_CENTER_UUID}-focused-app`])
                this._add('app', this._buildApp(), 'right');
        }
        if (left.includes('window'))
            this._add('window', this._buildWindow(), 'left');
        if (left.includes('workspaces')) {
            this._add('workspaces', this._buildWorkspaces(), 'left');
            listen(workspaces, 'notify::n-workspaces', () => this._syncDots());
            listen(workspaces, 'active-workspace-changed', () => this._syncDots());
            // GNOME's own shows the same dots: one set, Notchfolk's. Given back only if no other extension changed it.
            this._hideActivities(Main.panel.statusArea.activities?.container);
        }
        if (this._items.app || this._items.appName || this._items.window) {
            listen(tracker, 'notify::focus-app', () => this._syncApp());
            listen(global.display, 'notify::focus-window', () => this._syncApp());
            this._syncApp();
        }

        // GNOME's Quick Settings beside Notchfolk's items: the island's look behind it too, as behind their menus. Only
        // what is behind changes: the menu, its grid and its sliders are GNOME's.
        const quick = Main.panel.statusArea.quickSettings?.menu;
        if (quick) {
            const skin = new MenuGlass(quick, this._controller);
            this._skins.push(skin);
            listen(quick, 'open-state-changed', (_menu, open) => open && skin.show());
        }

        this._add('more', this._buildMore(), 'right');
        this._add('separator', barButton('', new St.Widget({style_class: 'notchfolk-bar-line', y_align: Clutter.ActorAlign.CENTER}), {plain: true}), 'right');
        this._items.separator.reactive = this._items.separator.can_focus = false;
        if (this._on('assistant')) {
            this._add('assistant', this._buildAssistant(), 'right');
            listen(this._items.assistant, 'notify::mapped', () => this.emit('changed'));
        }

        // Either side laid out anew (an item added, gone, wider), or the island's room changed: fitted again.
        for (const box of [Main.panel._leftBox, Main.panel._rightBox]) {
            listen(box, 'notify::allocation', () => this._fitLater());
            listen(box, 'child-added', () => this._placeLater());
            listen(box, 'child-removed', () => this._placeLater());
        }
        listen(Main.panel, 'notify::width', () => this._fitLater());
        listen(Main.panel, 'destroy', () => this._endLaters());
        this._reserved = this._topBar.connect('reserved-changed', () => this._fitLater());
        this._place();
        this._fitLater();
        this.emit('changed');
    }

    /** Puts `button` in the bar; a menu of Notchfolk's takes the island's look while open. */
    _add(name, button, side) {
        this._items[name] = button;
        // One with no menu of its own has GNOME's stand-in for one, which opens as the pointer comes from an open menu.
        if (button.menu instanceof PopupMenu.PopupMenu) {
            button.menu.actor.add_style_class_name('notchfolk-bar-menu');
            const skin = new MenuGlass(button.menu, this._controller);
            this._skins.push(skin);
            button.menu.connect('open-state-changed', (_menu, open) => open && skin.show());
        }
        Main.panel.addToStatusArea(ROLE[name], button, side === 'left' ? LEFT.indexOf(name) : 0, side);
    }

    _item(menu, text, run) {
        const item = new PopupMenu.PopupMenuItem(text);
        item.connect('activate', run);
        menu.addMenuItem(item);
        return item;
    }

    _syncLogo(logo = this._items.menu?.get_first_child()) {
        if (!logo)
            return;
        logo.icon_size = iconSize(this._settings.get_int('top-bar-logo-size'));
        logo.gicon = menuLogoIcon(this._settings, this._controller._extension.dir);
    }

    /** Desktop shortcuts and GNOME session actions, ordered as in Logo Menu. */
    _buildMenu() {
        const button = new DesktopMenuButton(0, 'Logo Menu');
        button.middleOpensOverview = true;
        button._clickGesture?.set_enabled(false);
        button.add_style_class_name('notchfolk-bar-item');
        const logo = new St.Icon({y_align: Clutter.ActorAlign.CENTER});
        this._syncLogo(logo);
        button.add_child(logo);

        const menu = button.menu;
        const separator = () => menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        const launch = (label, ids) => {
            const apps = Shell.AppSystem.get_default();
            const item = this._item(menu, label, () => ids.map(id => apps.lookup_app(id)).find(Boolean)?.activate());
            menu.connect('open-state-changed', (_menu, open) => {
                if (open)
                    item.setSensitive(ids.some(id => Boolean(apps.lookup_app(id))));
            });
        };
        this._item(menu, 'About This System', () => {
            menu.close(NO_MENU_ANIMATION);
            if (this._aboutSystem)
                return;
            const dialog = createAboutSystemDialog(this._controller._extension.metadata['version-name'], this._controller._extension.dir);
            this._aboutSystem = dialog;
            dialog.connect('destroy', () => (this._aboutSystem = null));
            if (!dialog.open())
                dialog.destroy();
        });
        separator();
        this._item(menu, 'App Grid', () => Main.overview.showApps());
        separator();
        launch('System Monitor', ['org.gnome.SystemMonitor.desktop', 'gnome-system-monitor.desktop']);
        launch('Terminal', ['org.gnome.Terminal.desktop', 'org.gnome.Console.desktop', 'org.gnome.Ptyxis.desktop',
            'com.mitchellh.ghostty.desktop', 'org.kde.konsole.desktop']);
        launch('Extensions', ['org.gnome.Extensions.desktop', 'org.gnome.Shell.Extensions.desktop',
            'com.mattjakeman.ExtensionManager.desktop']);
        separator();
        const system = SystemActions.getDefault();
        const actions = [
            ['Sleep', 'canSuspend', () => system.activateSuspend()],
            ['Restart…', 'canRestart', () => system.activateRestart()],
            ['Shut Down…', 'canPowerOff', () => system.activatePowerOff()],
            null,
            ['Lock Screen', 'canLockScreen', () => system.activateLockScreen()],
            ['Log Out…', 'canLogout', () => system.activateLogout()],
        ];
        const items = [];
        for (const action of actions) {
            if (action) {
                const [label, capability, run] = action;
                items.push([this._item(menu, label, run), capability]);
            } else {
                separator();
            }
        }
        menu.connect('open-state-changed', (_menu, open) => {
            if (open)
                items.forEach(([item, capability]) => (item.visible = system[capability]));
        });
        return button;
    }

    /** The focused app icon and its current windows. */
    _buildApp() {
        const button = new DesktopMenuButton(0, 'Focused Application');
        button._clickGesture?.set_enabled(false);
        button.add_style_class_name('notchfolk-bar-item');
        const {menu} = button;
        const open = menu.open.bind(menu);
        menu.open = (...args) => {
            if (!menu.isOpen)
                this._fillAppMenu(menu);
            return open(...args);
        };
        return button;
    }

    _fillAppMenu(menu) {
        menu.removeAll();
        const app = this._app;
        if (!app)
            return;
        const windows = app.get_windows().filter(window => !window.skip_taskbar);
        const focused = windows.includes(this._window) ? this._window : windows[0];
        const name = app.get_name();
        for (const window of windows) {
            this._item(menu, window.get_title() || name, () => {
                if (app.get_windows().includes(window))
                    Main.activateWindow(window);
            });
        }
        if (windows.length)
            menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        const close = this._item(menu, 'Close Window', () => {
            if (focused && app.get_windows().includes(focused) && focused.can_close())
                focused.delete(global.get_current_time());
        });
        close.setSensitive(Boolean(focused?.can_close()));
        this._item(menu, `Quit ${name}`, () => app.request_quit());
    }

    /** "Window": what GNOME does with the focused window. Apps' own File and Edit menus are not GNOME's to show. */
    _buildWindow() {
        const button = barButton('Window', new St.Label({text: 'Window', style_class: 'notchfolk-bar-window', y_align: Clutter.ActorAlign.CENTER}));
        const {menu} = button;
        const act = run => () => this._window && run(this._window);
        const minimize = this._item(menu, 'Minimize', act(window => window.minimize()));
        const larger = this._item(menu, 'Maximize', act(window => (this._maximized(window) ? unmaximize(window) : maximize(window))));
        const tiles = [this._item(menu, 'Tile Left', act(window => this._tile(window, 0))),
            this._item(menu, 'Tile Right', act(window => this._tile(window, 1)))];
        const move = new PopupMenu.PopupSubMenuMenuItem('Move to Workspace');
        menu.addMenuItem(move);
        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        const close = this._item(menu, 'Close', act(window => window.delete(global.get_current_time())));
        menu.connect('open-state-changed', (_menu, open) => {
            if (!open)
                return;
            const window = this._window;
            minimize.visible = Boolean(window?.can_minimize());
            larger.visible = Boolean(window?.can_maximize());
            larger.label.text = window && this._maximized(window) ? 'Restore' : 'Maximize';
            tiles.forEach(item => (item.visible = Boolean(window?.allows_resize() && window.allows_move())));
            close.visible = Boolean(window?.can_close());
            move.menu.removeAll();
            const count = global.workspace_manager.n_workspaces;
            const here = window?.get_workspace().index();
            for (let index = 0; index < count; index++) {
                const item = this._item(move.menu, `Workspace ${index + 1}`, act(target => target.change_workspace_by_index(index, false)));
                item.setOrnament(index === here ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
            }
            move.visible = Boolean(window) && !window.is_on_all_workspaces() && count > 1;
        });
        return button;
    }

    _maximized(window) {
        return window.maximized_horizontally && window.maximized_vertically;
    }

    /** `window` over the left (0) or right (1) half of its display's work area. */
    _tile(window, half) {
        unmaximize(window);
        const area = window.get_work_area_current_monitor();
        const width = Math.floor(area.width / 2);
        window.move_resize_frame(true, area.x + half * width, area.y, width, area.height);
    }

    /** A dot for each workspace, the one shown longer: a click goes to that one (on the one shown, to the overview),
     * scrolling to the next or the one before. */
    _buildWorkspaces() {
        this._dots = new St.BoxLayout({style_class: 'notchfolk-bar-dots', y_align: Clutter.ActorAlign.CENTER});
        const button = barButton('Workspaces', this._dots, {plain: true});
        button.accessible_name = 'Workspaces';
        const manager = global.workspace_manager;
        const go = index => manager.get_workspace_by_index(index)?.activate(global.get_current_time());
        button.connect('button-release-event', (_actor, event) => {
            if (event.get_button() !== PRIMARY_BUTTON)
                return Clutter.EVENT_PROPAGATE;
            const [x] = event.get_coords();
            const dots = this._dots.get_children();
            // The nearest dot: the room between two is either's.
            const centre = dot => dot.get_transformed_position()[0] + dot.get_transformed_size()[0] / 2;
            const at = dots.reduce((best, dot, index) => (Math.abs(centre(dot) - x) < Math.abs(centre(dots[best]) - x) ? index : best), 0);
            if (at === manager.get_active_workspace_index())
                Main.overview.toggle();
            else
                go(at);
            return Clutter.EVENT_STOP;
        });
        let turned = 0;
        button.connect('scroll-event', (_actor, event) => {
            const direction = event.get_scroll_direction();
            let step = direction === Clutter.ScrollDirection.UP ? -1 : direction === Clutter.ScrollDirection.DOWN ? 1 : 0;
            if (direction === Clutter.ScrollDirection.SMOOTH) {
                // A touchpad's small steps add up to one workspace.
                turned += event.get_scroll_delta()[1];
                if (Math.abs(turned) < 1)
                    return Clutter.EVENT_STOP;
                step = Math.sign(turned);
                turned = 0;
            }
            const next = manager.get_active_workspace_index() + step;
            if (step && next >= 0 && next < manager.n_workspaces)
                go(next);
            return Clutter.EVENT_STOP;
        });
        this._syncDots();
        return button;
    }

    _syncDots() {
        if (!this._dots)
            return;
        const manager = global.workspace_manager;
        const dots = this._dots.get_children();
        for (let index = dots.length; index < manager.n_workspaces; index++)
            this._dots.add_child(new St.Widget({style_class: 'notchfolk-bar-dot', y_align: Clutter.ActorAlign.CENTER}));
        dots.slice(manager.n_workspaces).forEach(dot => dot.destroy());
        const active = manager.get_active_workspace_index();
        this._dots.get_children().forEach((dot, index) => {
            if (index === active)
                dot.add_style_class_name('active');
            else
                dot.remove_style_class_name('active');
        });
    }

    /** "+n": other extensions' items that found no room beside the island; a click shows those instead. */
    _buildMore() {
        this._moreLabel = new St.Label({style_class: 'notchfolk-bar-more', y_align: Clutter.ActorAlign.CENTER});
        const button = barButton('More', this._moreLabel, {plain: true});
        button.accessible_name = 'More items';
        button.hide();
        button.connect('button-release-event', (_actor, event) => {
            if (event.get_button() !== PRIMARY_BUTTON)
                return Clutter.EVENT_PROPAGATE;
            this._page++;
            this._fit();
            return Clutter.EVENT_STOP;
        });
        return button;
    }

    /** The sparkle: Notchfolk's assistant, opened from the island as its shortcut does. */
    _buildAssistant() {
        const button = barButton('Assistant', new St.Icon({gicon: icon('notchfolk-sparkle-symbolic'), icon_size: iconSize(13),
            style_class: 'notchfolk-bar-icon', y_align: Clutter.ActorAlign.CENTER}), {plain: true});
        button.accessible_name = 'Assistant';
        button.connect('button-release-event', (_actor, event) => {
            if (event.get_button() !== PRIMARY_BUTTON)
                return Clutter.EVENT_PROPAGATE;
            this.emit('assistant-requested');
            return Clutter.EVENT_STOP;
        });
        return button;
    }

    /** The focused app and its window; kept while the keyboard is the shell's (a menu of the bar's open), gone once
     * no app has it. */
    _syncApp() {
        const app = Shell.WindowTracker.get_default().focus_app;
        const focused = global.display.focus_window;
        if (!app && global.stage.key_focus)
            return;
        const button = this._items.app;
        if (button && app !== this._app) {
            button.menu.close(NO_MENU_ANIMATION);
            button.get_first_child()?.destroy();
            if (app)
                button.add_child(app.create_icon_texture(iconSize(20)));
            button.accessible_name = app?.get_name() ?? 'Focused Application';
        }
        const label = this._items.appName?.get_first_child();
        const name = app?.get_name() ?? '';
        if (label && label.text !== name)
            label.text = name;
        this._app = app;
        const window = focused && !focused.skip_taskbar ? focused : null;
        if (window !== this._window) {
            if (this._window)
                this._window.disconnect(this._windowGone);
            this._window = window;
            this._windowGone = window?.connect('unmanaged', () => {
                this._window = null;
                this._syncApp();
            });
        }
        this._has = {app: Boolean(app), appName: Boolean(app), window: Boolean(app && this._window)};
        this._fitLater();
    }

    _later(name, run) {
        if (this._ended || this._laters[name])
            return;
        // On idle, not while the bar is being laid out.
        this._laters[name] = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            delete this._laters[name];
            run();
            return GLib.SOURCE_REMOVE;
        });
    }

    _dropLaters() {
        Object.values(this._laters).forEach(id => GLib.source_remove(id));
        this._laters = {};
    }

    _endLaters() {
        this._ended = true;
        this._dropLaters();
    }

    _fitLater() {
        this._later('fit', () => this._fit());
    }

    _placeLater() {
        this._later('place', () => {
            this._place();
            this._fit();
        });
    }

    /** Other extensions' items on the right, left to right: neither Notchfolk's nor GNOME's. */
    _others() {
        const own = new Set([...Object.keys(Main.panel.statusArea).filter(role => role.startsWith('notchfolk-') || GNOME_ROLES.includes(role))
            .map(role => Main.panel.statusArea[role]?.container)]);
        return Main.panel._rightBox.get_children().filter(item =>
            !own.has(item) && !item.has_style_class_name?.('cc-panel-clock-label'));
    }

    /** Keep app and assistant actions before the separator, outside the system indicator group. */
    _place() {
        const box = Main.panel._rightBox;
        const put = (item, index) => {
            if (item && box.get_child_at_index(index) !== item)
                box.set_child_at_index(item, index);
        };
        put(this._items.more?.container, 0);
        let previous = this._others().at(-1) ?? this._items.more?.container;
        for (const name of ['app', 'assistant', 'separator']) {
            const item = this._items[name]?.container;
            if (!item)
                continue;
            const children = box.get_children().filter(child => child !== item);
            put(item, children.indexOf(previous) + 1);
            previous = item;
        }
        const clock = Main.panel.statusArea['notchfolk-clock']?.container;
        if (clock?.get_parent() === box)
            put(clock, box.get_n_children() - 1);
    }

    /** Shows what fits beside the island: on the left Notchfolk's own items, the last giving way first; on the right as
     * many of other extensions' as fit, the rest behind "+n". Nothing is pushed over the island. */
    _fit() {
        if (!this._built)
            return;
        const width = item => (item ? item.get_preferred_width(-1)[1] : 0);
        const room = Math.max(0, (Main.panel.width - Math.max(0, this._topBar.reserved)) / 2);

        const has = this._has ?? {app: false, appName: false, window: false};
        // The logo menu anchors the left edge and never moves or hides for other items: whatever else is on
        // the side, Notchfolk's or another extension's, gives way from the island end first.
        // Shown again unconditionally: a tucked item's own child may read hidden because we hid the
        // container, and trusting that would keep it hidden for good once the island shrinks.
        const leftChildren = Main.panel._leftBox.get_children();
        for (const item of leftChildren) {
            if (this._leftTucked.has(item) && !LEFT.some(name => this._items[name]?.container === item))
                item.visible = true;
        }
        this._leftTucked.clear();
        const ownHidden = new Set(LEFT.filter(name => !(has[name] ?? true))
            .map(name => this._items[name]?.container));
        const left = leftChildren.filter(item => (item.visible || ownHidden.has(item)) && !ownHidden.has(item));
        const menu = this._items.menu?.container;
        if (menu && left.includes(menu)) {
            left.splice(left.indexOf(menu), 1);
            left.unshift(menu);
        }
        const shownLeft = anchoredFit(left.map(width), room);
        left.forEach((item, index) => {
            if (!shownLeft[index])
                this._leftTucked.add(item);
            if (item.visible !== shownLeft[index])
                item.visible = shownLeft[index];
        });
        const app = this._items.app?.container;
        if (app && app.visible !== has.app)
            app.visible = has.app;

        // An item its own extension hides stays hidden: only those it shows are counted, or tucked away.
        const others = this._others().filter(item => item.get_first_child()?.visible ?? item.visible);
        const more = this._items.more.container;
        const line = this._items.separator.container;
        const fixed = Main.panel._rightBox.get_children()
            .filter(item => item !== more && item !== line && !others.includes(item) && (item.visible || item === Main.panel.statusArea['notchfolk-clock']?.container))
            .reduce((sum, item) => sum + width(item), 0);
        const lined = Boolean(others.length || app?.visible || this._items.assistant?.container.visible);
        const lineWidth = lined ? width(line) || 9 : 0;
        if (this._moreLabel.text === '')
            this._moreLabel.text = '+9';
        const range = overflowRange(others.map(width), room - fixed - lineWidth, width(more), this._page);
        this._page = range.hidden ? this._page % range.pages : 0;
        this._tucked.clear();
        others.forEach((item, index) => {
            const shown = index >= range.from && index < range.to;
            if (!shown)
                this._tucked.add(item);
            if (item.visible !== shown)
                item.visible = shown;
        });
        const text = `+${range.hidden}`;
        if (this._moreLabel.text !== text)
            this._moreLabel.text = text;
        if (this._items.more.visible !== range.hidden > 0)
            this._items.more.visible = range.hidden > 0;
        if (this._items.separator.visible !== lined)
            this._items.separator.visible = lined;
    }

    _hideActivities(activities) {
        if (!activities?.visible || this._activities)
            return;
        const state = {actor: activities, changed: false, changing: false, signal: 0};
        state.signal = activities.connect('notify::visible', () => {
            if (!state.changing)
                state.changed = true;
        });
        this._activities = state;
        state.changing = true;
        try {
            activities.hide();
        } finally {
            state.changing = false;
        }
    }

    _restoreActivities() {
        const state = this._activities;
        this._activities = null;
        if (!state)
            return;
        state.actor.disconnect(state.signal);
        if (!state.changed)
            state.actor.visible = true;
    }

    /** Takes Notchfolk's items out and gives back what it hid. */
    _clear() {
        if (!this._built)
            return;
        this._built = false;
        this._dropLaters();
        this._watch.splice(0).forEach(([source, id]) => source.disconnect(id));
        if (this._reserved !== undefined && this._reserved !== null)
            this._topBar.disconnect(this._reserved);
        this._reserved = null;
        if (this._window)
            this._window.disconnect(this._windowGone);
        this._window = this._app = null;
        this._items.menu?.menu.close(NO_MENU_ANIMATION);
        this._aboutSystem?.destroy();
        this._items.app?.menu.close(NO_MENU_ANIMATION);
        this._skins.splice(0).forEach(skin => skin.destroy());
        Object.values(this._items).forEach(item => item.destroy());
        this._items = {};
        this._dots = this._moreLabel = null;
        // Shown again as their own extensions have them.
        for (const item of Main.panel?._rightBox?.get_children() ?? []) {
            if (this._tucked.has(item))
                item.visible = item.get_first_child()?.visible ?? true;
        }
        for (const item of Main.panel?._leftBox?.get_children() ?? []) {
            if (this._leftTucked.has(item))
                item.visible = true;
        }
        this._tucked.clear();
        this._leftTucked.clear();
        this._page = 0;
        this._restoreActivities();
    }

    destroy() {
        this._destroyed = true;
        this._themeContext.disconnect(this._themeSignal);
        this._stopGlobalMenu();
        this.disconnectAll();
        this._settingsChanged.forEach(id => this._settings.disconnect(id));
        this._topBar.disconnect(this._moved);
        Main.sessionMode.disconnect(this._sessionChanged);
        Main.extensionManager.disconnect(this._menuExtensionsChanged);
        this._clear();
    }
}
