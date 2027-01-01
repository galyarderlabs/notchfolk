// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
// Copyright (C) 2026 zickrian

// Notchfolk's Settings window: GSettings for the island and the assistant, plus what notchfolkd keeps itself
// (timer lengths, clipboard history, AI models), over D-Bus.

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';
import PangoCairo from 'gi://PangoCairo';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {addDockPreferences} from './desktop/dock/prefs.js';
import {addControlCenterPreferences} from './desktop/control-center/prefs.js';
import {appBackupGroup} from './src/appBackupPrefs.js';
import {DesktopAppInfo} from './src/appInfo.js';
import {BMS_UUID} from './src/bmsRules.js';
import {PHOTO_SOURCE} from './src/desktopWidgets/photoRules.js';
import {Bot, COLORS, NATURAL, SHAPES, paletteFor} from './src/bot.js';
import {desktopSetupGroup, showDesktopSetup} from './src/desktopSetupPrefs.js';
import {buildConfigPage as buildLockscreenPage} from './desktop/lockscreen/src/prefs/configPage.js';
import {desktopPresetGroup} from './src/desktopPresetPrefs.js';
import {canImportProfile, DESKTOP_PROFILES, importDesktopProfile, LEGACY_DESKTOP, resolveDesktopProfile} from './src/desktopProfiles.js';
import {paintRim} from './src/glow.js';
import {CARD_PAGES} from './src/homeRules.js';
import {keepLogoPresets, logoChoices, menuLogoIcon} from './src/logoIcons.js';
import {PROVIDER_ORDER, moveAmong, movePage, pageOrder, storedOrder} from './src/pageOrder.js';
import {prefsPageName} from './src/prefsLayout.js';
import {listenForSuperV} from './src/shortcutRecorder.js';
import {catalogModels, hermesModels, hermesProviders, hermesThinkingModel, thinkingChoices, thinkingModel} from './src/thinking.js';
import * as WorldClocks from './src/worldClocks.js';

const DAEMON = 'io.galyarderlabs.notchfolk.Daemon';
const DAEMON_PATH = '/io/galyarderlabs/notchfolk/Daemon';
const POMODORO_INTERFACE = 'io.galyarderlabs.notchfolk.Pomodoro1';
const CLIPBOARD_INTERFACE = 'io.galyarderlabs.notchfolk.Clipboard1';
const AGENTS_INTERFACE = 'io.galyarderlabs.notchfolk.Agents1';
const ASSISTANT_INTERFACE = 'io.galyarderlabs.notchfolk.Assistant1';
const ROUTER_INTERFACE = 'io.galyarderlabs.notchfolk.Router1';
/** Edits to the timer are sent once typing pauses for this long. */
const SAVE_DELAY_MS = 400;

// Runs in a process of its own when Settings opens, never inside GNOME Shell.
export default class NotchfolkPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window.set_default_size(560, 680);
        window.add(this._islandPage(settings, window));
        window.add(this._barPage(settings, window));
        const lockSettings = this.getSettings('org.gnome.shell.extensions.notchfolk.lockscreen');
        const lockSignals = [];
        const lockCleanup = [];
        const lockPage = buildLockscreenPage(window, lockSettings, this.gettext.bind(this),
            lockSignals, lockCleanup);
        lockPage.title = 'Lock Screen';
        lockPage.name = 'lockscreen';
        window.add(lockPage);
        window.add(this._widgetsPage(settings, window));
        window.add(this._pagesPage(settings, window));
        window.add(this._alertsPage(settings));
        window.add(this._worldPage(settings, window));
        window.add(this._voicePage(settings, window));
        window.add(this._usagePage(settings, window));
        window.add(this._integrationsPage(settings));
        window.add(this._aboutPage(settings, window));
        // A page asked for by the island (its Update button: About), once, also while open.
        const showAsked = () => {
            const asked = settings.get_string('prefs-page');
            if (!asked)
                return false;
            settings.reset('prefs-page');
            if (asked === 'desktop-setup') {
                window.visible_page_name = 'bar-dock';
                showDesktopSetup(window, settings, this.dir);
                return true;
            }
            const name = prefsPageName(asked);
            if (!name)
                return false;
            window.visible_page_name = name;
            return true;
        };
        // Asked while open (perhaps behind other windows): brought forward too.
        const asked = settings.connect('changed::prefs-page', () => showAsked() && window.present());
        window.connect('close-request', () => {
            settings.disconnect(asked);
            for (const id of lockSignals.splice(0))
                lockSettings.disconnect(id);
            for (const cleanup of lockCleanup.splice(0))
                cleanup();
            return false;
        });
        showAsked();
    }

    // The version, where to get help, a bug report to paste, and a way back to the defaults.
    _aboutPage(settings, window) {
        const page = new Adw.PreferencesPage({title: 'About', name: 'about', icon_name: 'help-about-symbolic'});
        const header = new Gtk.Box({spacing: 14, margin_bottom: 4});
        const logo = Gio.File.new_for_path(GLib.build_filenamev([this.path, 'notchfolk-logo.png']));
        header.append(new Gtk.Image({gicon: new Gio.FileIcon({file: logo}), pixel_size: 56,
            accessible_role: Gtk.AccessibleRole.PRESENTATION}));
        const names = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 2, valign: Gtk.Align.CENTER});
        names.append(new Gtk.Label({label: 'Notchfolk', css_classes: ['title-2'], xalign: 0}));
        names.append(new Gtk.Label({label: this.metadata['version-name'] ?? '', css_classes: ['dim-label'], xalign: 0}));
        names.append(new Gtk.Label({label: 'A little world in your notch — music, calendar, focus, tasks ' +
            'and an AI assistant, living in a glass island at the top of your screen.',
            css_classes: ['dim-label'], wrap: true, xalign: 0}));
        header.append(names);
        const top = new Adw.PreferencesGroup();
        top.add(header);
        page.add(top);
        const about = new Adw.PreferencesGroup();
        const link = (title, subtitle, url) => {
            const row = new Adw.ActionRow({title, subtitle, activatable: true});
            row.add_suffix(new Gtk.Image({icon_name: 'adw-external-link-symbolic'}));
            row.connect('activated', () => new Gtk.UriLauncher({uri: url}).launch(window, null, null));
            return row;
        };
        // Whether a newer Notchfolk is out, as notchfolkd last found, and the switch for asking.
        for (const row of updateRows(settings, window, this.metadata['version-name'] ?? '', this.path))
            about.add(row);
        about.add(link('Website', 'Features, installing and updating', 'https://github.com/galyarderlabs/notchfolk'));
        about.add(link('Report a problem', 'On GitHub; paste the report below in it', 'https://github.com/galyarderlabs/notchfolk/issues/new/choose'));
        const report = new Adw.ActionRow({title: 'Copy a bug report', subtitle: 'What’s installed, what works, and recent activity, ready to paste into a report',
            activatable: true});
        report.add_suffix(new Gtk.Image({icon_name: 'edit-copy-symbolic'}));
        report.connect('activated', () => copyReport(window, report));
        about.add(report);
        page.add(about);

        const reset = new Adw.PreferencesGroup({title: 'Settings'});
        const resetRow = new Adw.ActionRow({title: 'Reset all settings', subtitle: 'Back to how Notchfolk came; your data stays',
            activatable: true});
        resetRow.connect('activated', () => confirm(window, {
            heading: 'Reset all of Notchfolk’s settings?',
            body: 'Every option goes back to its default. Your tasks, events, clipboard history and files stay.',
            action: 'Reset',
        }, () => {
            // Not Notchfolk's state: which update was announced, the page asked for, and a focus session's Do Not Disturb.
            const state = ['update-shown', 'prefs-page', 'focus-dnd-owned', 'focus-dnd-declined'];
            for (const key of settings.settings_schema.list_keys().filter(key => !state.includes(key)))
                settings.reset(key);
            // The timer's lengths, kept by notchfolkd: an empty config is its defaults.
            Gio.DBus.session.call(DAEMON, DAEMON_PATH, POMODORO_INTERFACE, 'SetConfig', new GLib.Variant('(s)', ['{}']),
                null, Gio.DBusCallFlags.NONE, -1, null, null);
        }));
        reset.add(resetRow);
        page.add(reset);
        const credits = new Adw.PreferencesGroup();
        credits.add(new Gtk.Label({label: '© 2026 Galyarder Labs and zickrian; free software under the GPL.',
            css_classes: ['dim-label', 'caption'], wrap: true, justify: Gtk.Justification.CENTER}));
        page.add(credits);
        return page;
    }

    // AI plan usage: only the providers signed in on this computer are listed.
    _usagePage(settings, window) {
        const page = new Adw.PreferencesPage({title: 'AI Usage', name: 'ai-usage', icon_name: 'power-profile-performance-symbolic'});
        const found = usageProviders(settings);
        const group = new Adw.PreferencesGroup({
            title: 'AI Usage',
            description: found.length
                ? 'How much of your plans\' limits is used, on a Usage page in the open island, with a warning ' +
                  'as one nears its end. Turn the Usage tab on under Pages. Found from the apps you are signed in to.'
                : 'Sign in to Claude Code, Codex, Grok, Antigravity, OpenCode, Qwen Code or Mistral Vibe to see your plan.',
        });
        const rows = found.map(({key, title, subtitle}) => switchRow(settings, key, title, subtitle));
        const warn = spinRow(settings, 'usage-warn', 'Warn at', 'Share of a limit, in %', 50, 99);
        const critical = spinRow(settings, 'usage-critical', 'Warn again at', 'Share of a limit, in %', 50, 100);
        // The second warning never comes before the first.
        const ordered = [
            settings.connect('changed::usage-warn', () => {
                if (settings.get_int('usage-critical') < settings.get_int('usage-warn'))
                    settings.set_int('usage-critical', settings.get_int('usage-warn'));
            }),
            settings.connect('changed::usage-critical', () => {
                if (settings.get_int('usage-critical') < settings.get_int('usage-warn'))
                    settings.set_int('usage-warn', settings.get_int('usage-critical'));
            }),
        ];
        window.connect('close-request', () => {
            ordered.forEach(id => settings.disconnect(id));
            return false;
        });
        for (const row of found.length ? [...rows, warn, critical] : []) {
            settings.bind('usage-enabled', row, 'sensitive', Gio.SettingsBindFlags.GET);
            group.add(row);
        }
        page.add(group);

        // How the plans show: one at a time, or all on the page at once (Settings → AI Usage → Layout).
        if (found.length) {
            const layoutGroup = new Adw.PreferencesGroup({title: 'Layout'});
            layoutGroup.add(choiceRow(settings, 'usage-layout', 'Show', 'With more than one plan', [
                ['single', 'One at a time'],
                ['rows', 'All, in rows'],
                ['columns', 'All, side by side'],
            ]));
            settings.bind('usage-enabled', layoutGroup, 'sensitive', Gio.SettingsBindFlags.GET);
            page.add(layoutGroup);
        }

        // With more than one plan there is an order to choose (Settings → AI Usage → Order).
        if (found.length > 1) {
            const orderGroup = usageOrderGroup(settings, window, found);
            settings.bind('usage-enabled', orderGroup, 'sensitive', Gio.SettingsBindFlags.GET);
            page.add(orderGroup);
        }

        return page;
    }

    _agentsGroup(settings) {
        const agents = agentsFound();
        if (!agents.length)
            return null;
        const group = new Adw.PreferencesGroup({
            title: 'AI Agents',
            description: 'Answer your coding agents from the island when they ask, and know when they are done. ' +
                'On by default; off, Notchfolk stops getting that agent\'s alerts.',
        });
        for (const {provider, title, subtitle} of agents) {
            group.add(switchRow(settings, `agent-alerts-${provider}`, title, subtitle));
            if (provider === 'codex') {
                const cards = switchRow(settings, 'agent-asks-codex', 'Codex permission cards',
                    'Allow or deny from the island; off, Codex asks or approves by itself');
                settings.bind('agent-alerts-codex', cards, 'visible', Gio.SettingsBindFlags.GET);
                group.add(cards);
            }
        }
        return group;
    }

    // Router usage from the local gateway, a remote server or a compatible proxy.
    _addRouter(page, settings) {
        const group = new Adw.PreferencesGroup({
            title: 'Router',
            description: 'Three modes: Local uses this computer’s gateway token; Remote uses a dashboard password; ' +
                'a compatible proxy uses an API key at /notch?period=…. Turn the feature on under Pages. ' +
                'Remote secrets stay in GNOME Keyring and require HTTPS.',
        });
        group.add(choiceRow(settings, 'router-connection', 'Connection',
            'Local derives the same-machine CLI token automatically. Choose Remote for a server or proxy.', [
            ['local', 'Local · This computer'],
            ['remote', 'Remote'],
        ]));
        const base = new Adw.EntryRow({title: 'Base URL', text: settings.get_string('router-base-url')});
        base.connect('changed', () => {
            if (base.text !== settings.get_string('router-base-url'))
                settings.set_string('router-base-url', base.text);
        });
        const urlChanged = settings.connect('changed::router-base-url', () => {
            if (base.text !== settings.get_string('router-base-url'))
                base.text = settings.get_string('router-base-url');
        });
        base.connect('destroy', () => settings.disconnect(urlChanged));
        group.add(base);
        const auth = choiceRow(settings, 'router-auth', 'Remote mode',
            'Choose how Notchfolk authenticates to the remote server.', [
            ['password', 'Dashboard password'],
            ['proxy', 'Compatible proxy · API key'],
        ]);
        group.add(auth);

        const secretRow = (kind, title, secretName) => {
            const entry = new Adw.PasswordEntryRow({title});
            const save = new Gtk.Button({label: 'Save', valign: Gtk.Align.CENTER});
            entry.add_suffix(save);
            const saved = new Adw.ActionRow({title, subtitle: 'Not saved'});
            const remove = new Gtk.Button({label: 'Remove', valign: Gtk.Align.CENTER, visible: false});
            saved.add_suffix(remove);
            group.add(entry);
            group.add(saved);

            const status = () => Gio.DBus.session.call(DAEMON, DAEMON_PATH, ROUTER_INTERFACE, 'HasCredential',
                new GLib.Variant('(s)', [kind]), new GLib.VariantType('(b)'), Gio.DBusCallFlags.NONE, -1, null,
                (bus, result) => {
                    try {
                        const [exists] = bus.call_finish(result).deepUnpack();
                        saved.subtitle = exists ? 'Saved in GNOME Keyring on this computer' : 'Not saved';
                        remove.visible = exists;
                    } catch {
                        saved.subtitle = 'Notchfolk’s background service is unavailable';
                        remove.visible = false;
                    }
                });
            const call = (method, value = null) => {
                const params = method === 'SetCredential'
                    ? new GLib.Variant('(sss)', [kind, value, settings.get_string('router-base-url')])
                    : new GLib.Variant('(ss)', [kind, settings.get_string('router-base-url')]);
                save.sensitive = remove.sensitive = false;
                saved.subtitle = method === 'SetCredential' ? 'Saving to GNOME Keyring…' : 'Removing…';
                Gio.DBus.session.call(DAEMON, DAEMON_PATH, ROUTER_INTERFACE, method, params, null,
                    Gio.DBusCallFlags.NONE, -1, null, (bus, result) => {
                        try {
                            bus.call_finish(result);
                            entry.text = '';
                            status();
                        } catch (e) {
                            saved.subtitle = `Could not update ${secretName}: ${e.message}`;
                        } finally {
                            save.sensitive = remove.sensitive = true;
                        }
                    });
            };
            save.connect('clicked', () => {
                const value = entry.text.trim();
                if (!value) {
                    saved.subtitle = `Enter the ${secretName} first`;
                    return;
                }
                call('SetCredential', value);
            });
            remove.connect('clicked', () => call('ClearCredential'));
            return {entry, row: saved, status};
        };
        const password = secretRow('remote-password', 'Dashboard password', 'password');
        const proxyKey = secretRow('proxy-key', 'Proxy API key', 'API key');
        group.add(choiceRow(settings, 'router-period', 'Period', 'What the chip and the page count', [
            ['today', 'Today'],
            ['24h', 'Last 24 hours'],
            ['7d', 'Last 7 days'],
        ]));
        group.add(switchRow(settings, 'router-notch', 'Show on the notch',
            'Show the usage chip beside the clock when the gateway is connected'));
        // The status line follows the gateway: connected with its version, or what is wrong.
        const status = new Adw.ActionRow({title: 'Status', subtitle: 'Not checked yet'});
        group.add(status);
        const describe = state => {
            if (!state || !state.status)
                return settings.get_boolean('router-enabled') ? 'Not checked yet' : 'Off';
            if (state.status === 'connected')
                return `Connected · ${state.version}`;
            if (state.status === 'unauthorized')
                return 'Unauthorized: check the selected authentication details';
            if (state.status === 'needs-local-setup')
                return 'Local token not found · run the gateway on this computer';
            if (state.status === 'needs-credentials')
                return 'Save the password or proxy key for the selected Remote mode';
            if (state.status === 'needs-configuration')
                return 'Enter the Remote base URL';
            if (state.status === 'keyring-unavailable')
                return 'GNOME Keyring is unavailable or locked';
            if (state.status === 'https-required')
                return 'Remote password login requires HTTPS (HTTP is allowed on this computer only)';
            if (state.status === 'outdated')
                return `Update your gateway first (found ${state.version})`;
            if (state.status === 'unreachable')
                return 'Unreachable: the gateway is not answering';
            if (state.status === 'invalid-response')
                return 'Connected, but the proxy returned unsupported usage data';
            return 'Off';
        };
        // notchfolkd's Router1 State property, read now and again as the settings that drive it change;
        // notchfolkd itself polls only while the island shows the chip or the page.
        const request = new Gio.Cancellable();
        let pending = false;
        let queued = false;
        const read = () => {
            if (request.is_cancelled())
                return;
            if (pending) {
                queued = true;
                return;
            }
            pending = true;
            Gio.DBus.session.call(DAEMON, DAEMON_PATH,
                'org.freedesktop.DBus.Properties', 'Get',
                new GLib.Variant('(ss)', ['io.galyarderlabs.notchfolk.Router1', 'State']),
                new GLib.VariantType('(v)'), Gio.DBusCallFlags.NONE, 1500, request,
                (connection, result) => {
                    pending = false;
                    if (request.is_cancelled())
                        return;
                    let reply = null;
                    try {
                        reply = connection.call_finish(result);
                    } catch {
                        if (!queued)
                            status.subtitle = settings.get_boolean('router-enabled')
                                ? 'Notchfolk background service is unavailable' : 'Off';
                    }
                    if (queued) {
                        queued = false;
                        read();
                        return;
                    }
                    if (!reply)
                        return;
                    try {
                        const raw = reply.get_child_value(0).get_variant().deepUnpack();
                        status.subtitle = describe(JSON.parse(raw));
                    } catch {
                        status.subtitle = settings.get_boolean('router-enabled')
                            ? 'Router status could not be read' : 'Off';
                    }
                });
        };
        const watched = ['router-enabled', 'router-connection', 'router-auth', 'router-base-url', 'router-period']
            .map(key => settings.connect(`changed::${key}`, read));
        page.connect('destroy', () => {
            request.cancel();
            watched.forEach(id => settings.disconnect(id));
        });
        const stateChanged = Gio.DBus.session.signal_subscribe(DAEMON, 'org.freedesktop.DBus.Properties',
            'PropertiesChanged', DAEMON_PATH, null, Gio.DBusSignalFlags.NONE,
            (_connection, _sender, _path, _interface, _signal, parameters) => {
                const [name] = parameters.deepUnpack();
                if (name === ROUTER_INTERFACE)
                    read();
            });
        page.connect('destroy', () => Gio.DBus.session.signal_unsubscribe(stateChanged));
        read();
        const syncMode = () => {
            const remote = settings.get_string('router-connection') === 'remote';
            const proxy = settings.get_string('router-auth') === 'proxy';
            base.visible = auth.visible = remote;
            // The authentication choice follows Remote; each secret is shown only for its own method.
            password.entry.visible = password.row.visible = remote && !proxy;
            proxyKey.entry.visible = proxyKey.row.visible = remote && proxy;
            if (remote)
                (proxy ? proxyKey : password).status();
        };
        const modeChanged = [
            settings.connect('changed::router-connection', syncMode),
            settings.connect('changed::router-auth', syncMode),
        ];
        page.connect('destroy', () => modeChanged.forEach(id => settings.disconnect(id)));
        syncMode();
        page.add(group);
    }

    // The external MCP server: keys for AI agents outside Notchfolk, and its service.
    _addMcp(page) {
        const group = new Adw.PreferencesGroup({
            title: 'External AI agents',
            description: 'Notchfolk\'s optional MCP server lets AI agents outside Notchfolk (Claude Code, Codex, ' +
                'Antigravity) use Notchfolk\'s data and actions. Each agent gets its own key and scopes. ' +
                'See docs/mcp.md for the endpoint, scopes and write allowlists.',
        });
        page.add(group);

        const clientsPath = () => GLib.build_filenamev([GLib.get_user_config_dir(), 'notchfolk', 'mcp-clients.json']);
        const readClients = () => {
            try {
                const [, bytes] = GLib.file_get_contents(clientsPath());
                return JSON.parse(new TextDecoder().decode(bytes));
            } catch {
                return {};
            }
        };
        const writeClients = (clients) => {
            const path = clientsPath();
            GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o700);
            GLib.file_set_contents(path, JSON.stringify(clients, null, 2));
            Gio.File.new_for_path(path).set_attribute_uint32('unix::mode', 0o600,
                Gio.FileQueryInfoFlags.NONE, null);
        };
        const readScopes = [
            ['tasks:read', 'Tasks'], ['calendar:read', 'Calendar'], ['reminders:read', 'Reminders'],
            ['calories:read', 'Calories'], ['water:read', 'Water'], ['prayer:read', 'Prayer'],
            ['media:read', 'Music and media'], ['focus:read', 'Focus timer'], ['apps:read', 'App usage'],
            ['system:read', 'System status'], ['shelf:read', 'Shelf'], ['clipboard:read', 'Clipboard'],
            ['notifications:read', 'Notifications'],
            ['router:read', 'Router usage'], ['usage:read', 'AI usage'],
        ];
        const writeScopes = [
            ['tasks:write', 'Tasks'], ['calendar:write', 'Calendar'], ['reminders:write', 'Reminders'],
            ['calories:write', 'Calories'], ['water:write', 'Water'], ['prayer:write', 'Prayer'],
            ['media:write', 'Music and media'], ['focus:write', 'Focus timer'], ['shelf:write', 'Shelf'],
            ['clipboard:write', 'Clipboard'], ['desktop:write', 'Open links'],
            ['forge:write', 'Forge Anything (forge_call)'],
        ];
        const scopeLabel = scope => {
            if (scope === '*:read')
                return 'All data · read only';
            const title = [...readScopes, ...writeScopes].find(([value]) => value === scope)?.[1]
                ?? scope.split(':')[0];
            return `${title} · ${scope.endsWith(':read') ? 'read' : 'write'}`;
        };
        const randomToken = () => {
            // /dev/urandom is endless: read only the 32 bytes a key needs.
            const stream = Gio.File.new_for_path('/dev/urandom').read(null);
            const bytes = new Uint8Array(32);
            let offset = 0;
            try {
                while (offset < bytes.length) {
                    const chunk = stream.read_bytes(bytes.length - offset, null).get_data();
                    if (chunk.length === 0)
                        throw new Error('Could not read secure random bytes.');
                    bytes.set(chunk, offset);
                    offset += chunk.length;
                }
            } finally {
                stream.close(null);
            }
            return GLib.base64_encode(bytes)
                .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        };

        const status = new Adw.ActionRow({title: 'Service', subtitle: 'Not checked yet'});
        const statusSync = () => {
            try {
                const subprocess = Gio.Subprocess.new(['systemctl', '--user', 'is-active', 'notchfolk-mcp.service'],
                    Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE);
                subprocess.communicate_utf8_async(null, null, (sub, result) => {
                    const active = sub.get_successful() &&
                        sub.communicate_utf8_finish(result)[1].trim() === 'active';
                    status.subtitle = active
                        ? 'Running on http://127.0.0.1:8765/mcp'
                        : 'Not running. Turn it on with: systemctl --user enable --now notchfolk-mcp.service';
                });
            } catch {
                status.subtitle = 'Status unknown: systemctl is not available.';
            }
        };
        statusSync();
        const restart = new Gtk.Button({label: 'Restart', valign: Gtk.Align.CENTER});
        restart.connect('clicked', () => {
            try {
                Gio.Subprocess.new(['systemctl', '--user', 'restart', 'notchfolk-mcp.service'],
                    Gio.SubprocessFlags.NONE);
            } catch { }
            GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => { statusSync(); return false; });
        });
        status.add_suffix(restart);
        group.add(status);

        const clientList = new Adw.PreferencesGroup({title: 'Client keys',
            description: 'A key is shown once when made; keep it in the agent\'s own MCP settings. ' +
                'Restart the service after adding or revoking one.'});
        let clientRows = [];
        const syncClients = () => {
            clientRows.forEach(row => clientList.remove(row));
            clientRows = [];
            const entries = Object.entries(readClients());
            if (!entries.length) {
                const row = new Adw.ActionRow({title: 'No clients yet', subtitle: 'No agent has a key.'});
                clientList.add(row);
                clientRows.push(row);
            }
            for (const [name, entry] of entries) {
                const row = new Adw.ActionRow({title: name,
                    subtitle: (entry.scopes ?? []).map(scopeLabel).join(', ') || 'No access'});
                const revoke = new Gtk.Button({label: 'Revoke', valign: Gtk.Align.CENTER});
                revoke.connect('clicked', () => {
                    const clients = readClients();
                    delete clients[name];
                    writeClients(clients);
                    syncClients();
                });
                row.add_suffix(revoke);
                clientList.add(row);
                clientRows.push(row);
            }
        };
        syncClients();

        const newClients = new Adw.PreferencesGroup();
        const name = new Adw.EntryRow({title: 'New client name'});
        const access = new Adw.PreferencesGroup({title: 'Access scopes',
            description: 'Choose what this key can read or request to change.'});
        const readAccess = new Adw.ExpanderRow({title: 'Read access', subtitle: 'All Notchfolk data, read only', expanded: true});
        const allRead = new Adw.SwitchRow({title: 'All read-only data'});
        allRead.active = true;
        readAccess.add_row(allRead);
        const readRows = readScopes.map(([scope, title]) => {
            const row = new Adw.SwitchRow({title});
            readAccess.add_row(row);
            return [scope, row];
        });
        const writeAccess = new Adw.ExpanderRow({title: 'Write actions', subtitle: 'Off'});
        const writeRows = writeScopes.map(([scope, title]) => {
            const row = new Adw.SwitchRow({title});
            writeAccess.add_row(row);
            return [scope, row];
        });
        const syncScopeSummary = () => {
            const selectedReads = allRead.active
                ? readScopes.length : readRows.filter(([, row]) => row.active).length;
            const selectedWrites = writeRows.filter(([, row]) => row.active).length;
            readAccess.subtitle = allRead.active ? 'All Notchfolk data, read only'
                : selectedReads ? `${selectedReads} data ${selectedReads === 1 ? 'area' : 'areas'}` : 'None selected';
            writeAccess.subtitle = selectedWrites
                ? `${selectedWrites} action ${selectedWrites === 1 ? 'area' : 'areas'}`
                : 'Off';
        };
        allRead.connect('notify::active', () => {
            if (allRead.active)
                readRows.forEach(([, row]) => (row.active = false));
            syncScopeSummary();
        });
        readRows.forEach(([, row]) => row.connect('notify::active', () => {
            if (row.active && allRead.active)
                allRead.active = false;
            syncScopeSummary();
        }));
        writeRows.forEach(([, row]) => row.connect('notify::active', syncScopeSummary));
        access.add(readAccess);
        access.add(writeAccess);
        syncScopeSummary();
        const shownGroup = new Adw.PreferencesGroup();
        let shownRows = [];
        const generate = new Gtk.Button({label: 'Generate key', valign: Gtk.Align.CENTER});
        generate.connect('clicked', () => {
            const client = name.text.trim();
            const scopeList = [
                ...(allRead.active ? ['*:read'] : readRows.filter(([, row]) => row.active).map(([scope]) => scope)),
                ...writeRows.filter(([, row]) => row.active).map(([scope]) => scope),
            ];
            name.remove_css_class('error');
            if (!client || readClients()[client] || !scopeList.length) {
                name.add_css_class('error');
                if (!scopeList.length)
                    access.description = 'Choose at least one read or write scope.';
                return;
            }
            access.description = 'Choose what this key can read or request to change.';
            const token = randomToken();
            const clients = readClients();
            clients[client] = {token, scopes: scopeList};
            writeClients(clients);
            syncClients();
            shownRows.forEach(row => shownGroup.remove(row));
            shownRows = [];
            const shown = new Adw.ActionRow({title: token,
                subtitle: `Key for \u201c${client}\u201d; copy it now, it is not shown again.`});
            const copy = new Gtk.Button({label: 'Copy', valign: Gtk.Align.CENTER});
            copy.set_tooltip_text('Copy this key to the clipboard');
            copy.connect('clicked', () => {
                try {
                    const clipboard = Gdk.Display.get_default()?.get_clipboard();
                    if (!clipboard)
                        throw new Error('The system clipboard is unavailable.');
                    const value = new GObject.Value();
                    value.init(GObject.TYPE_STRING);
                    value.set_string(token);
                    const provider = Gdk.ContentProvider.new_for_value(value);
                    if (!clipboard.set_content(provider))
                        throw new Error('The desktop did not accept the clipboard content.');
                    copy.label = 'Copied';
                    copy.set_tooltip_text('Key copied to the clipboard');
                    GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 2, () => {
                        if (!copy.get_parent())
                            return GLib.SOURCE_REMOVE;
                        copy.label = 'Copy';
                        copy.set_tooltip_text('Copy this key to the clipboard');
                        return GLib.SOURCE_REMOVE;
                    });
                } catch (error) {
                    copy.label = 'Copy failed';
                    copy.set_tooltip_text(error.message);
                    console.warn(`Notchfolk: could not copy MCP key: ${error.message}`);
                }
            });
            shown.add_suffix(copy);
            shownGroup.add(shown);
            shownRows.push(shown);
        });
        name.add_suffix(generate);
        newClients.add(name);
        page.add(clientList);
        page.add(newClients);
        page.add(access);
        page.add(shownGroup);

        const tunnel = new Adw.PreferencesGroup({title: 'Remote access',
            description: 'Expose Notchfolk through an outbound Cloudflare Tunnel. Use a hostname in your Cloudflare zone; ' +
                'mcp.example.com is recommended, though example.com also works if its DNS name is free. Enter only the ' +
                'hostname, without https:// or /mcp. Create a client key first; Set up creates the DNS record and starts ' +
                'the tunnel. ChatGPT uses OAuth and asks for this key on Notchfolk’s sign-in page; other clients can use it as a Bearer key. ' +
                'For a temporary URL, run \u201cnotchfolk-mcp-tunnel run\u201d in a terminal.'});
        const domain = new Adw.EntryRow({title: 'Public hostname (e.g. mcp.example.com)'});
        domain.set_tooltip_text('A hostname in a Cloudflare zone you own. A dedicated subdomain is recommended.');
        const setupStatus = new Adw.ActionRow({title: 'Domain setup',
            subtitle: 'Not set up. Set up opens Cloudflare login if needed, creates or reuses the tunnel, adds DNS and starts it.'});
        const setup = new Gtk.Button({label: 'Set up', valign: Gtk.Align.CENTER});
        setup.connect('clicked', () => {
            const hostname = domain.text.trim();
            const validHostname = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i
                .test(hostname);
            if (!validHostname) {
                domain.add_css_class('error');
                setupStatus.subtitle = 'Enter a hostname such as mcp.example.com, without https:// or /mcp.';
                return;
            }
            domain.remove_css_class('error');
            setup.sensitive = false;
            setupStatus.subtitle = `Setting up ${hostname}… (the browser opens once for the Cloudflare login)`;
            const subprocess = Gio.Subprocess.new(['notchfolk-mcp-tunnel', 'setup', hostname],
                Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE);
            subprocess.communicate_utf8_async(null, null, (sub, result) => {
                const [, out, err] = sub.communicate_utf8_finish(result);
                setup.sensitive = true;
                const text = `${out ?? ''}${err ?? ''}`.trim();
                setupStatus.subtitle = sub.get_successful()
                    ? `Running: ChatGPT uses OAuth at https://${hostname}/mcp; enter an Notchfolk key on the sign-in page.`
                    : `Setup failed: ${text.split('\n').at(-1) ?? 'see journalctl --user -u notchfolk-mcp-tunnel'}`;
            });
        });
        domain.add_suffix(setup);
        const stopTunnel = new Gtk.Button({label: 'Stop tunnel', valign: Gtk.Align.CENTER});
        stopTunnel.connect('clicked', () => {
            try {
                Gio.Subprocess.new(['systemctl', '--user', 'disable', '--now', 'notchfolk-mcp-tunnel.service'],
                    Gio.SubprocessFlags.NONE);
                setupStatus.subtitle = 'Tunnel stopped; the domain no longer reaches this machine.';
            } catch { }
        });
        setupStatus.add_suffix(stopTunnel);
        tunnel.add(domain);
        tunnel.add(setupStatus);
        page.add(tunnel);

    }

    // The assistant: which AI and model, speech, the conversation, and its look.
    _voicePage(settings, window) {
        const page = new Adw.PreferencesPage({title: 'Assistant', name: 'assistant', icon_name: 'audio-input-microphone-symbolic'});
        const installed = AI_PROVIDERS.filter(provider => provider.available?.() ?? Boolean(findProgram(provider.command)));
        const group = new Adw.PreferencesGroup({
            title: 'Voice Assistant',
            description: 'Press the shortcut (or the ✦ in the open island) and speak. Speech is recognised by an ' +
                'OpenAI-compatible router over the network, or on this computer with local Whisper (set up once with ' +
                'notchfolk-setup-voice in a terminal); the request goes to the AI you pick, with your own sign-in and plan, ' +
                'Hermes local API, OMP’s configured provider, or a compatible endpoint. Turn AI Assistant on under Pages.',
        });
        const shortcut = shortcutRow(settings, 'voice-shortcut', 'Shortcut', 'Opens the assistant and listens');
        settings.bind('voice-assistant', shortcut, 'sensitive', Gio.SettingsBindFlags.GET);
        group.add(shortcut);

        // Automatic is the first signed in, else the first installed: as notchfolkd picks (brain.rs `pick`).
        const automatic = installed.find(p => signedIn(p.id)) ?? installed[0];
        // Only the AIs installed here are offered — except OpenAI-compatible, which is always
        // offered because its endpoint is set up in Settings; with none, the assistant says how to get one.
        const provider = choiceRow(settings, 'voice-provider', 'AI', installed.length
            ? 'Answers with your own sign-in; Notchfolk runs its actions'
            : 'Install an assistant CLI, enable Hermes API, or configure an OpenAI-compatible endpoint', [
            ['auto', automatic ? `Automatic (${automatic.name})` : 'None installed'],
            ...installed.map(({id, name}) => [id, name]),
        ]);
        // Long provider names wrap, and long model lists can be searched.
        const hermesProvider = new Adw.ComboRow({title: 'Hermes provider', visible: false,
            subtitle: 'Routes advertised by the Hermes gateway', factory: valueItem(), list_factory: wrappingItems(),
            expression: new Gtk.PropertyExpression(Gtk.StringObject, null, 'string')});
        let hermesProviderChoices = [];
        const model = new Adw.ComboRow({title: 'Model', factory: valueItem(), list_factory: wrappingItems(),
            expression: new Gtk.PropertyExpression(Gtk.StringObject, null, 'string')});
        const thinking = new Adw.ComboRow({title: 'Thinking level', visible: false,
            subtitle: 'Applies to new conversations'});
        let thinkingOptions = [];
        let thinkingKey = null;
        const modelId = new Adw.EntryRow({title: 'OpenAI-compatible model id'});
        modelId.visible = false;
        modelId.text = settings.get_string('voice-openai-model');
        let modelChoices = [];
        let modelKey = null;
        /** Which fillModel call is the current one: a late answer from an older one is ignored. */
        let fillToken = 0;
        modelId.connect('changed', () => {
            if (syncing)
                return;
            const value = modelId.text.trim();
            if (modelKey && value !== settings.get_string(modelKey))
                settings.set_string(modelKey, value);
            syncModel();
        });
        // Swapping the list moves the selection; that must not write a model of its own.
        let syncing = false;
        const syncModel = async () => {
            syncing = true;
            try {
                await fillModel();
            } finally {
                syncing = false;
            }
        };
        // Each AI's plan and the models it allows, as notchfolkd last found them (`Assistant1.Models`).
        const catalog = new ModelCatalog(settings);
        const fillModel = async () => {
            const wanted = settings.get_string('voice-provider');
            const current = installed.find(p => p.id === wanted) ?? automatic;
            model.visible = Boolean(current);
            hermesProvider.visible = false;
            hermesProviderChoices = [];
            thinking.visible = false;
            thinkingOptions = [];
            if (!current) {
                thinkingKey = null;
                return;
            }
            modelKey = current.modelKey;
            thinkingKey = current.thinkingKey;
            const entry = catalog.of(current.id);
            const hermesProviderValue = current.id === 'hermes'
                ? settings.get_string('voice-hermes-provider') : '';
            if (current.id === 'hermes' && entry) {
                hermesProviderChoices = hermesProviders(entry);
                if (hermesProviderValue && !hermesProviderChoices.some(([id]) => id === hermesProviderValue))
                    hermesProviderChoices.push([hermesProviderValue, `${hermesProviderValue} · not available now`]);
                hermesProvider.visible = hermesProviderChoices.length > 0;
            }
            const customModel = ['openai-compatible', 'oh-my-pi'].includes(current.id);
            modelId.visible = customModel;
            // The chat client reads the shared URL from ai.env - and a prefilled row that
            // was never touched never wrote it (the user whose router URL was already
            // there, set up before the row existed). Whenever the compatible provider is
            // the one, the file carries the URL: picked, prefilled or changed.
            if (current.id === 'openai-compatible') {
                const routerUrl = settings.get_string('voice-router-url');
                if (aiEnvValue('NOTCHFOLK_OPENAI_BASE_URL') !== routerUrl)
                    saveAiEnvValue('NOTCHFOLK_OPENAI_BASE_URL', routerUrl);
            }
            modelId.title = current.id === 'oh-my-pi' ? 'Optional provider/model id' : 'OpenAI-compatible model id';
            if (customModel && modelId.text !== settings.get_string(modelKey))
                modelId.text = settings.get_string(modelKey);
            let value = settings.get_string(modelKey);
            // Only what the plan allows; until notchfolkd has asked, just the AI's own default.
            const def = entry?.default_name ? `Default (${entry.default_name})` : `${current.name}’s default`;
            const fromCatalog = current.id === 'hermes'
                ? [...(hermesProviderValue ? [] : [['', def]]), ...hermesModels(entry, hermesProviderValue)]
                : [['', def], ...catalogModels(current.id, entry?.models, value).map(({id, name}) => [id, name])];
            modelChoices = fromCatalog;
            // A provider that lists its models over D-Bus answers later: the row fills in then,
            // with those models, not just the default. The answer is dropped if the row was rebuilt
            // meanwhile (another AI, another model id): its list belongs to a row that is gone.
            if (!entry && current.models) {
                const mine = ++fillToken;
                // Said while the router thinks: the row is the default until the list arrives.
                if (!modelLists.has(current.id)) {
                    model.subtitle = `Fetching the models from ${current.name}…`;
                    // Laid out before the wait: the row says it is working while the router thinks.
                    await new Promise(resolve => {
                        GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                            resolve();
                            return GLib.SOURCE_REMOVE;
                        });
                    });
                }
                const list = await current.models();
                if (mine !== fillToken)
                    return;
                if (settings.get_string('voice-provider') !== wanted)
                    return;
                if (list.length) {
                    modelChoices = [['', def], ...list];
                    if (!modelChoices.some(([id]) => id === value))
                        modelChoices.push([value, value]);
                }
            }
            // A saved agy variant follows its canonical catalog model, or the default when variants are grouped.
            // This changes only the shown selection; a pick is written solely by the user.
            if (current.id === 'agy' && !modelChoices.some(([id]) => id === value)) {
                const medium = value.replace(/-(none|minimal|low|medium|high|xhigh|max)$/, '-medium');
                if (modelChoices.some(([id]) => id === medium))
                    value = medium;
                else if (entry?.default)
                    value = entry.default;
            }
            // A pick the plan no longer allows stays (it comes back once allowed), marked as not used now.
            if (current.id === 'hermes' && hermesProviderValue && !value &&
                !modelChoices.some(([id]) => id === value)) {
                modelChoices.push(['', 'Select a model']);
            } else if (!modelChoices.some(([id]) => id === value)) {
                const known = current.id !== 'oh-my-pi' && entry?.models?.length > 0;
                const routeKnown = current.id === 'hermes'
                    ? Boolean(hermesThinkingModel(entry, hermesProviderValue, value)) : known;
                // opencode's ids are "provider/model", as opencode spells them.
                const shown = current.noPlan ? value : value[0].toUpperCase() + value.slice(1);
                // opencode has no plan: a model its providers no longer list is just not there now.
                const missing = current.noPlan ? 'not available now' : 'not on your plan';
                modelChoices.push([value, routeKnown ? `${shown} · ${missing}` : shown]);
            }
            // "Claude Max", "ChatGPT Plus"; a plan that names its AI already as it is ("SuperGrok").
            const named = current.planName && entry?.plan?.toLowerCase().includes(current.planName.toLowerCase());
            const plan = named ? entry.plan : [current.planName, entry?.plan].filter(Boolean).join(' ');
            const about = entry?.plan ? `${plan} · ${current.about}` : current.about[0].toUpperCase() + current.about.slice(1);
            const checking = current.noPlan ? 'Finding your providers’ models…' : 'Checking which models your plan includes…';
            model.subtitle = current.models && !entry ? current.about
                : entry || catalog.loaded ? about : checking;
            // The rows are rebuilt only when neither is on screen: swapping a combo's model while its
            // popup is open leaves GTK holding a row it has already freed.
            if (model.popup_shown || thinking.popup_shown || hermesProvider.popup_shown)
                return;
            if (hermesProviderChoices.length) {
                hermesProvider.model = Gtk.StringList.new(hermesProviderChoices.map(([, label]) => label));
                hermesProvider.selected = Math.max(0,
                    hermesProviderChoices.findIndex(([id]) => id === hermesProviderValue));
            }
            model.enable_search = modelChoices.length > 12;
            model.model = Gtk.StringList.new(modelChoices.map(([, label]) => label));
            model.selected = Math.max(0, modelChoices.findIndex(([id]) => id === value));
            const capabilities = thinkingModel(current.id, entry, value, hermesProviderValue);
            const choices = thinkingChoices(capabilities, settings.get_string(thinkingKey));
            thinkingOptions = choices.choices;
            thinking.visible = thinkingOptions.length > 0;
            thinking.subtitle = choices.fallback
                ? 'Provider default is being used; your saved level is unavailable for this model. Applies to new conversations'
                : 'Applies to new conversations';
            if (thinkingOptions.length) {
                thinking.model = Gtk.StringList.new(thinkingOptions.map(([, label]) => label));
                thinking.selected = Math.max(0, thinkingOptions.findIndex(([id]) => id === choices.selected));
            }
        };
        hermesProvider.connect('notify::selected', () => {
            if (syncing)
                return;
            const value = hermesProviderChoices[hermesProvider.selected]?.[0];
            if (value === undefined || value === settings.get_string('voice-hermes-provider'))
                return;
            const entry = catalog.of('hermes');
            if (value) {
                const models = hermesModels(entry, value);
                if (!models.some(([id]) => id === settings.get_string('voice-hermes-model')))
                    settings.set_string('voice-hermes-model', models[0]?.[0] ?? '');
            } else if (settings.get_string('voice-hermes-model')) {
                settings.set_string('voice-hermes-model', '');
            }
            settings.set_string('voice-hermes-provider', value);
        });
        model.connect('notify::selected', () => {
            if (syncing)
                return;
            const value = modelChoices[model.selected]?.[0];
            if (modelKey && value !== undefined && value !== settings.get_string(modelKey)) {
                settings.set_string(modelKey, value);
                if (['openai-compatible', 'oh-my-pi'].includes(settings.get_string('voice-provider')))
                    modelId.text = value;
            }
        });
        thinking.connect('notify::selected', () => {
            if (syncing)
                return;
            const value = thinkingOptions[thinking.selected]?.[0];
            if (thinkingKey && value !== undefined && value !== settings.get_string(thinkingKey))
                settings.set_string(thinkingKey, value);
        });
        // The AI, or its model set elsewhere (the assistant itself, Reset all settings): the row follows.
        const followModel = key => {
            if (key === modelKey)
                syncModel();
        };
        const followThinking = key => {
            if (key === thinkingKey && thinkingOptions[thinking.selected]?.[0] !== settings.get_string(key))
                syncModel();
        };
        const logSync = error => console.warn(`Notchfolk: could not refresh the model list: ${error.message}`);
        const changed = [settings.connect('changed::voice-provider', () => syncModel().catch(logSync)),
            settings.connect('changed::voice-hermes-provider', () => syncModel().catch(logSync)),
            ...AI_PROVIDERS.map(p => settings.connect(`changed::${p.modelKey}`, (_settings, key) => followModel(key))),
            ...AI_PROVIDERS.map(p => settings.connect(`changed::${p.thinkingKey}`, (_settings, key) => followThinking(key)))];
        catalog.connect(syncModel);
        // Closed, not just destroyed: the settings' handler would keep the row (and this) alive.
        window.connect('close-request', () => {
            changed.forEach(id => settings.disconnect(id));
            catalog.destroy();
            return false;
        });
        syncModel();

        const customInstructions = new Adw.ExpanderRow({
            title: 'Custom instructions',
            subtitle: 'Added for coding agents and compatible APIs; Hermes and Antigravity manage their own personality',
        });
        const instructionsView = new Gtk.TextView({
            wrap_mode: Gtk.WrapMode.WORD_CHAR,
            left_margin: 10,
            right_margin: 10,
            top_margin: 8,
            bottom_margin: 8,
        });
        const instructionsBuffer = instructionsView.buffer;
        instructionsBuffer.set_text(settings.get_string('voice-custom-instructions'), -1);
        const instructionsScroll = new Gtk.ScrolledWindow({
            min_content_height: 110,
            max_content_height: 180,
            hscrollbar_policy: Gtk.PolicyType.NEVER,
        });
        instructionsScroll.set_child(instructionsView);
        const instructionsRow = new Adw.PreferencesRow();
        instructionsRow.set_child(instructionsScroll);
        customInstructions.add_row(instructionsRow);
        let saveInstructions = 0;
        instructionsBuffer.connect('changed', () => {
            if (saveInstructions)
                GLib.source_remove(saveInstructions);
            saveInstructions = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 350, () => {
                saveInstructions = 0;
                const raw = instructionsBuffer.get_text(instructionsBuffer.get_start_iter(),
                    instructionsBuffer.get_end_iter(), true);
                const text = raw.slice(0, 8000);
                if (raw.length > 8000)
                    instructionsBuffer.set_text(text, -1);
                settings.set_string('voice-custom-instructions', text);
                return GLib.SOURCE_REMOVE;
            });
        });
        customInstructions.connect('destroy', () => {
            if (saveInstructions)
                GLib.source_remove(saveInstructions);
        });

        // Hermes usually lives on this computer; these two let it live elsewhere instead
        // (a VPS on a tailnet): they override the endpoint and key with what ~/.config/notchfolk/ai.env
        // holds, the same private file the OpenAI-compatible API uses.
        const hermesUrl = new Adw.EntryRow({title: 'Hermes endpoint (empty = http://127.0.0.1:8642/v1)',
            text: aiEnvValue('NOTCHFOLK_HERMES_URL')});
        // A password row keeps the key off the screen; its eye toggle shows it while held. The peek
        // icon is PasswordEntryRow's own (libadwaita 1.2); on older ones a plain eye button does it.
        const hermesKey = new Adw.PasswordEntryRow({title: 'Hermes API key (only for a Hermes elsewhere)',
            text: aiEnvValue('HERMES_API_KEY')});
        if (typeof hermesKey.show_peek_icon === 'boolean') {
            hermesKey.show_peek_icon = true;
        } else {
            const eye = new Gtk.ToggleButton({icon_name: 'eye-open-negative-1-symbolic', valign: Gtk.Align.CENTER,
                tooltip_text: 'Show the key'});
            eye.connect('toggled', () => {
                hermesKey.visibility = eye.active;
                eye.icon_name = eye.active ? 'eye-close-negative-1-symbolic' : 'eye-open-negative-1-symbolic';
            });
            hermesKey.add_suffix(eye);
        }
        for (const [row, name] of [[hermesUrl, 'NOTCHFOLK_HERMES_URL'], [hermesKey, 'HERMES_API_KEY']]) {
            row.visible = false;
            // Debounced: a keystroke must not mean a file write.
            let save = 0;
            row.connect('changed', () => {
                if (save)
                    GLib.source_remove(save);
                save = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 600, () => {
                    save = 0;
                    saveAiEnvValue(name, row.text.trim());
                    return GLib.SOURCE_REMOVE;
                });
            });
            row.connect('destroy', () => {
                if (save)
                    GLib.source_remove(save);
            });
        }
        const syncHermes = () => {
            const hermes = settings.get_string('voice-provider') === 'hermes';
            hermesUrl.visible = hermes;
            hermesKey.visible = hermes;
        };
        changed.push(settings.connect('changed::voice-provider', syncHermes));
        syncHermes();

        // One endpoint for both: the assistant's chat models and speech go to the same
        // OpenAI-compatible base URL. Speech reads it from this setting; chat reads it
        // from ai.env, which this row writes itself (chmod 600, every other line kept).
        const routerUrl = new Adw.EntryRow({title: 'Base URL', text: settings.get_string('voice-router-url')});
        let saveUrl = 0;
        routerUrl.connect('changed', () => {
            if (routerUrl.text.trim() !== settings.get_string('voice-router-url'))
                settings.set_string('voice-router-url', routerUrl.text.trim());
            // The chat side reads ai.env: this row keeps that line of the file in step.
            if (saveUrl)
                GLib.source_remove(saveUrl);
            saveUrl = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 600, () => {
                saveUrl = 0;
                saveAiEnvValue('NOTCHFOLK_OPENAI_BASE_URL', routerUrl.text.trim());
                return GLib.SOURCE_REMOVE;
            });
        });
        routerUrl.connect('destroy', () => {
            if (saveUrl)
                GLib.source_remove(saveUrl);
        });
        const urlChanged = settings.connect('changed::voice-router-url', () => {
            if (routerUrl.text.trim() !== settings.get_string('voice-router-url'))
                routerUrl.text = settings.get_string('voice-router-url');
            // Another router lists other models: the cached list is stale.
            modelLists.delete('openai-compatible');
            if (settings.get_string('voice-provider') === 'openai-compatible')
                syncModel();
        });
        routerUrl.connect('destroy', () => settings.disconnect(urlChanged));

        const apiKey = new Adw.PasswordEntryRow({title: 'Speech API key'});
        if (typeof apiKey.show_peek_icon === 'boolean')
            apiKey.show_peek_icon = true;
        const keyStatus = new Gtk.Label({label: 'Not set', valign: Gtk.Align.CENTER});
        apiKey.add_suffix(keyStatus);
        const readKey = () => {
            try {
                const saved = Gio.DBus.session.call_sync(DAEMON, DAEMON_PATH, ASSISTANT_INTERFACE,
                    'SpeechKeySet', null, new GLib.VariantType('(b)'), Gio.DBusCallFlags.NONE, -1, null).deepUnpack()[0];
                keyStatus.label = saved ? 'Saved' : 'Not set';
            } catch {
                keyStatus.label = 'Unknown';
            }
        };
        readKey();
        let saveKey = 0;
        apiKey.connect('changed', () => {
            if (saveKey)
                GLib.source_remove(saveKey);
            saveKey = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 600, () => {
                saveKey = 0;
                const key = apiKey.text.trim();
                Gio.DBus.session.call(DAEMON, DAEMON_PATH, ASSISTANT_INTERFACE, 'SetSpeechKey',
                    new GLib.Variant('(s)', [key]), null, Gio.DBusCallFlags.NONE, -1, null,
                    () => readKey());
                return GLib.SOURCE_REMOVE;
            });
        });
        apiKey.connect('destroy', () => {
            if (saveKey)
                GLib.source_remove(saveKey);
        });

        // The chat's own key, separate from speech: the chat endpoint and the
        // speech endpoint can differ, so the chat key lives in ai.env next to
        // the base URL, never in GSettings - and the speech key never stands
        // in for it. Empty clears it. A password row keeps the key off the
        // screen; its eye toggle shows it while held.
        const chatKey = new Adw.PasswordEntryRow({title: 'Chat API key',
            text: aiEnvValue('NOTCHFOLK_OPENAI_API_KEY')});
        if (typeof chatKey.show_peek_icon === 'boolean') {
            chatKey.show_peek_icon = true;
        } else {
            const eye = new Gtk.ToggleButton({icon_name: 'eye-open-negative-1-symbolic', valign: Gtk.Align.CENTER,
                tooltip_text: 'Show the key'});
            eye.connect('toggled', () => {
                chatKey.visibility = eye.active;
                eye.icon_name = eye.active ? 'eye-close-negative-1-symbolic' : 'eye-open-negative-1-symbolic';
            });
            chatKey.add_suffix(eye);
        }
        let saveChatKey = 0;
        chatKey.connect('changed', () => {
            if (saveChatKey)
                GLib.source_remove(saveChatKey);
            saveChatKey = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 600, () => {
                saveChatKey = 0;
                saveAiEnvValue('NOTCHFOLK_OPENAI_API_KEY', chatKey.text.trim());
                return GLib.SOURCE_REMOVE;
            });
        });
        chatKey.connect('destroy', () => {
            if (saveChatKey)
                GLib.source_remove(saveChatKey);
        });
        // Only the OpenAI-compatible provider asks with this key, as the
        // Hermes rows only show for Hermes.
        const syncChatKey = () => {
            chatKey.visible = settings.get_string('voice-provider') === 'openai-compatible';
        };
        changed.push(settings.connect('changed::voice-provider', syncChatKey));
        syncChatKey();

        const options = [provider, hermesProvider, model, thinking, modelId, hermesUrl, hermesKey, customInstructions];
        options.push(routerUrl, chatKey, apiKey);
        options.push(choiceRow(settings, 'voice-speech-engine', 'Speech recognition',
            'The router over the network; local Whisper works offline and takes over when the router cannot be reached', [
            ['cloud', 'Cloud (OpenAI-compatible router)'],
            ['local', 'Local Whisper (offline)'],
        ]));
        // Speech elsewhere than the shared endpoint: the chat on an official provider,
        // speech on another - empty follows the shared Base URL.
        const speechUrl = new Adw.EntryRow({title: 'Speech base URL (empty = the shared)',
            text: settings.get_string('voice-speech-url')});
        speechUrl.connect('changed', () => {
            if (speechUrl.text.trim() !== settings.get_string('voice-speech-url'))
                settings.set_string('voice-speech-url', speechUrl.text.trim());
        });
        const speechUrlChanged = settings.connect('changed::voice-speech-url', () => {
            if (speechUrl.text.trim() !== settings.get_string('voice-speech-url'))
                speechUrl.text = settings.get_string('voice-speech-url');
        });
        speechUrl.connect('destroy', () => settings.disconnect(speechUrlChanged));
        const cloudModel = new Adw.EntryRow({title: 'Speech-to-text model', text: settings.get_string('voice-speech-cloud-model')});
        cloudModel.connect('changed', () => {
            if (cloudModel.text.trim() !== settings.get_string('voice-speech-cloud-model'))
                settings.set_string('voice-speech-cloud-model', cloudModel.text.trim());
        });
        const modelChanged = settings.connect('changed::voice-speech-cloud-model', () => {
            if (cloudModel.text.trim() !== settings.get_string('voice-speech-cloud-model'))
                cloudModel.text = settings.get_string('voice-speech-cloud-model');
        });
        cloudModel.connect('destroy', () => settings.disconnect(modelChanged));
        // Where speech endpoints live: the OpenAI-compatible paths by default, another router's own.
        const sttPath = new Adw.EntryRow({title: 'Speech-to-text path', text: settings.get_string('voice-stt-path')});
        sttPath.connect('changed', () => {
            if (sttPath.text.trim() !== settings.get_string('voice-stt-path'))
                settings.set_string('voice-stt-path', sttPath.text.trim().replace(/^\/+/, ''));
        });
        const sttChanged = settings.connect('changed::voice-stt-path', () => {
            if (sttPath.text.trim() !== settings.get_string('voice-stt-path'))
                sttPath.text = settings.get_string('voice-stt-path');
        });
        sttPath.connect('destroy', () => settings.disconnect(sttChanged));
        // The reply spoken as well as shown, through the same router.
        const speak = switchRow(settings, 'voice-speak-replies', 'Speak the replies',
            'The reply is spoken through the router’s /v1/audio/speech as well as shown');
        const ttsModel = new Adw.EntryRow({title: 'Text-to-speech model', text: settings.get_string('voice-tts-model')});
        ttsModel.connect('changed', () => {
            if (ttsModel.text.trim() !== settings.get_string('voice-tts-model'))
                settings.set_string('voice-tts-model', ttsModel.text.trim());
        });
        const ttsModelChanged = settings.connect('changed::voice-tts-model', () => {
            if (ttsModel.text.trim() !== settings.get_string('voice-tts-model'))
                ttsModel.text = settings.get_string('voice-tts-model');
        });
        ttsModel.connect('destroy', () => settings.disconnect(ttsModelChanged));
        const ttsPath = new Adw.EntryRow({title: 'Text-to-speech path', text: settings.get_string('voice-tts-path')});
        ttsPath.connect('changed', () => {
            if (ttsPath.text.trim() !== settings.get_string('voice-tts-path'))
                settings.set_string('voice-tts-path', ttsPath.text.trim().replace(/^\/+/, ''));
        });
        const ttsPathChanged = settings.connect('changed::voice-tts-path', () => {
            if (ttsPath.text.trim() !== settings.get_string('voice-tts-path'))
                ttsPath.text = settings.get_string('voice-tts-path');
        });
        ttsPath.connect('destroy', () => settings.disconnect(ttsPathChanged));
        const ttsVoice = new Adw.EntryRow({title: 'Voice', text: settings.get_string('voice-tts-voice')});
        ttsVoice.connect('changed', () => {
            if (ttsVoice.text.trim() !== settings.get_string('voice-tts-voice'))
                settings.set_string('voice-tts-voice', ttsVoice.text.trim());
        });
        const ttsVoiceChanged = settings.connect('changed::voice-tts-voice', () => {
            if (ttsVoice.text.trim() !== settings.get_string('voice-tts-voice'))
                ttsVoice.text = settings.get_string('voice-tts-voice');
        });
        ttsVoice.connect('destroy', () => settings.disconnect(ttsVoiceChanged));
        const whisperModel = choiceRow(settings, 'voice-speech-model', 'Local speech model', 'Bigger is more accurate, and slower; downloaded once', [
            ['tiny', 'Tiny (44 MB)'],
            ['base', 'Base (82 MB)'],
            ['small', 'Small (265 MB)'],
            ['medium', 'Medium (823 MB)'],
        ]);
        // Only the picked engine's settings show, as Hermes' endpoint rows do.
        const syncEngine = () => {
            const cloud = settings.get_string('voice-speech-engine') === 'cloud';
            speechUrl.visible = cloud;
            cloudModel.visible = cloud;
            sttPath.visible = cloud;
            speak.visible = cloud;
            ttsModel.visible = cloud;
            ttsPath.visible = cloud;
            ttsVoice.visible = cloud;
            whisperModel.visible = !cloud;
        };
        changed.push(settings.connect('changed::voice-speech-engine', syncEngine));
        syncEngine();
        options.push(speechUrl, cloudModel, sttPath, speak, ttsModel, ttsPath, ttsVoice, whisperModel);
        options.push(choiceRow(settings, 'voice-language', 'Language', 'The language you speak', [
            ['', 'Any (detected)'],
            ['id,en', 'Indonesian or English'],
            ['id', 'Indonesian'],
            ['en', 'English'],
        ]));
        options.push(choiceRow(settings, 'voice-keep-chat', 'Keep the conversation', 'Never more than a day; then it is deleted, with the AI\'s copy', [
            ['day', 'Until midnight'],
            ['idle-2h', '2 hours without a word'],
            ['idle-30m', '30 minutes without a word'],
        ]));
        const clearChat = new Adw.ActionRow({title: 'Clear the conversation now', subtitle: 'Deletes it here and the AI\'s copy of it',
            activatable: true});
        clearChat.add_suffix(new Gtk.Image({icon_name: 'user-trash-symbolic'}));
        clearChat.connect('activated', () => confirm(clearChat.get_root(), {
            heading: 'Clear the conversation?',
            body: 'The assistant starts afresh; what was said is deleted here and from the AI\'s own history on this computer.',
            action: 'Clear',
        }, () => Gio.DBus.session.call(DAEMON, DAEMON_PATH, ASSISTANT_INTERFACE, 'ClearChat', null, null,
            Gio.DBusCallFlags.NONE, -1, null, null)));
        options.push(clearChat);
        options.push(switchRow(settings, 'voice-use-selection', 'Use selected text',
            'Send the text you have selected, so the AI can work on it; never from terminals or password managers'));
        options.push(switchRow(settings, 'voice-read-notifications', 'Read notifications',
            'Let the AI read your recent notifications when you ask about them'));
        for (const row of options) {
            settings.bind('voice-assistant', row, 'sensitive', Gio.SettingsBindFlags.GET);
            group.add(row);
        }
        page.add(group);
        const look = lookGroup(settings);
        settings.bind('voice-assistant', look, 'sensitive', Gio.SettingsBindFlags.GET);
        page.add(look);

        const notes = new Adw.PreferencesGroup({
            title: 'About the AIs',
            description: 'Claude Code and Codex answer within your Claude or ChatGPT plan\'s limits; opencode with ' +
                'the providers you signed in to in opencode. Antigravity\'s terms bar third-party tools from its ' +
                'service; Notchfolk only runs the official agy app, but use it at your own risk. Each is kept to ' +
                'answering: commands and file changes go through Notchfolk, which asks you first.',
        });
        page.add(notes);
        return page;
    }

    // History on or off, clearing it, and the apps whose copies are never kept.
    _addClipboard(page, settings, window) {
        const history = new Adw.PreferencesGroup({
            title: 'Clipboard History',
            description: 'Everything stays on this computer.',
        });
        const keep = switchRow(settings, 'clipboard-history', 'Keep clipboard history',
            'Text, links, images and files you copy. Passwords from password managers are never kept.');
        history.add(keep);
        const hiding = switchRow(settings, 'clipboard-hide-while-sharing', 'Hide clipboard history while sharing',
            'While you share or record your screen, nothing copied shows in the island. Off, it stays visible; anyone watching can see it.');
        history.add(hiding);
        history.add(choiceRow(settings, 'clipboard-layout', 'Layout', 'How copied items are arranged', [
            ['horizontal', 'Horizontal'],
            ['vertical', 'Vertical'],
        ]));
        const columns = choiceRow(settings, 'clipboard-columns', 'Columns', 'Cards per row in vertical layout', [
            [1, '1'], [2, '2'], [3, '3'],
        ]);
        history.add(columns);
        history.add(spinRow(settings, 'clipboard-width', 'Width', 'Clipboard island width in pixels', 400, 1200, 20));
        history.add(spinRow(settings, 'clipboard-height', 'Height',
            'Saved pixels; a new vertical layout presents 360 until you choose a height', 150, 800, 20));
        history.add(switchRow(settings, 'clipboard-paste-keyboard', 'Auto-paste with keyboard',
            'Pressing Enter pastes into the active window; when off, it only copies'));
        history.add(switchRow(settings, 'clipboard-paste-mouse', 'Auto-paste on click',
            'Clicking an item pastes into the active window; when off, it only copies'));
        // Its shortcut is set with the others' (Island → Shortcuts), so a page never has two: said here.
        const describe = () => {
            const off = settings.get_strv('hidden-pages').includes('shelf');
            columns.visible = settings.get_string('clipboard-layout') === 'vertical';
            keep.sensitive = !off;
            hiding.sensitive = !off && settings.get_boolean('clipboard-history');
            const shortcut = superVPage(settings) === 'shelf' && !settings.get_strv('shortcut-shelf').length ? 'Super+V'
                : settings.get_strv('shortcut-shelf')[0] ? Gtk.accelerator_get_label(...parsedAccelerator(settings.get_strv('shortcut-shelf')[0]))
                    : null;
            history.description = off ? 'Off while the Shelf page is off (Pages).'
                : `${shortcut ? `${shortcut} opens it` : 'No shortcut opens it'} (Island → Shortcuts). Everything stays on this computer.`;
        };
        const described = ['hidden-pages', 'super-v', 'shortcut-shelf', 'clipboard-history', 'clipboard-layout']
            .map(key => settings.connect(`changed::${key}`, describe));
        window.connect('close-request', () => {
            described.forEach(id => settings.disconnect(id));
            return false;
        });
        describe();
        const clear = new Adw.ActionRow({title: 'Clear history', subtitle: 'Pinned items are kept'});
        const clearButton = new Gtk.Button({label: 'Clear…', valign: Gtk.Align.CENTER});
        clearButton.connect('clicked', () => confirmClear(window));
        clear.add_suffix(clearButton);
        history.add(clear);
        page.add(history);

        const ignored = new Adw.PreferencesGroup({
            title: 'Never Keep Copies From',
            description: 'Known password managers are on the list from the start.',
        });
        page.add(ignored);
        fillIgnoredApps(ignored, settings);

        const shelf = new Adw.PreferencesGroup({
            title: 'Shelf',
            description: 'The files tray kept on the island.',
        });
        shelf.add(spinRow(settings, 'shelf-capacity', 'Maximum files', 'How many files the Shelf can hold at once', 6, 64, 1));
        shelf.add(spinRow(settings, 'shelf-drag-distance', 'Open for a dragged file within',
            'How near the island a dragged file opens the Shelf, in pixels', 20, 300, 1));
        page.add(shelf);
    }

    _dailyLifeGroup(settings) {
        const group = new Adw.PreferencesGroup({
            title: 'Daily Life',
            description: 'Prayer times use Indonesia’s Kemenag method. Configure these tabs here and show or hide them on the Pages page.',
        });
        const city = new Adw.EntryRow({title: 'Prayer city'});
        const country = new Adw.EntryRow({title: 'Prayer country'});
        settings.bind('prayer-city', city, 'text', Gio.SettingsBindFlags.DEFAULT);
        settings.bind('prayer-country', country, 'text', Gio.SettingsBindFlags.DEFAULT);
        group.add(city);
        group.add(country);
        group.add(switchRow(settings, 'prayer-reminders', 'Prayer reminders', 'Show a reminder at each prayer time'));
        group.add(spinRow(settings, 'calorie-goal', 'Daily calorie goal', 'Used by the progress ring', 500, 10000, 50));
        group.add(spinRow(settings, 'water-goal-ml', 'Daily water goal (ml)', 'Shown in the tracker', 500, 5000, 250));
        group.add(spinRow(settings, 'water-serving-ml', 'Amount per drink (ml)', 'Logged by the Drink button', 100, 1000, 50));
        return group;
    }

    _islandPage(settings, window) {
        const page = new Adw.PreferencesPage({title: 'Island', name: 'island', icon_name: 'preferences-desktop-appearance-symbolic'});
        const look = new Adw.PreferencesGroup({title: 'Appearance'});
        const theme = choiceRow(settings, 'island-theme', 'Island', 'Black, or glass that shows what is behind it: smoked, clear, or rippled crystal', [
            ['black', 'Black'],
            ['glass', 'Glass'],
            ['clear', 'Clear Glass'],
            ['crystal', 'Crystal'],
        ]);
        look.add(theme);
        const glass = glassRow(settings, window);
        look.add(glass);
        controlledByBlur(settings, window, [theme, glass]);
        look.add(followRow(settings, window));
        const blurLookup = new Gio.Cancellable();
        look.add(blurMyShellRow(settings, blurLookup));
        look.add(choiceRow(settings, 'island-shape', 'Shape', 'Joined to the top of the screen, or floating free', [
            ['notch', 'Notch'],
            ['pill', 'Pill'],
        ]));
        const placement = switchRow(settings, 'island-in-top-bar', 'Island inside the top bar',
            'Like a notch: the closed island never covers windows');
        look.add(placement);
        const depth = spinRow(settings, 'notch-depth', 'Island height', 'How far the closed island hangs below the top bar, in pixels', 24, 40);
        look.add(depth);
        const gap = switchRow(settings, 'notch-gap', 'Space below the island',
            'A little room between the closed island and the windows below');
        look.add(gap);
        const split = switchRow(settings, 'split-pills', 'Split pills',
            'Split activities into their own pills');
        look.add(split);
        const byShape = () => {
            const notch = settings.get_string('island-shape') === 'notch';
            const standalone = settings.get_boolean('standalone-island');
            placement.sensitive = !standalone;
            const inBar = standalone || settings.get_boolean('island-in-top-bar');
            depth.visible = notch && !inBar;
            gap.visible = notch && inBar && !standalone;
            split.visible = !notch;
        };
        const shapeChanged = ['island-shape', 'island-in-top-bar', 'standalone-island'].map(key => settings.connect(`changed::${key}`, byShape));
        window.connect('close-request', () => {
            blurLookup.cancel();
            shapeChanged.forEach(id => settings.disconnect(id));
            return false;
        });
        byShape();
        look.add(choiceRow(settings, 'open-size', 'Size', 'The open island, every page', [
            ['standard', 'Standard'],
            ['large', 'Large'],
        ]));
        look.add(switchRow(settings, 'icon-only-tabs', 'Icon-only tabs',
            'Tabs show their icons only, for a clean, simple island'));
        look.add(switchRow(settings, 'preview-settings', 'Preview changes',
            'While a setting changes here, the island opens on what it changes for a few seconds, then closes'));
        look.add(switchRow(settings, 'capture-button', 'Capture button',
            'A screenshot button in the open island, beside the AI sparkle'));
        page.add(look);

        const clock = new Adw.PreferencesGroup({title: 'Clock'});
        clock.add(choiceRow(settings, 'clock-format', 'Time format', '12- or 24-hour, wherever Notchfolk shows the time', [
            ['system', 'As GNOME'],
            ['24h', '24-hour (20:40)'],
            ['12h', '12-hour (8:40 PM)'],
        ]));
        clock.add(choiceRow(settings, 'clock-seconds', 'Seconds', 'Whether the clock shows seconds', [
            ['system', 'As system'],
            ['show', 'Show'],
            ['hide', 'Hide'],
        ]));
        clock.add(meridiemRow(settings));
        clock.add(switchRow(settings, 'island-clock', 'Clock in the island',
            'Turn off for an empty island; the open island still shows the time'));
        clock.add(clockDateRow(settings));
        page.add(clock);

        const behaviour = new Adw.PreferencesGroup({title: 'Behaviour'});
        behaviour.add(switchRow(settings, 'privacy-indicators', 'Privacy indicators', 'Dots when the camera, microphone or screen sharing is in use'));
        behaviour.add(helloRow(settings));
        behaviour.add(choiceRow(settings, 'island-monitor', 'Display', 'With more than one display, where the island is', [
            ['primary', 'Main display'],
            ['active', 'Display in use'],
            ['all', 'All displays'],
        ]));
        behaviour.add(choiceRow(settings, 'open-on', 'Open', 'How the closed island opens', [
            ['hover', 'On hover'],
            ['click', 'On click'],
        ]));
        const delay = Adw.SpinRow.new_with_range(60, 1000, 20);
        delay.title = 'Rest before opening';
        delay.subtitle = 'In milliseconds';
        settings.bind('hover-delay', delay, 'value', Gio.SettingsBindFlags.DEFAULT);
        const byHover = () => (delay.sensitive = settings.get_string('open-on') === 'hover');
        const openOnChanged = settings.connect('changed::open-on', byHover);
        delay.connect('destroy', () => settings.disconnect(openOnChanged));
        byHover();
        behaviour.add(delay);
        behaviour.add(motionRow(settings));
        behaviour.add(switchRow(settings, 'hover-tabs', 'Switch tabs on hover',
            'Rest the pointer on a tab to turn to its page'));
        behaviour.add(choiceRow(settings, 'auto-hide', 'Auto-hide', 'Hide the closed island; alerts still show, and pointing at its place brings it back', [
            ['off', 'Off'],
            ['always', 'Always'],
            ['top-bar', 'With the top bar'],
            ['windows', 'Beside windows'],
        ]));
        const hideDelay = spinRow(settings, 'auto-hide-delay', 'Hide after', 'Seconds without the pointer on the island', 1, 60);
        const waits = () => (hideDelay.sensitive = ['always', 'windows'].includes(settings.get_string('auto-hide')));
        const waitsChanged = settings.connect('changed::auto-hide', waits);
        hideDelay.connect('destroy', () => settings.disconnect(waitsChanged));
        waits();
        behaviour.add(hideDelay);
        const rest = choiceRow(settings, 'auto-hide-rest', 'Rest as', 'Where the hidden island waits for the pointer', [
            ['hidden', 'Out of sight'],
            ['tab', 'A small tab'],
        ]);
        const rests = () => (rest.sensitive = settings.get_string('auto-hide') !== 'off');
        const restsChanged = settings.connect('changed::auto-hide', rests);
        rest.connect('destroy', () => settings.disconnect(restsChanged));
        rests();
        behaviour.add(rest);
        behaviour.add(switchRow(settings, 'reveal-in-fullscreen', 'Reveal in full screen',
            'Push the pointer up against the top of a full-screen app to show the island'));
        page.add(behaviour);
        page.add(compactGroup(settings));
        page.add(shortcutsGroup(settings));
        return page;
    }

    _barPage(settings, window) {
        const page = new Adw.PreferencesPage({title: 'Bar & Dock', name: 'bar-dock', icon_name: 'view-dual-symbolic'});
        const bar = new Adw.PreferencesGroup({title: 'Top Bar'});
        bar.add(switchRow(settings, 'lockscreen-appearance', 'Notchfolk Lockscreen',
            'Use the bundled lock screen'));
        bar.add(switchRow(settings, 'clean-lock-bar', 'Clean lock screen top bar',
            'Hide extra items from the top bar while the screen is locked'));
        bar.add(switchRow(settings, 'compact-top-bar', 'Compact top bar', 'Smaller text and spacing in the top bar; slimmer too with the island below it'));
        bar.add(switchRow(settings, 'standalone-island', 'Hide the top bar',
            'Let windows use the full display and open GNOME Quick Settings from the island'));
        bar.add(switchRow(settings, 'top-bar-items', 'Notchfolk items',
            'Show Logo Menu, Global Menu, the focused app, and Assistant sparkle'));
        page.add(bar);
        page.add(desktopSetupGroup(window, settings, this.dir));
        page.add(desktopPresetGroup(window, settings, this.dir));
        const items = new Adw.PreferencesGroup({title: 'Top Bar Items',
            description: 'Other extensions’ items stay available; items without room wait behind “+n”.'});
        const windowMenu = switchRow(settings, 'top-bar-window', 'Window menu',
            'Minimize, Maximize, Tile, Move to Workspace, and Close');
        const workspaceDots = switchRow(settings, 'top-bar-workspaces', 'Workspace dots', 'Click or scroll to switch workspaces');
        for (const row of [windowMenu, workspaceDots])
            settings.bind('desktop-control-center', row, 'visible', Gio.SettingsBindFlags.GET | Gio.SettingsBindFlags.INVERT_BOOLEAN);
        const rows = [
            switchRow(settings, 'top-bar-menu', 'Logo Menu', 'System shortcuts and session actions'),
            switchRow(settings, 'top-bar-global-menu', 'Global Menu', 'Desktop and application menus on GNOME 48 or newer'),
            switchRow(settings, 'top-bar-app', 'Focused app', 'App name and icon with its windows, Close Window, and Quit'),
            windowMenu,
            workspaceDots,
            switchRow(settings, 'top-bar-assistant', 'Assistant sparkle', 'Open Notchfolk’s assistant from the bar'),
        ];
        for (const row of rows) {
            settings.bind('top-bar-items', row, 'sensitive', Gio.SettingsBindFlags.GET);
            items.add(row);
        }
        page.add(items);
        const logo = new Adw.PreferencesGroup({title: 'Logo Menu'});
        const preset = choiceRow(settings, 'top-bar-logo-preset', 'Logo preset', 'Choose an icon for the menu button', logoChoices());
        settings.bind('top-bar-logo-custom', preset, 'sensitive',
            Gio.SettingsBindFlags.GET | Gio.SettingsBindFlags.INVERT_BOOLEAN);
        logo.add(preset);
        logo.add(switchRow(settings, 'top-bar-logo-custom', 'Use a custom logo', 'Show your own image on the menu button'));
        logo.add(spinRow(settings, 'top-bar-logo-size', 'Logo size', 'Size of the menu icon in pixels', 12, 48));
        const logoFile = new Adw.ActionRow({title: 'Logo image'});
        const preview = new Gtk.Image({pixel_size: 28});
        const choose = new Gtk.Button({label: 'Choose image…', valign: Gtk.Align.CENTER});
        const reset = new Gtk.Button({icon_name: 'edit-clear-symbolic', tooltip_text: 'Reset logo', valign: Gtk.Align.CENTER});
        const updateLogo = () => {
            const path = settings.get_string('top-bar-logo-path');
            logoFile.subtitle = path ? GLib.path_get_basename(path) : 'No custom image selected';
            preview.set_from_gicon(menuLogoIcon(settings, this.dir));
            reset.sensitive = Boolean(path) || settings.get_user_value('top-bar-logo-preset') !== null;
        };
        const logoSignals = [
            settings.connect('changed::top-bar-logo-preset', () => {
                if (settings.get_string('top-bar-logo-preset').startsWith('local:')) {
                    try {
                        keepLogoPresets();
                    } catch (error) {
                        console.warn(`Could not save Logo Menu presets: ${error.message}`);
                    }
                }
                updateLogo();
            }),
            settings.connect('changed::top-bar-logo-custom', updateLogo),
            settings.connect('changed::top-bar-logo-path', updateLogo),
        ];
        logoFile.connect('destroy', () => logoSignals.forEach(id => settings.disconnect(id)));
        choose.connect('clicked', () => {
            const dialog = new Gtk.FileChooserNative({title: 'Choose a logo image', transient_for: window,
                modal: true, action: Gtk.FileChooserAction.OPEN});
            const filter = new Gtk.FileFilter({name: 'Images'});
            filter.add_pixbuf_formats();
            dialog.add_filter(filter);
            dialog.connect('response', (_dialog, response) => {
                const path = response === Gtk.ResponseType.ACCEPT ? dialog.get_file()?.get_path() : null;
                if (path) {
                    settings.set_string('top-bar-logo-path', path);
                    settings.set_boolean('top-bar-logo-custom', true);
                }
                dialog.destroy();
            });
            dialog.show();
        });
        reset.connect('clicked', () => {
            settings.reset('top-bar-logo-custom');
            settings.reset('top-bar-logo-path');
            settings.reset('top-bar-logo-preset');
        });
        logoFile.add_prefix(preview);
        logoFile.add_suffix(choose);
        logoFile.add_suffix(reset);
        updateLogo();
        logo.add(logoFile);
        page.add(logo);
        const center = new Adw.PreferencesGroup({title: 'Control Center'});
        const dock = new Adw.PreferencesGroup({title: 'Dock'});
        const dockOn = switchRow(settings, 'dock', 'Show dock', 'Show the Notchfolk Dock');
        dock.add(dockOn);
        const shellSettings = new Gio.Settings({schema_id: 'org.gnome.shell'});
        const handoff = new Adw.ActionRow({title: 'Replace old desktop extensions',
            subtitle: 'Switch enabled dock, Control Center, and Logo Menu extensions over to Notchfolk'});
        const handoffButton = new Gtk.Button({label: 'Replace', valign: Gtk.Align.CENTER});
        const refreshHandoff = () => {
            const enabled = shellSettings.get_strv('enabled-extensions');
            const disabled = shellSettings.get_strv('disabled-extensions');
            handoff.visible = LEGACY_DESKTOP.some(uuid => enabled.includes(uuid) && !disabled.includes(uuid));
            handoffButton.sensitive = Object.values(DESKTOP_PROFILES)
                .every(profile => resolveDesktopProfile(profile, this.dir));
        };
        const legacySignals = ['enabled-extensions', 'disabled-extensions']
            .map(key => shellSettings.connect(`changed::${key}`, refreshHandoff));
        handoff.connect('destroy', () => legacySignals.forEach(id => shellSettings.disconnect(id)));
        handoffButton.connect('clicked', () => settings.set_boolean('desktop-imported-handoff', true));
        handoff.add_suffix(handoffButton);
        const centerProfile = switchRow(settings, 'desktop-control-center', 'Show Control Center',
            'System controls, panel indicators and Spotlight');
        for (const [profile, group] of [
            [DESKTOP_PROFILES.dock, dock],
            [DESKTOP_PROFILES.controlCenter, center],
        ]) {
            const isDock = profile === DESKTOP_PROFILES.dock;
            const row = new Adw.ActionRow({
                title: `${profile.label} settings`,
                subtitle: isDock ? 'Position, size, behaviour and appearance' : 'Panel indicators, clock format and shortcuts',
                activatable: true,
            });
            row.add_suffix(new Gtk.Image({icon_name: 'go-next-symbolic'}));
            const importButton = new Gtk.Button({label: 'Import…', valign: Gtk.Align.CENTER});
            const refresh = () => {
                const available = Boolean(resolveDesktopProfile(profile, this.dir));
                if (!isDock)
                    centerProfile.sensitive = available;
                row.activatable = available;
                importButton.visible = canImportProfile(profile);
                row.visible = available || importButton.visible;
            };
            importButton.connect('clicked', () => {
                try {
                    importDesktopProfile(profile);
                    refresh();
                    refreshHandoff();
                } catch (error) {
                    row.subtitle = error.message;
                }
            });
            row.connect('activated', () => {
                try {
                    const {settings: profileSettings} = resolveDesktopProfile(profile, this.dir);
                    const sections = new Adw.PreferencesPage();
                    const choices = new Adw.PreferencesGroup();
                    const addPage = contents => {
                        const section = new Adw.ActionRow({title: contents.title, activatable: true, use_markup: false});
                        section.add_suffix(new Gtk.Image({icon_name: 'go-next-symbolic'}));
                        const subpage = desktopSettingsPage(contents.title, contents);
                        section.connect('activated', () => window.push_subpage(subpage));
                        choices.add(section);
                    };
                    const translate = this.gettext.bind(this);
                    if (isDock)
                        addDockPreferences(addPage, profileSettings(), translate);
                    else
                        addControlCenterPreferences(addPage, window, profileSettings, translate);
                    sections.add(choices);
                    window.push_subpage(desktopSettingsPage(profile.label, sections));
                } catch (error) {
                    row.subtitle = error.message;
                }
            });
            refresh();
            row.add_suffix(importButton);
            group.add(row);
        }
        center.add(centerProfile);
        refreshHandoff();
        center.add(handoff);
        page.add(center);
        const colour = new Adw.PreferencesGroup({title: 'Top Bar Colour'});
        colour.add(switchRow(settings, 'top-bar-color', 'Colour the top bar',
            'Turn off to let your theme or another extension style the bar'));
        const tone = choiceRow(settings, 'top-bar-tone', 'Colour', 'Black with white text, or white with dark text', [
            ['dark', 'Black'],
            ['light', 'White'],
        ]);
        settings.bind('top-bar-color', tone, 'sensitive', Gio.SettingsBindFlags.GET);
        colour.add(tone);
        colour.add(topBarRow(settings, window));
        colour.add(blackBesideWindowsRow(settings, window));
        colour.add(darkTextRow(settings, window));
        controlledByBlur(settings, window, [colour]);
        page.add(colour);
        const clock = new Adw.PreferencesGroup({title: 'Top Bar Clock'});
        const clockPosition = choiceRow(settings, 'top-bar-clock', 'Clock in the top bar',
            'An extra clock at the left or right end of the bar. Click it to open the calendar', [
                ['off', 'Off'],
                ['left', 'Left'],
                ['right', 'Right'],
            ]);
        const clockFormat = barClockShowsRow(settings);
        const nativeClock = switchRow(settings, 'keep-gnome-clock', 'Keep GNOME’s clock',
            'Keep GNOME’s clock and calendar in the top bar, out from under the island; Notchfolk’s extra bar clock is suppressed while this is on');
        for (const row of [clockPosition, clockFormat, nativeClock]) {
            settings.bind('desktop-control-center', row, 'visible',
                Gio.SettingsBindFlags.GET | Gio.SettingsBindFlags.INVERT_BOOLEAN);
            clock.add(row);
        }
        clock.add(switchRow(settings, 'island-clock-with-bar', 'Keep the island’s clock too',
            'Hide the island’s clock when the top bar already displays one'));
        page.add(clock);
        const dockLook = choiceRow(settings, 'dock-look', 'Look', 'Black, glass that blurs what is behind it, or a colour of your own', [
            ['black', 'Black'],
            ['glass', 'Glass'],
            ['clear', 'Clear Glass'],
            ['crystal', 'Crystal'],
            ['color', 'Colour'],
        ]);
        const dockGlass = glassRow(settings, window, 'dock-tint', 'dock-look');
        const dockColor = dockColorRow(settings, window);
        const dockOpacity = Adw.SpinRow.new_with_range(0, 100, 5);
        dockOpacity.title = 'Opacity';
        dockOpacity.subtitle = 'Under 100% the dock blurs what is behind it';
        settings.bind('dock-opacity', dockOpacity, 'value', Gio.SettingsBindFlags.DEFAULT);
        const magnify = switchRow(settings, 'dock-magnify', 'Magnify under the pointer',
            'Icons grow from their foot as the pointer passes; the dock keeps its length');
        const dockAutoHide = choiceRow(settings, 'dock-auto-hide', 'Hide automatically',
            'Slide away to give windows the bottom of the screen; point at the bottom edge to bring it back', [
                ['off', 'Off'],
                ['overlap', 'When a window overlaps'],
                ['always', 'Always'],
            ]);
        const trash = switchRow(settings, 'dock-trash', 'Trash', 'At the end of the dock: a click opens it');
        const packagedDock = Boolean(resolveDesktopProfile(DESKTOP_PROFILES.dock, this.dir));
        for (const row of [dockLook, dockGlass, dockColor, dockOpacity, magnify, dockAutoHide, trash]) {
            if (!packagedDock)
                dock.add(row);
        }
        controlledByBlur(settings, window, [dockLook, dockGlass, dockColor, dockOpacity], 'dock');
        const ownColour = () => {
            dockColor.visible = dockOpacity.visible = settings.get_string('dock-look') === 'color';
        };
        const lookChanged = settings.connect('changed::dock-look', ownColour);
        const sync = () => {
            if (!packagedDock)
                dockOn.subtitle = settings.get_string('dock-blocked') ? DOCK_BLOCKED : DOCK_ABOUT;
            magnify.sensitive = dockAutoHide.sensitive = settings.get_boolean('dock');
        };
        const changed = ['dock', 'dock-blocked'].map(key => settings.connect(`changed::${key}`, sync));
        window.connect('close-request', () => {
            settings.disconnect(lookChanged);
            changed.forEach(id => settings.disconnect(id));
            return false;
        });
        ownColour();
        sync();
        page.add(dock);
        const windows = new Adw.PreferencesGroup({title: 'Window Layouts'});
        windows.add(switchRow(settings, 'edge-window-layouts', 'Bottom-edge layouts',
            'Drag a window to the left or right part of the bottom edge to fill that quarter'));
        page.add(windows);
        const widgets = new Adw.PreferencesGroup({title: 'Desktop Widgets'});
        const widgetSettings = new Adw.ActionRow({title: 'Desktop Widgets',
            subtitle: 'Edit the layout, appearance, and shortcut', activatable: true});
        widgetSettings.add_suffix(new Gtk.Image({icon_name: 'go-next-symbolic'}));
        widgetSettings.connect('activated', () => window.set_visible_page_name('desktop-widgets'));
        widgets.add(widgetSettings);
        page.add(widgets);
        const overview = new Adw.PreferencesGroup({title: 'Overview'});
        overview.add(switchRow(settings, 'overview-blur', 'Blur the overview’s background',
            'Behind Activities, your wallpaper blurred in place of the plain grey. Drawn once, not every frame; left to Blur My Shell while that is on'));
        page.add(overview);
        page.add(appBackupGroup(window, settings));
        return page;
    }

    _widgetsPage(settings, window) {
        const page = new Adw.PreferencesPage({title: 'Desktop Widgets', name: 'desktop-widgets',
            icon_name: 'view-grid-symbolic'});
        const main = new Adw.PreferencesGroup();
        main.add(switchRow(settings, 'desktop-widgets', 'Show Desktop Widgets',
            'Turning widgets off keeps your layout'));
        const edit = new Adw.ActionRow({title: 'Edit Layout',
            subtitle: 'Open the widget gallery on the desktop'});
        const open = new Gtk.Button({label: 'Edit Layout…', valign: Gtk.Align.CENTER});
        settings.bind('desktop-widgets', open, 'sensitive', Gio.SettingsBindFlags.GET);
        open.connect('clicked', () => {
            const key = 'desktop-widgets-editor-request';
            if (settings.set_uint(key, (settings.get_uint(key) + 1) >>> 0))
                window.minimize();
        });
        edit.add_suffix(open);
        main.add(edit);
        page.add(main);

        const appearance = new Adw.PreferencesGroup({title: 'Appearance'});
        const materialKey = 'desktop-widgets-material';
        const monoKey = 'desktop-widgets-monochrome';
        const surfaces = ['crystal', 'color', 'monochrome'];
        const surface = new Adw.ComboRow({title: 'Widget Style',
            subtitle: 'Use blurred wallpaper, individual card colors, or one shared color',
            model: Gtk.StringList.new(['Crystal', 'Color', 'Monochrome'])});
        const currentSurface = () => settings.get_boolean(monoKey) ? 2 :
            surfaces.indexOf(settings.get_string(materialKey));
        let syncing = false;
        const syncSurface = () => {
            syncing = true;
            surface.selected = Math.max(0, currentSurface());
            syncing = false;
        };
        const surfaceIds = [materialKey, monoKey].map(key => settings.connect(`changed::${key}`, syncSurface));
        syncSurface();
        surface.connect('destroy', () => surfaceIds.forEach(id => settings.disconnect(id)));
        surface.connect('notify::selected', () => {
            const value = surfaces[surface.selected];
            if (syncing || !value || currentSurface() === surface.selected)
                return;
            const pending = new Gio.Settings({settings_schema: settings.settings_schema, path: settings.path});
            pending.delay();
            const materialSaved = value === 'monochrome' || pending.set_string(materialKey, value);
            if (materialSaved && pending.set_boolean(monoKey, value === 'monochrome'))
                pending.apply();
            else {
                pending.revert();
                syncSurface();
            }
        });
        appearance.add(surface);
        page.add(appearance);

        const content = new Adw.PreferencesGroup({title: 'Content'});
        const photos = new Adw.ActionRow({title: 'Photos source for existing layouts'});
        const photo = new Gtk.Button({label: 'Photo…', valign: Gtk.Align.CENTER});
        const folder = new Gtk.Button({label: 'Folder…', valign: Gtk.Align.CENTER});
        const clearPhotos = new Gtk.Button({label: 'Clear', valign: Gtk.Align.CENTER});
        const syncPhotos = () => {
            const path = settings.get_string(PHOTO_SOURCE);
            photos.subtitle = path ? GLib.path_get_basename(path) : 'Choose a local photo or folder';
            clearPhotos.sensitive = Boolean(path);
        };
        const photoChanged = settings.connect(`changed::${PHOTO_SOURCE}`, syncPhotos);
        photos.connect('destroy', () => settings.disconnect(photoChanged));
        syncPhotos();
        const choosePhotoSource = singlePhoto => {
            const picker = new Gtk.FileChooserNative({
                title: singlePhoto ? 'Choose a photo' : 'Choose a photo folder',
                transient_for: window, modal: true,
                action: singlePhoto ? Gtk.FileChooserAction.OPEN : Gtk.FileChooserAction.SELECT_FOLDER,
            });
            if (singlePhoto) {
                const images = new Gtk.FileFilter({name: 'Images'});
                images.add_pixbuf_formats();
                picker.add_filter(images);
            }
            picker.connect('response', (_picker, response) => {
                const path = response === Gtk.ResponseType.ACCEPT ? picker.get_file()?.get_path() : null;
                if (path)
                    settings.set_string(PHOTO_SOURCE, path);
                picker.destroy();
            });
            picker.show();
        };
        photo.connect('clicked', () => choosePhotoSource(true));
        folder.connect('clicked', () => choosePhotoSource(false));
        clearPhotos.connect('clicked', () => settings.reset(PHOTO_SOURCE));
        for (const control of [photo, folder, clearPhotos])
            photos.add_suffix(control);
        content.add(photos);
        page.add(content);

        const shortcuts = new Adw.PreferencesGroup({title: 'Shortcut'});
        shortcuts.add(shortcutRow(settings, 'shortcut-desktop-widgets', 'Open Widget Editor',
            'Open the widget gallery and layout editor'));
        page.add(shortcuts);

        const layout = new Adw.PreferencesGroup({title: 'Layout'});
        const layoutKey = 'desktop-widgets-layout';
        for (const {title, subtitle, confirm, apply} of [
            {title: 'Restore Default Layout', subtitle: 'Replace the layout with the five starter cards',
                confirm: 'Your current cards and positions will be replaced. Your note and photo files will be kept.',
                apply: () => settings.reset(layoutKey)},
            {title: 'Clear Layout', subtitle: 'Remove all cards from the desktop',
                confirm: 'All cards will be removed. Your note and photo files will be kept.',
                apply: () => {
                    const defaults = JSON.parse(settings.settings_schema.get_key(layoutKey).get_default_value().unpack());
                    settings.set_string(layoutKey, JSON.stringify({...defaults, cards: []}));
                }},
        ]) {
            const row = new Adw.ActionRow({title, subtitle});
            const action = new Gtk.Button({label: `${title}…`, valign: Gtk.Align.CENTER});
            action.connect('clicked', () => {
                const dialog = new Adw.MessageDialog({transient_for: window, modal: true,
                    heading: `${title}?`, body: confirm});
                dialog.add_response('cancel', 'Cancel');
                dialog.add_response('apply', title);
                dialog.set_default_response('cancel');
                dialog.set_close_response('cancel');
                dialog.set_response_appearance('apply', Adw.ResponseAppearance.DESTRUCTIVE);
                dialog.connect('response', (_dialog, response) => {
                    if (response === 'apply')
                        apply();
                });
                dialog.present();
            });
            row.add_suffix(action);
            layout.add(row);
        }
        page.add(layout);
        return page;
    }

    _pagesPage(settings, window) {
        const page = new Adw.PreferencesPage({title: 'Pages', name: 'pages', icon_name: 'view-grid-symbolic'});
        page.add(pagesGroup(settings, window));
        page.add(homeCardsGroup(settings, window));
        const notifications = new Adw.PreferencesGroup({title: 'Notifications Layout'});
        notifications.add(switchRow(settings, 'tall-notifications', 'Taller page',
            'The Notifications page opens taller than the others, by up to three notifications'));
        const fit = switchRow(settings, 'tall-notifications-fit', 'Only as tall as needed',
            'The taller page grows with the notifications there are; off, it is always at its tallest');
        settings.bind('tall-notifications', fit, 'sensitive', Gio.SettingsBindFlags.GET);
        notifications.add(fit);
        page.add(notifications);
        const devices = new Adw.PreferencesGroup({title: 'Devices'});
        const devicesLayout = choiceRow(settings, 'devices-layout', 'Layout',
            'Side by side, each device\'s icon sits in a ring as long as its battery\'s level', [
                ['list', 'A row each'],
                ['tiles', 'Side by side'],
            ]);
        settings.bind('devices-page', devicesLayout, 'sensitive', Gio.SettingsBindFlags.GET);
        devices.add(devicesLayout);
        page.add(devices);
        page.add(vitalsGroup(settings));
        const terminal = new Adw.PreferencesGroup({title: 'Terminal'});
        terminal.add(terminalFontRow(settings, window));
        terminal.add(externalTerminalRow(settings, window));
        page.add(terminal);
        this._addTimer(page, settings, window);
        this._addClipboard(page, settings, window);
        page.add(appUsageGroup(settings, window));
        return page;
    }

    _alertsPage(settings) {
        const page = new Adw.PreferencesPage({title: 'Alerts', name: 'alerts', icon_name: 'preferences-system-notifications-symbolic'});
        const notifications = new Adw.PreferencesGroup({title: 'Notifications'});
        const banners = new Adw.SwitchRow({title: 'Notifications',
            subtitle: 'Apps’ notifications in the island, with their buttons, as GNOME shows them'});
        settings.bind('gnome-banners', banners, 'active', Gio.SettingsBindFlags.INVERT_BOOLEAN);
        notifications.add(banners);
        const showFor = choiceRow(settings, 'notification-seconds', 'Show for',
            'How long an app’s notification stays in the island; the pointer on it holds it',
            [4, 5, 6, 7, 8].map(seconds => [seconds, `${seconds} seconds`]));
        settings.bind('gnome-banners', showFor, 'sensitive',
            Gio.SettingsBindFlags.GET | Gio.SettingsBindFlags.INVERT_BOOLEAN);
        notifications.add(showFor);
        notifications.add(switchRow(settings, 'alerts-over-fullscreen', 'Over full-screen apps',
            'Alerts show over a video or game, then hide again; off, they wait until it leaves full screen'));
        page.add(notifications);

        const privacy = new Adw.PreferencesGroup({title: 'Privacy'});
        privacy.add(switchRow(settings, 'presentation-privacy', 'Presentation privacy',
            'Hide private NotchFolk content before you share or record your screen'));
        page.add(privacy);

        const system = new Adw.PreferencesGroup({title: 'System'});
        system.add(switchRow(settings, 'replace-osd', 'Volume and brightness', 'Show them in the island instead of the centre of the screen'));
        const islandOnly = switchRow(settings, 'volume-island-only', 'Volume in the island only',
            'With several displays: not on the other displays as well');
        settings.bind('replace-osd', islandOnly, 'sensitive', Gio.SettingsBindFlags.GET);
        system.add(islandOnly);
        system.add(switchRow(settings, 'alert-power', 'Charging and battery', 'Plugged in, unplugged, full and low'));
        system.add(switchRow(settings, 'alert-network', 'Network', 'When the connection drops'));
        system.add(switchRow(settings, 'alert-bluetooth', 'Bluetooth', 'Devices connecting, with their battery'));
        system.add(switchRow(settings, 'alert-bluetooth-battery', 'Bluetooth battery',
            'A device’s battery low, at 20, 10 and 5%'));
        system.add(switchRow(settings, 'alert-caps-lock', 'Caps Lock', 'When it turns on or off'));
        system.add(switchRow(settings, 'island-sounds', 'Island sounds', 'Soft sounds for island actions, water logs and meals - one switch for all of them'));
        page.add(system);

        const music = new Adw.PreferencesGroup({title: 'Music'});
        music.add(switchRow(settings, 'track-peek', 'New song', 'Briefly show the song when the track changes'));
        music.add(switchRow(settings, 'album-covers', 'Album covers', 'Off, a music note in their place'));
        music.add(switchRow(settings, 'lyrics-online', 'Lyrics', 'Look up the playing song’s lyrics on LRCLIB'));
        const netease = switchRow(settings, 'lyrics-netease', 'Lyrics from NetEase too',
            'When LRCLIB has none; sends the song’s title and artist to music.163.com');
        settings.bind('lyrics-online', netease, 'sensitive', Gio.SettingsBindFlags.GET);
        music.add(netease);
        music.add(seekbarWaveRow(settings));
        music.add(cavaRow(settings, 'bars-follow-music', 'Bars move with the music',
            'The closed island’s bars rise with the song, from cava, only while they show'));
        page.add(music);

        const calendar = new Adw.PreferencesGroup({title: 'Calendar and Timer'});
        calendar.add(switchRow(settings, 'event-alerts', 'Calendar events',
            'Before each event with a time, with Join for a Meet, Zoom or Teams link'));
        const eventMinutes = spinRow(settings, 'event-alert-minutes', 'Minutes before an event', null, 1, 60);
        settings.bind('event-alerts', eventMinutes, 'sensitive', Gio.SettingsBindFlags.GET);
        calendar.add(eventMinutes);
        calendar.add(switchRow(settings, 'chimes', 'Sounds', 'Chime when a focus session or break ends, and for reminders'));
        page.add(calendar);

        const calls = new Adw.PreferencesGroup({
            title: 'Calls',
            description: 'WhatsApp, Telegram, Meet and other calls, in any app or browser.',
        });
        calls.add(switchRow(settings, 'call-activity', 'Calls in the island', 'The call’s length, mute and a way back to it'));
        const preview = switchRow(settings, 'call-preview', 'Live preview',
            'See yourself and whoever you call, live in the open island');
        settings.bind('call-activity', preview, 'sensitive', Gio.SettingsBindFlags.GET);
        calls.add(preview);
        page.add(calls);
        return page;
    }

    _worldPage(settings, window) {
        const page = new Adw.PreferencesPage({title: 'World & Daily Life', name: 'world-daily-life', icon_name: 'weather-clear-symbolic'});
        page.add(worldClocksGroup(settings, window));
        page.add(weatherGroup(settings, window));
        page.add(this._dailyLifeGroup(settings));
        return page;
    }

    _integrationsPage(settings) {
        const page = new Adw.PreferencesPage({title: 'Integrations', name: 'integrations', icon_name: 'application-x-executable-symbolic'});
        this._addRouter(page, settings);
        this._addMcp(page);
        const agents = this._agentsGroup(settings);
        if (agents)
            page.add(agents);
        return page;
    }

    // Lengths live in notchfolkd, so this page needs it running; changes are saved as typing pauses.
    _addTimer(page, settings, window) {
        const focus = new Adw.PreferencesGroup({title: 'While Focusing'});
        focus.add(switchRow(settings, 'focus-dnd', 'Do Not Disturb', 'Silence notifications during focus sessions, and restore them afterwards'));
        page.add(focus);

        const group = new Adw.PreferencesGroup({
            title: 'Pomodoro',
            description: 'Focus sessions with short breaks, and a long break after a few sessions.',
        });
        page.add(group);

        let proxy = null;
        let config = null;
        try {
            proxy = Gio.DBusProxy.new_for_bus_sync(Gio.BusType.SESSION, Gio.DBusProxyFlags.NONE,
                null, DAEMON, DAEMON_PATH, POMODORO_INTERFACE, null);
            config = JSON.parse(proxy.get_cached_property('Config')?.unpack() ?? 'null');
        } catch (e) {
            console.warn(`Notchfolk: could not read the timer settings: ${e.message}`);
        }
        if (!config) {
            group.add(new Adw.ActionRow({
                title: 'The timer settings aren’t available right now',
                subtitle: 'Notchfolk isn’t running in the background. Log out and back in, or install Notchfolk again.',
            }));
            return;
        }

        let saveId = 0;
        const save = () => {
            if (saveId)
                GLib.source_remove(saveId);
            saveId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, SAVE_DELAY_MS, () => {
                saveId = 0;
                proxy.call('SetConfig', new GLib.Variant('(s)', [JSON.stringify(config)]),
                    Gio.DBusCallFlags.NONE, -1, null, null);
                return GLib.SOURCE_REMOVE;
            });
        };
        // Don't lose the last change when the window closes before it is saved.
        window.connect('close-request', () => {
            if (!saveId)
                return false;
            GLib.source_remove(saveId);
            saveId = 0;
            try {
                proxy.call_sync('SetConfig', new GLib.Variant('(s)', [JSON.stringify(config)]),
                    Gio.DBusCallFlags.NONE, -1, null);
            } catch (e) {
                console.warn(`Notchfolk: could not save the timer settings: ${e.message}`);
            }
            return false;
        });
        // Each row, by its key, with the property it shows: set anew when notchfolkd's config changes.
        const rows = [];
        const number = (key, title, min, max) => {
            const row = Adw.SpinRow.new_with_range(min, max, 1);
            row.title = title;
            row.value = config[key];
            row.connect('notify::value', () => {
                if (config[key] === row.value)
                    return;
                config[key] = row.value;
                save();
            });
            rows.push([key, row, 'value']);
            return row;
        };
        const toggle = (key, title, subtitle) => {
            const row = new Adw.SwitchRow({title, subtitle, active: config[key]});
            row.connect('notify::active', () => {
                if (config[key] === row.active)
                    return;
                config[key] = row.active;
                save();
            });
            rows.push([key, row, 'active']);
            return row;
        };
        // Changed elsewhere (Reset all settings): the rows follow, unless a change here is still to be saved.
        const configChanged = proxy.connect('g-properties-changed', (_proxy, changed) => {
            // Only the lengths: the timer starting or ending a phase changes State, and leaves the rows be.
            if (!changed.deepUnpack().Config)
                return;
            let next;
            try {
                next = JSON.parse(proxy.get_cached_property('Config')?.unpack() ?? 'null');
            } catch {
                return;
            }
            if (!next || saveId)
                return;
            config = next;
            for (const [key, row, property] of rows)
                row[property] = config[key];
        });
        window.connect('close-request', () => {
            proxy.disconnect(configChanged);
            return false;
        });

        group.add(number('focus_minutes', 'Focus (minutes)', 1, 180));
        group.add(number('short_break_minutes', 'Short break (minutes)', 1, 60));
        group.add(number('long_break_minutes', 'Long break (minutes)', 1, 120));
        group.add(number('sessions_before_long_break', 'Sessions before a long break', 1, 12));
        group.add(toggle('auto_start_breaks', 'Start breaks automatically', null));
        group.add(toggle('auto_start_focus', 'Start focus automatically', 'After a break ends'));
    }
}

/** The assistant's shape and colours as Settings has them (see bot.js). */
function lookOf(settings, shape = settings.get_string('bot-shape')) {
    return {shape, palette: paletteFor(settings.get_string('bot-color'), settings.get_string('bot-glow'), shape)};
}

/** A Gdk.RGBA as "#rrggbb", as the colour keys store it. */
const hexOf = rgba => `#${[rgba.red, rgba.green, rgba.blue].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;

/** A still copy of the assistant `size` px big, redrawn by `update(look)`. */
function botTile(size, look) {
    const area = new Gtk.DrawingArea({content_width: size, content_height: size});
    let bot = null;
    const update = next => {
        bot = new Bot(next);
        bot.holdEyes();
        for (let t = 1 / 30; t <= 0.7; t += 1 / 30)
            bot.step(t, {x: 0.12, y: 0.06});
        area.queue_draw();
    };
    area.set_draw_func((_area, cr) => bot.paint(cr, size));
    update(look);
    return {area, update};
}

// A row of picks (`choices`: [[value, child]…]) as toggles in a flowing grid, `key`'s value pressed.
function pickerRow(settings, key, title, choices, {custom = null, perLine = 8, least = 4} = {}) {
    const row = new Adw.PreferencesRow({activatable: false});
    const box = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 8, margin_top: 12, margin_bottom: 12,
        margin_start: 12, margin_end: 12});
    box.append(new Gtk.Label({label: title, xalign: 0, css_classes: ['heading']}));
    // Up to `perLine` on a line, fewer in a narrow window: never wider than the window.
    const flow = new Gtk.FlowBox({selection_mode: Gtk.SelectionMode.NONE, homogeneous: true, max_children_per_line: perLine,
        min_children_per_line: least, column_spacing: 2, row_spacing: 2});
    const buttons = [];
    let syncing = false;
    for (const [value, child, tooltip] of choices) {
        const button = new Gtk.ToggleButton({child, css_classes: ['flat'], tooltip_text: tooltip, halign: Gtk.Align.CENTER,
            group: buttons[0] ?? null});
        button.connect('toggled', () => {
            if (!syncing && button.active && settings.get_string(key) !== value)
                settings.set_string(key, value);
        });
        buttons.push(button);
        flow.append(button);
    }
    if (custom)
        flow.append(custom);
    const sync = () => {
        syncing = true;
        const index = choices.findIndex(([value]) => value === settings.get_string(key));
        if (index >= 0)
            buttons[index].active = true;
        else
            buttons.forEach(button => (button.active = false));
        syncing = false;
    };
    const changed = settings.connect(`changed::${key}`, sync);
    row.connect('destroy', () => settings.disconnect(changed));
    sync();
    box.append(flow);
    row.set_child(box);
    return row;
}

// The assistant's look: a live preview of it in the island's pill (listening, thinking, glad), its shape,
// its colour and the light it brings to the island.
function lookGroup(settings) {
    const group = new Adw.PreferencesGroup({title: 'Look', description: 'How the assistant looks, and the light it brings to the island.'});
    const bot = new Bot(lookOf(settings));
    const cache = {};
    const motion = {time: 0, level: 0};
    const preview = new Gtk.DrawingArea({content_height: 128, hexpand: true});
    preview.set_draw_func((area, cr, width, height) => {
        const w = Math.min(380, width - 32), h = 72, x = Math.round((width - w) / 2), y = Math.round((height - h) / 2);
        cr.translate(x, y);
        const r = 26;
        cr.moveTo(0, 0);
        cr.lineTo(w, 0);
        cr.arc(w - r, h - r, r, 0, Math.PI / 2);
        cr.arc(r, h - r, r, Math.PI / 2, Math.PI);
        cr.closePath();
        cr.setSourceRGBA(0, 0, 0, 1);
        cr.fillPreserve();
        cr.save();
        cr.clip();
        paintRim(cr, {left: 0, right: w, top: 0, radius: r}, h, bot.palette.glow, motion, 1, cache);
        cr.restore();
        cr.save();
        cr.translate(16, (h - 40) / 2 - 3);
        bot.paint(cr, 40);
        cr.restore();
        const layout = PangoCairo.create_layout(cr);
        layout.set_font_description(Pango.FontDescription.from_string('Sans 600 11'));
        layout.set_text(motion.caption, -1);
        const [, extents] = layout.get_pixel_extents();
        cr.moveTo(68, (h - extents.height) / 2 - 3);
        cr.setSourceRGBA(1, 1, 1, motion.dim ? 0.6 : 0.95);
        PangoCairo.show_layout(cr, layout);
    });
    // A little play, over and over: it listens to you speak, thinks, then is glad it got it done.
    let start = null;
    let form = null;
    preview.add_tick_callback((area, clock) => {
        if (!area.get_mapped())
            return GLib.SOURCE_CONTINUE;
        const now = clock.get_frame_time() / 1e6;
        start ??= now;
        const t = now - start, at = t % 10;
        const [next, caption, dim] = at < 4.5 ? ['listening', 'Listening…', true] : at < 7 ? ['thinking', 'Searching the web…', true]
            : ['success', 'LibreOffice is installed.', false];
        if (next !== form) {
            form = next;
            bot.setForm(form);
        }
        const speaking = at > 0.8 && at < 3.6 ? Math.max(0, Math.sin(at * 9) * 0.5 + Math.sin(at * 3.7) * 0.4) : 0;
        motion.level = form === 'listening' ? speaking : form === 'thinking' ? 0.34 + 0.08 * Math.sin(t * 1.8) : 0.15;
        motion.time = t * (form === 'thinking' ? 1.6 : 1);
        motion.caption = caption;
        motion.dim = dim;
        bot.step(t, null, form === 'listening' ? speaking : 0);
        area.queue_draw();
        return GLib.SOURCE_CONTINUE;
    });
    group.add(new Adw.PreferencesRow({child: preview, activatable: false}));

    const tiles = [];
    const shapes = pickerRow(settings, 'bot-shape', 'Shape', Object.entries(SHAPES).map(([shape, {label}]) => {
        const tile = botTile(34, lookOf(settings, shape));
        tiles.push([shape, tile]);
        return [shape, tile.area, label];
    }), {perLine: 8, least: 4});
    group.add(shapes);

    // A colour of your own: the picker's own button, showing the colour once there is one.
    const customTile = botTile(26, {shape: 'circle', palette: paletteFor(settings.get_string('bot-color'))});
    const customIcon = new Gtk.Image({icon_name: 'color-select-symbolic', pixel_size: 18});
    const customColor = new Gtk.ToggleButton({css_classes: ['flat'], tooltip_text: 'A colour of your own', halign: Gtk.Align.CENTER});
    const syncCustom = () => {
        const color = settings.get_string('bot-color');
        const own = color.startsWith('#');
        if (own)
            customTile.update({shape: 'circle', palette: paletteFor(color)});
        customColor.child = own ? customTile.area : customIcon;
        customColor.active = own;
    };
    customColor.connect('clicked', () => {
        syncCustom();
        const initial = new Gdk.RGBA();
        initial.parse(settings.get_string('bot-color').startsWith('#') ? settings.get_string('bot-color') : '#8e7dff');
        new Gtk.ColorDialog({title: 'Assistant colour', with_alpha: false}).choose_rgba(customColor.get_root(), initial, null,
            (dialog, result) => {
                try {
                    settings.set_string('bot-color', hexOf(dialog.choose_rgba_finish(result)));
                } catch {
                    // Cancelled: as it was.
                }
            });
    });
    const naturalLook = () => {
        const shape = SHAPES[settings.get_string('bot-shape')]?.natural ? settings.get_string('bot-shape') : 'sprout';
        return {shape, palette: paletteFor(NATURAL, 'match', shape)};
    };
    const naturalTile = botTile(26, naturalLook());
    const colors = pickerRow(settings, 'bot-color', 'Colour', [
        [NATURAL, naturalTile.area, 'Natural: each object’s own colours'],
        ...Object.entries(COLORS).map(([color, {label}]) => [color, botTile(26, {shape: 'circle', palette: paletteFor(color)}).area, label]),
    ], {custom: customColor, perLine: 6, least: 4});
    syncCustom();
    group.add(colors);

    const glow = new Adw.ComboRow({title: 'Glow', subtitle: 'The light along the island\'s edge',
        model: Gtk.StringList.new(['Match', 'Classic', 'Custom'])});
    const glowColor = new Gtk.ColorDialogButton({dialog: new Gtk.ColorDialog({title: 'Glow colour', with_alpha: false}),
        valign: Gtk.Align.CENTER});
    glow.add_suffix(glowColor);
    let syncingGlow = false;
    const syncGlow = () => {
        syncingGlow = true;
        const value = settings.get_string('bot-glow');
        glow.selected = value === 'match' ? 0 : value === 'classic' ? 1 : 2;
        glowColor.visible = glow.selected === 2;
        if (value.startsWith('#')) {
            const rgba = new Gdk.RGBA();
            rgba.parse(value);
            glowColor.rgba = rgba;
        }
        syncingGlow = false;
    };
    glow.connect('notify::selected', () => {
        if (syncingGlow)
            return;
        settings.set_string('bot-glow', ['match', 'classic', hexOf(glowColor.rgba)][glow.selected]);
    });
    glowColor.connect('notify::rgba', () => {
        if (!syncingGlow && glow.selected === 2)
            settings.set_string('bot-glow', hexOf(glowColor.rgba));
    });
    group.add(glow);

    // Each change shows at once: the preview morphs, the tiles take the new colour.
    const changed = ['bot-shape', 'bot-color', 'bot-glow'].map(key => settings.connect(`changed::${key}`, () => {
        const look = lookOf(settings);
        bot.palette = look.palette;
        bot.setShape(look.shape);
        for (const [shape, tile] of tiles)
            tile.update(lookOf(settings, shape));
        naturalTile.update(naturalLook());
        syncCustom();
        syncGlow();
    }));
    group.connect('destroy', () => changed.forEach(id => settings.disconnect(id)));
    syncGlow();
    return group;
}

/** The AI agents notchfolkd found installed: `{provider, title, subtitle}` each. */
function agentsFound() {
    let agents = {};
    try {
        const proxy = Gio.DBusProxy.new_for_bus_sync(Gio.BusType.SESSION, Gio.DBusProxyFlags.NONE,
            null, DAEMON, DAEMON_PATH, AGENTS_INTERFACE, null);
        agents = JSON.parse(proxy.get_cached_property('Agents')?.unpack() ?? '{}');
    } catch (e) {
        console.warn(`Notchfolk: could not ask which AI agents are installed: ${e.message}`);
    }
    return [
        {provider: 'claude', title: 'Claude Code', subtitle: 'Allow, deny or always allow, and when it is done'},
        {provider: 'codex', title: 'Codex', subtitle: 'Allow or deny, and when it is done · in Codex, type /hooks once and allow Notchfolk'},
    ].filter(({provider}) => agents[provider]?.found);
}

/** A switch bound to a boolean key. */
function switchRow(settings, key, title, subtitle) {
    const row = new Adw.SwitchRow({title, subtitle});
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

/** Greys out `row`'s switch alone (`locked`), so it can't be turned, its arrows still working. */
function lockSwitch(row, locked) {
    row.activatable_widget.sensitive = !locked;
    row.activatable = !locked;
}

/** The seekbar's wave, from cava: greyed out, saying so, while cava isn't installed (looked for each time
 * Settings open). */
function seekbarWaveRow(settings) {
    return cavaRow(settings, 'seekbar-wave', 'Seekbar moves with the music',
        'The played part swells as loud as the song, from cava, only while the player is open');
}

function cavaRow(settings, key, title, subtitle) {
    const row = switchRow(settings, key, title, subtitle);
    if (GLib.find_program_in_path('cava') === null) {
        lockSwitch(row, true);
        row.subtitle = 'Needs cava: install it from your distribution’s packages (for example, sudo apt install cava)';
    }
    return row;
}

/** The greeting's switch, with a Show button beside it: the island says hello once a session, so a second look has to
 * be asked for (the button writes the time into `hello-preview`, and the island greets on the change). */
function helloRow(settings) {
    const row = new Adw.ActionRow({
        title: 'Hello greeting',
        subtitle: 'The island says hello once per session, like unboxing an iPhone or a Mac',
    });
    const toggle = new Gtk.Switch({valign: Gtk.Align.CENTER});
    settings.bind('hello-greeting', toggle, 'active', Gio.SettingsBindFlags.DEFAULT);
    const show = new Gtk.Button({label: 'Show', valign: Gtk.Align.CENTER});
    show.connect('clicked', () => settings.set_int64('hello-preview', Date.now()));
    row.add_suffix(show);
    row.add_suffix(toggle);
    row.activatable_widget = toggle;
    return row;
}

/** The helper is authoritative: preferences never maintain a second app/argv list. */
function externalTerminalRow(settings, window) {
    const key = 'terminal-external-app';
    const row = new Adw.ComboRow({title: 'Default external terminal',
        subtitle: 'Choose where “Open in external terminal” sends the live shell',
        model: Gtk.StringList.new(['Ask every time'])});
    const refresh = new Gtk.Button({icon_name: 'view-refresh-symbolic',
        tooltip_text: 'Refresh installed terminals', valign: Gtk.Align.CENTER});
    row.add_suffix(refresh);
    let targets = [];
    let ids = [''];
    let syncing = false;
    let closed = false;
    let process = null;
    let discoveryError = '';
    const cancellable = new Gio.Cancellable();
    const sync = () => {
        const saved = settings.get_string(key);
        const missing = saved && !targets.some(([id]) => id === saved);
        ids = ['', ...targets.map(([id]) => id)];
        const labels = ['Ask every time', ...targets.map(([, label]) => label)];
        if (missing) {
            ids.push(saved);
            labels.push('Unavailable — ask every time');
        }
        syncing = true;
        row.model = Gtk.StringList.new(labels);
        row.selected = ids.indexOf(saved);
        syncing = false;
        row.subtitle = discoveryError || (missing
            ? 'The saved app is unavailable; handoff will show the picker'
            : 'Detected capable apps only. Wave opens with an explicit copy-and-paste attach step.');
    };
    row.connect('notify::selected', () => {
        if (!syncing && ids[row.selected] !== undefined)
            settings.set_string(key, ids[row.selected]);
    });
    const discover = () => {
        const local = GLib.build_filenamev([GLib.get_home_dir(), '.local', 'bin', 'notchfolk-terminal']);
        const binary = GLib.file_test(local, GLib.FileTest.IS_REGULAR) &&
            GLib.file_test(local, GLib.FileTest.IS_EXECUTABLE) ? local : GLib.find_program_in_path('notchfolk-terminal');
        discoveryError = '';
        if (!binary) {
            discoveryError = 'Install the Terminal helper to detect external terminals';
            sync();
            return;
        }
        try {
            refresh.sensitive = false;
            process = Gio.Subprocess.new([binary, '--list-terminals'],
                Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE);
            process.communicate_utf8_async(null, cancellable, (child, result) => {
                try {
                    const [, output] = child.communicate_utf8_finish(result);
                    if (closed)
                        return;
                    if (!child.get_successful())
                        throw new Error('Terminal discovery failed');
                    targets = output.trim().split('\n').filter(Boolean).map(line => {
                        const fields = line.split('\t');
                        if (fields.length !== 2)
                            throw new Error('Invalid terminal discovery response');
                        return fields.map(decodeURIComponent);
                    });
                } catch (error) {
                    if (!closed)
                        discoveryError = 'Could not detect terminals; update the helper and try Refresh';
                } finally {
                    process = null;
                    if (!closed) {
                        refresh.sensitive = true;
                        sync();
                    }
                }
            });
        } catch (error) {
            process = null;
            refresh.sensitive = true;
            discoveryError = 'Could not start terminal discovery; try Refresh';
            sync();
        }
    };
    refresh.connect('clicked', discover);
    const changed = settings.connect(`changed::${key}`, sync);
    window.connect('close-request', () => {
        closed = true;
        settings.disconnect(changed);
        cancellable.cancel();
        process?.force_exit();
        return false;
    });
    sync();
    discover();
    return row;
}

/** An installed font and point size for the terminal, without changing the rest of the island. */
function terminalFontRow(settings, window) {
    const row = new Adw.ActionRow({title: 'Terminal font',
        subtitle: 'Font and size for text in the Terminal page'});
    // No monospace filter: some Nerd Font families do not advertise themselves as monospace.
    const font = new Gtk.FontDialogButton({
        dialog: new Gtk.FontDialog({title: 'Terminal font'}),
        level: Gtk.FontLevel.FONT,
        valign: Gtk.Align.CENTER,
        tooltip_text: 'Choose an installed font and point size',
    });
    const reset = new Gtk.Button({label: 'Reset', valign: Gtk.Align.CENTER,
        tooltip_text: `Reset to ${settings.get_default_value('terminal-font').unpack()}`});
    row.add_suffix(font);
    row.add_suffix(reset);
    row.activatable_widget = font;
    let syncing = false;
    const sync = () => {
        const description = Pango.FontDescription.from_string(settings.get_string('terminal-font'));
        if (!font.font_desc?.equal(description)) {
            syncing = true;
            font.font_desc = description;
            syncing = false;
        }
        reset.sensitive = settings.get_user_value('terminal-font') !== null;
    };
    sync();
    font.connect('notify::font-desc', () => {
        if (syncing || !font.font_desc)
            return;
        const value = font.font_desc.to_string();
        if (value !== settings.get_string('terminal-font'))
            settings.set_string('terminal-font', value);
    });
    reset.connect('clicked', () => settings.reset('terminal-font'));
    const changed = settings.connect('changed::terminal-font', sync);
    window.connect('close-request', () => {
        settings.disconnect(changed);
        return false;
    });
    return row;
}

const CONTROLLED = 'Controlled by Blur My Shell';
const EXTENSION_ACTIVE = 1;

function followRow(settings, window) {
    const about = 'Island and top bar use its colour and blur';
    const row = new Adw.SwitchRow({title: 'Follow Blur My Shell', subtitle: about});
    let writing = false;
    const show = () => {
        writing = true;
        row.active = row.sensitive && settings.get_boolean('follow-blur-my-shell');
        writing = false;
    };
    row.connect('notify::active', () => {
        if (!writing && row.active !== settings.get_boolean('follow-blur-my-shell'))
            settings.set_boolean('follow-blur-my-shell', row.active);
    });
    const changed = settings.connect('changed::follow-blur-my-shell', show);
    const cancellable = new Gio.Cancellable();
    const service = 'org.gnome.Shell.Extensions';
    const path = '/org/gnome/Shell/Extensions';
    let bus = null, listening = 0;
    const apply = state => {
        row.visible = state !== undefined;
        row.sensitive = state === null || state === EXTENSION_ACTIVE;
        row.subtitle = state === null || state === EXTENSION_ACTIVE ? about
            : state === undefined ? 'Blur My Shell is not installed' : 'Blur My Shell is turned off: turn it on in Extensions first';
        show();
    };
    const look = () => bus.call(service, path, service, 'GetExtensionInfo', new GLib.Variant('(s)', [BMS_UUID]),
        new GLib.VariantType('(a{sv})'), Gio.DBusCallFlags.NONE, 2000, cancellable, (connection, result) => {
            try {
                const info = connection.call_finish(result).get_child_value(0).recursiveUnpack();
                apply(info.state);
            } catch {
                if (!cancellable.is_cancelled())
                    apply(null);
            }
        });
    try {
        bus = Gio.DBus.session;
        listening = bus.signal_subscribe(service, service, 'ExtensionStateChanged', path, null, Gio.DBusSignalFlags.NONE,
            (_bus, _sender, _path, _iface, _signal, parameters) => parameters.get_child_value(0).unpack() === BMS_UUID && look());
        look();
    } catch {
        apply(null);
    }
    window.connect('close-request', () => {
        cancellable.cancel();
        settings.disconnect(changed);
        if (listening)
            bus.signal_unsubscribe(listening);
        return false;
    });
    show();
    return row;
}

function controlledByBlur(settings, window, widgets, usable = null) {
    const own = widgets.map(widget => ('subtitle' in widget ? widget.subtitle : widget.description) ?? '');
    const sync = () => {
        const followed = settings.get_boolean('follow-blur-my-shell');
        widgets.forEach((widget, index) => {
            widget.sensitive = !followed && (!usable || settings.get_boolean(usable));
            const text = followed ? CONTROLLED : own[index];
            if ('subtitle' in widget)
                widget.subtitle = text;
            else
                widget.description = text;
        });
    };
    const changed = ['follow-blur-my-shell', ...usable ? [usable] : []].map(key => settings.connect(`changed::${key}`, sync));
    window.connect('close-request', () => {
        changed.forEach(id => settings.disconnect(id));
        return false;
    });
    sync();
}

function blurMyShellRow(settings, cancellable) {
    const row = switchRow(settings, 'blur-my-shell', 'Blur pill with Blur My Shell',
        'Use Blur My Shell’s Popups pipeline for Glass and Clear Glass pills');
    let bus;
    try {
        bus = Gio.DBus.session;
    } catch {
        return row;
    }
    const extensions = 'org.gnome.Shell.Extensions';
    bus.call(extensions, '/org/gnome/Shell/Extensions', extensions, 'GetExtensionInfo',
        new GLib.Variant('(s)', [BMS_UUID]), new GLib.VariantType('(a{sv})'),
        Gio.DBusCallFlags.NONE, 2000, cancellable, (connection, result) => {
            let info;
            try {
                info = connection.call_finish(result).get_child_value(0);
            } catch {
                return;
            }
            if (!cancellable.is_cancelled() && info.n_children() === 0) {
                row.visible = false;
                Gio.Settings.unbind(row, 'active');
                row.active = false;
                row.sensitive = false;
                row.subtitle = 'Requires Blur My Shell';
            }
        });
    return row;
}

const DOCK_ABOUT = 'GNOME’s dash at the bottom of the screen: same apps, order and menus';
const DOCK_BLOCKED = 'Off for now: another extension has replaced the top bar. It shows once that is turned off';

/** The dock's own colour (dock-color, #rrggbb), picked from a swatch on the row. */
function dockColorRow(settings, window) {
    const row = new Adw.ActionRow({title: 'Colour', subtitle: 'The dock’s own colour'});
    const button = new Gtk.ColorDialogButton({dialog: new Gtk.ColorDialog({title: 'Dock colour', with_alpha: false}),
        valign: Gtk.Align.CENTER});
    row.add_suffix(button);
    row.activatable_widget = button;
    let syncing = false;
    const sync = () => {
        const rgba = new Gdk.RGBA();
        if (!rgba.parse(settings.get_string('dock-color')))
            rgba.parse('#000000');
        syncing = true;
        button.rgba = rgba;
        syncing = false;
    };
    button.connect('notify::rgba', () => {
        if (!syncing && hexOf(button.rgba) !== settings.get_string('dock-color'))
            settings.set_string('dock-color', hexOf(button.rgba));
    });
    const changed = settings.connect('changed::dock-color', sync);
    window.connect('close-request', () => {
        settings.disconnect(changed);
        return false;
    });
    sync();
    return row;
}

function darkTextRow(settings, window) {
    const row = switchRow(settings, 'top-bar-dark-text', 'Dark text on a light wallpaper',
        'A see-through top bar’s text and icons turn dark while the wallpaper behind them is light');
    const sync = () => {
        const opacity = settings.get_user_value('top-bar-opacity') ? settings.get_int('top-bar-opacity')
            : settings.get_string('top-bar-style') === 'black' ? 100 : 0;
        row.sensitive = opacity < 50 && settings.get_boolean('top-bar-color');
    };
    const changed = ['top-bar-opacity', 'top-bar-style', 'top-bar-color'].map(key => settings.connect(`changed::${key}`, sync));
    window.connect('close-request', () => {
        changed.forEach(id => settings.disconnect(id));
        return false;
    });
    sync();
    return row;
}

function motionRow(settings) {
    const key = 'island-motion-ms';
    const [, range] = settings.settings_schema.get_key(key).get_range().recursiveUnpack();
    const usual = settings.get_default_value(key).unpack();
    const row = new Adw.ActionRow({title: 'Open and close speed'});
    const scale = new Gtk.Scale({
        adjustment: new Gtk.Adjustment({lower: range[0], upper: range[1], step_increment: 50, page_increment: 150}),
        draw_value: false, width_request: 150, valign: Gtk.Align.CENTER,
    });
    scale.add_mark(usual, Gtk.PositionType.BOTTOM, null);
    const ends = new Gtk.Box({spacing: 6, valign: Gtk.Align.CENTER});
    ends.append(new Gtk.Label({label: 'Snappy', css_classes: ['dim-label', 'caption']}));
    ends.append(scale);
    ends.append(new Gtk.Label({label: 'Slow', css_classes: ['dim-label', 'caption']}));
    row.add_suffix(ends);
    row.activatable_widget = scale;
    const step = () => Math.round(scale.get_value() / 50) * 50;
    let syncing = false;
    const sync = () => {
        const value = settings.get_int(key);
        if (step() !== value) {
            syncing = true;
            scale.set_value(value);
            syncing = false;
        }
        row.subtitle = `${(value / 1000).toFixed(2)} s${value === usual ? ', as Notchfolk comes' : ''}`;
    };
    scale.connect('value-changed', () => {
        if (!syncing && settings.get_int(key) !== step())
            settings.set_int(key, step());
    });
    const changed = settings.connect(`changed::${key}`, sync);
    row.connect('destroy', () => settings.disconnect(changed));
    sync();
    return row;
}

/** How dark the Glass look is, Clear to Dark; shown only while the island is glass. */
function glassRow(settings, window, key = 'glass-tint', look = 'island-theme') {
    const row = new Adw.ActionRow({title: 'Glass'});
    const scale = new Gtk.Scale({
        adjustment: new Gtk.Adjustment({lower: 0, upper: 100, step_increment: 5, page_increment: 25}),
        draw_value: false, width_request: 150, valign: Gtk.Align.CENTER,
    });
    const ends = new Gtk.Box({spacing: 6, valign: Gtk.Align.CENTER});
    ends.append(new Gtk.Label({label: 'Clear', css_classes: ['dim-label', 'caption']}));
    ends.append(scale);
    ends.append(new Gtk.Label({label: 'Dark', css_classes: ['dim-label', 'caption']}));
    row.add_suffix(ends);
    row.activatable_widget = scale;
    const describe = value => {
        row.subtitle = value <= 0 ? 'Clear glass: what is behind shows through'
            : value >= 100 ? 'Dark frosted glass' : `${value}% darker`;
    };
    let syncing = false;
    scale.connect('value-changed', () => {
        if (syncing)
            return;
        // Stored in steps of 5; the knob stays under the pointer meanwhile.
        const value = Math.round(scale.get_value() / 5) * 5;
        describe(value);
        if (settings.get_int(key) !== value)
            settings.set_int(key, value);
    });
    const sync = () => {
        const value = settings.get_int(key);
        if (Math.round(scale.get_value() / 5) * 5 !== value) {
            syncing = true;
            scale.set_value(value);
            syncing = false;
        }
        describe(value);
        row.visible = settings.get_string(look) === 'glass';
    };
    const changed = [key, look].map(key => settings.connect(`changed::${key}`, sync));
    window.connect('close-request', () => {
        changed.forEach(id => settings.disconnect(id));
        return false;
    });
    sync();
    return row;
}

/** The top bar beside the island, from glass to its chosen black or white tone, on a slider. */
function topBarRow(settings, window) {
    const row = new Adw.ActionRow({title: 'Top bar'});
    const scale = new Gtk.Scale({
        adjustment: new Gtk.Adjustment({lower: 0, upper: 100, step_increment: 5, page_increment: 25}),
        draw_value: false, width_request: 150, valign: Gtk.Align.CENTER,
    });
    scale.add_mark(50, Gtk.PositionType.BOTTOM, null);
    const ends = new Gtk.Box({spacing: 6, valign: Gtk.Align.CENTER});
    ends.append(new Gtk.Label({label: 'Glass', css_classes: ['dim-label', 'caption']}));
    ends.append(scale);
    const full = new Gtk.Label({css_classes: ['dim-label', 'caption']});
    ends.append(full);
    row.add_suffix(ends);
    row.activatable_widget = scale;
    const light = () => settings.get_string('top-bar-tone') === 'light';
    // Unset, the older Glass or Black choice says (as TopBar.opacity in shell.js).
    const current = () => settings.get_user_value('top-bar-opacity') ? settings.get_int('top-bar-opacity')
        : settings.get_string('top-bar-style') === 'black' ? 100 : 0;
    const describe = value => {
        full.label = light() ? 'White' : 'Black';
        row.subtitle = value <= 0 ? 'See-through glass' : light() ? `${value}% white`
            : value >= 100 ? 'The island blends into the bar' : `${value}% black`;
    };
    let syncing = false;
    scale.connect('value-changed', () => {
        if (syncing)
            return;
        // Stored in steps of 5; the knob stays under the pointer meanwhile.
        const value = Math.round(scale.get_value() / 5) * 5;
        describe(value);
        settings.set_int('top-bar-opacity', value);
        // Kept in step, for anything that still reads the older choice.
        const style = value >= 100 ? 'black' : 'glass';
        if (settings.get_string('top-bar-style') !== style)
            settings.set_string('top-bar-style', style);
    });
    const sync = () => {
        // Moved only for a change from elsewhere: the step the knob is in already is this one.
        if (Math.round(scale.get_value() / 5) * 5 !== current()) {
            syncing = true;
            scale.set_value(current());
            syncing = false;
        }
        describe(current());
        // Notchfolk's colour only: left to others, the slider has nothing to set.
        row.sensitive = settings.get_boolean('top-bar-color');
    };
    const changed = ['top-bar-opacity', 'top-bar-style', 'top-bar-color', 'top-bar-tone'].map(key => settings.connect(`changed::${key}`, sync));
    window.connect('close-request', () => {
        changed.forEach(id => settings.disconnect(id));
        return false;
    });
    sync();
    return row;
}

/** What Notchfolk's clock in the top bar shows, each choice with an example of now in the chosen time format; shown
 * only while that clock is on. */
function barClockShowsRow(settings) {
    const examples = () => {
        const now = GLib.DateTime.new_now_local();
        const twelve = useTwelveHour(settings);
        const time = now.format(!twelve ? '%H:%M' : settings.get_boolean('clock-meridiem') ? '%l:%M %p' : '%l:%M').trim();
        return [['time', 'Time', time], ['day', 'Day and time', `${now.format('%a')} ${time}`],
            ['date', 'Date and time', `${now.format('%a %-d %b')} ${time}`],
            ['date-only', 'Date only', now.format('%a %-d %b')]];
    };
    const row = choiceRow(settings, 'top-bar-clock-shows', 'Top bar clock shows',
        'It hides by itself while the bar is too full',
        examples().map(([value, name, example]) => [value, `${name} · ${example}`]));
    // The examples follow the time format; the choice stays.
    const relabel = () => {
        const selected = row.selected;
        row.model = Gtk.StringList.new(examples().map(([, name, example]) => `${name} · ${example}`));
        row.selected = selected;
    };
    const byClock = () => (row.visible = settings.get_string('top-bar-clock') !== 'off');
    const changed = [settings.connect('changed::top-bar-clock', byClock), settings.connect('changed::clock-format', relabel),
        settings.connect('changed::clock-meridiem', relabel)];
    row.connect('destroy', () => changed.forEach(id => settings.disconnect(id)));
    byClock();
    return row;
}

/** Whether the bar turns black beside a window that reaches it; only for a bar that is not black already. */
function blackBesideWindowsRow(settings, window) {
    const row = switchRow(settings, 'top-bar-black-with-windows', 'Black top bar beside windows',
        'While a window reaches the top bar, maximized or tiled, the bar turns black');
    // Unset, the older Glass or Black choice says (as TopBar.opacity in shell.js).
    const sync = () => {
        const opacity = settings.get_user_value('top-bar-opacity') ? settings.get_int('top-bar-opacity')
            : settings.get_string('top-bar-style') === 'black' ? 100 : 0;
        row.sensitive = opacity < 100 && settings.get_boolean('top-bar-color');
    };
    const changed = ['top-bar-opacity', 'top-bar-style', 'top-bar-color'].map(key => settings.connect(`changed::${key}`, sync));
    window.connect('close-request', () => {
        changed.forEach(id => settings.disconnect(id));
        return false;
    });
    sync();
    return row;
}

/** The open island's pages that can be left out, in tab order, with what goes with each. */
const PAGES = [
    ['home', 'Home', 'go-home-symbolic', 'Your picked cards; Call and unseen Notifications still open first'],
    ['music', 'Music', 'audio-x-generic-symbolic', 'The player and lyrics, and the song in the closed island'],
    ['notifications', 'Notifications', 'preferences-system-notifications-symbolic', 'The list to look back at, and its unread dot; alerts show either way'],
    ['focus', 'Timer', 'alarm-symbolic', 'Pomodoro focus sessions and breaks'],
    ['reminders', 'Reminders', 'object-select-symbolic', 'Your to-do list'],
    ['shelf', 'Shelf', 'edit-paste-symbolic', 'Clipboard history (Super+V), the files tray and sharing with a phone'],
    ['terminal', 'Terminal', 'utilities-terminal-symbolic', 'A real shell with tabs and live handoff to an external terminal'],
    ['calendar', 'Calendar', 'x-office-calendar-symbolic', 'The month, its events and world clocks'],
    ['calories', 'Calories', 'accessories-calculator-symbolic', 'Your food log and daily calorie goal'],
    ['water', 'Water', 'weather-showers-symbolic', 'Your water log and daily hydration goal'],
    ['prayer', 'Prayer', 'preferences-system-time-symbolic', 'Prayer times for your selected city'],
    ['vitals', 'Vitals', 'utilities-system-monitor-symbolic', 'CPU, memory, temperature, network and disk, sampled by the daemon'],
    ['camera', 'Camera', 'camera-web-symbolic', 'A photo, or a video, with the computer camera'],
];

/** The pages a shortcut of their own may open from anywhere, as the controller's SHORTCUT_PAGES, with their names. */
const SHORTCUT_PAGES = [...PAGES.filter(([name]) => name !== 'home').map(([name, title, iconName]) => [name, title, iconName]),
    ['phone', 'Phone', 'phone-symbolic'], ['apps', 'Apps', 'view-app-grid-symbolic'],
    ['devices', 'Devices', 'bluetooth-active-symbolic'], ['usage', 'AI Usage', 'power-profile-performance-symbolic'],
    ['weather', 'Weather', 'weather-clear-symbolic'], ['vitals', 'Vitals', 'utilities-system-monitor-symbolic']];

/** Titles and icons for Home's rows, whose order comes from CARD_PAGES rather than this shortcut list. Router has
 * no shortcut, so its existing page details are supplied here rather than adding a shortcut row and key. */
const CARD_PAGE_DETAILS = [['router', 'Router', 'network-transmit-receive-symbolic']];
const PAGE_TITLES = new Map([...PAGES, ...SHORTCUT_PAGES, ...CARD_PAGE_DETAILS].map(([name, title]) => [name, title]));
const PAGE_ICONS = new Map([...PAGES, ...SHORTCUT_PAGES, ...CARD_PAGE_DETAILS].map(([name, , iconName]) => [name, iconName]));

/** Per-page shortcuts; all can be cleared or changed with the same recorder. */
function shortcutsGroup(settings) {
    const group = new Adw.PreferencesGroup({
        title: 'Shortcuts',
        description: 'Open a page from anywhere; the same shortcut closes it. Super+V opens the Shelf’s clipboard or the Calendar: press it on either. In the open island, Ctrl+Tab and Ctrl+1–9 change pages.',
    });
    for (const [name, title, iconName] of SHORTCUT_PAGES) {
        const row = SUPER_V_PAGES[name] ? superVPageRow(settings, name, title) : shortcutRow(settings, `shortcut-${name}`, title, null);
        row.add_prefix(new Gtk.Image({icon_name: iconName}));
        group.add(row);
    }
    return group;
}

/** The pages GNOME's calendar shortcut (Super+V, Super+M) may open, as the `super-v` setting names them. */
const SUPER_V_PAGES = {shelf: 'notchfolk', calendar: 'calendar'};

/** Which of SUPER_V_PAGES Super+V opens now ('gnome', from before, is the calendar), or null when it opens none. */
function superVPage(settings) {
    const setting = settings.get_string('super-v');
    return setting === 'none' ? null : setting === 'notchfolk' ? 'shelf' : 'calendar';
}

/** Whether `accelerator` is GNOME's calendar shortcut, which Isle takes (Super+V, Super+M). */
function isSuperV(accelerator) {
    const gnome = new Gio.Settings({schema_id: 'org.gnome.shell.keybindings'}).get_strv('toggle-message-tray');
    const [keyval, modifiers] = parsedAccelerator(accelerator);
    return gnome.some(other => {
        const [otherKey, otherModifiers] = parsedAccelerator(other);
        return otherKey === keyval && otherModifiers === modifiers;
    });
}

/** Gives `page` (one of SUPER_V_PAGES) `accelerator` ('' for none), one shortcut a page: Super+V taken from the other
 * page, or, given another, Super+V taken off it. Why it wasn't, or null. */
function setPageShortcut(settings, page, accelerator) {
    const key = `shortcut-${page}`;
    if (accelerator && isSuperV(accelerator)) {
        settings.set_strv(key, []);
        settings.set_string('super-v', SUPER_V_PAGES[page]);
        return null;
    }
    const taken = accelerator && shortcutTakenBy(accelerator, settings, key);
    if (taken)
        return `${Gtk.accelerator_get_label(...parsedAccelerator(accelerator))} is already ${taken}`;
    settings.set_strv(key, accelerator ? [accelerator] : []);
    // Another shortcut takes Super+V's place on this page: Super+V opens nothing until given again. Taking its own
    // off leaves Super+V where it is.
    if (accelerator && superVPage(settings) === page)
        settings.set_string('super-v', 'none');
    return null;
}

/** The Shelf's or the Calendar's shortcut, one shortcut a page: Super+V shows on the page it opens. Given another,
 * that page lets Super+V go to the other one (Clipboard, or Calendar); given Super+V, it takes it from the other. The
 * Clipboard page's Super+V choice is the same setting. */
function superVPageRow(settings, name, title) {
    const key = `shortcut-${name}`;
    const row = new Adw.ActionRow({title, activatable: true});
    const shown = new Gtk.ShortcutLabel({disabled_text: 'Off', valign: Gtk.Align.CENTER});
    // Takes off what it shows: its own shortcut, or else Super+V (which then opens nothing, until given again).
    const remove = removeButton(() => {
        if (settings.get_strv(key).length)
            setPageShortcut(settings, name, '');
        else
            settings.set_string('super-v', 'none');
    });
    const sync = () => {
        const own = settings.get_strv(key)[0] ?? '';
        const superV = superVPage(settings) === name;
        shown.accelerator = own || (superV ? '<Super>v' : '');
        remove.visible = Boolean(own) || superV;
        // Both set (each page given its own): Super+V still opens one of them, said here.
        row.subtitle = own && superV ? 'Super+V opens it too' : '';
    };
    const changed = ['super-v', key].map(changedKey => settings.connect(`changed::${changedKey}`, sync));
    row.connect('destroy', () => changed.forEach(id => settings.disconnect(id)));
    sync();
    row.add_suffix(shown);
    row.add_suffix(remove);
    row.connect('activated', () => recordShortcut(row.get_root(), accelerator => {
        const problem = setPageShortcut(settings, name, accelerator);
        if (problem)
            row.get_root()?.add_toast?.(new Adw.Toast({title: problem}));
    }, {superV: true}));
    return row;
}

/** A switch per page; the last one on can't be turned off, so the island always has a page. */
/** The live statuses of the closed island, each with its `compact-<kind>` switch; the recording dot and
 * the service-down warning always show, so they have no switch. */
const COMPACT_ROWS = [
    ['timer', 'Timer', 'The time left of a running focus round'],
    ['calls', 'Calls', 'A call in progress, with its length'],
    ['notifications', 'Unread bell', 'A bell while notifications wait, with how many'],
    ['phone', 'Phone', 'A paired phone\u2019s battery while it is connected'],
    ['router', 'AI router', 'The gateway\u2019s health while it is connected'],
    ['privacy', 'Privacy dots', 'Green camera, orange microphone, blue screen share, purple phone share'],
];

/** The closed island's statuses: fewer at a glance, each off the island but still working in its page. */
function compactGroup(settings) {
    const group = new Adw.PreferencesGroup({
        title: 'The closed island shows',
        description: 'Turn off the statuses you don\u2019t want at a glance; their pages keep working. The recording dot and a service failure always show.',
    });
    for (const [kind, title, subtitle] of COMPACT_ROWS) {
        const row = switchRow(settings, `compact-${kind}`, title, subtitle);
        group.add(row);
    }
    group.add(switchRow(settings, 'compact-song-title', 'Song title in the island',
        'The title and artist take the clock’s place while music plays'));
    return group;
}

/** The machine's vitals: what the closed island shows, the unit, how often to sample. */
function vitalsGroup(settings) {
    const group = new Adw.PreferencesGroup({title: 'Vitals',
        description: 'CPU, memory, GPU and network cards with sixty-second graphs. Disk, swap, load, processes, frequency and uptime stay under More. Sampling runs only while a Vitals consumer is visible.'});
    group.add(switchRow(settings, 'vitals-cpu', 'CPU', 'Combined use across all processors, and their temperature'));
    group.add(switchRow(settings, 'vitals-gpu', 'GPU', 'Use and frequency as AMD, Intel or NVIDIA graphics report them'));
    group.add(switchRow(settings, 'vitals-memory', 'Memory', 'Used and total RAM, and its share'));
    group.add(switchRow(settings, 'vitals-network', 'Network', 'Download and upload speeds on physical interfaces'));
    group.add(switchRow(settings, 'vitals-graphs', 'Graphs', 'Show the last sixty seconds for CPU, GPU, network and fans'));
    group.add(switchRow(settings, 'vitals-fan', 'Fans', 'Read-only RPM and sixty-second history for each detected fan'));
    const homeLook = new Adw.ComboRow({title: 'Home card',
        model: Gtk.StringList.new(['Bars', 'Tiles']),
        selected: settings.get_string('vitals-card-look') === 'tiles' ? 1 : 0});
    homeLook.connect('notify::selected', () =>
        settings.set_string('vitals-card-look', homeLook.selected === 1 ? 'tiles' : 'bars'));
    group.add(homeLook);
    const closedVital = new Adw.ComboRow({title: 'In the closed island',
        model: Gtk.StringList.new(['None', 'Temperature', 'CPU']),
        selected: Math.max(0, ['none', 'temperature', 'cpu'].indexOf(settings.get_string('vitals-closed-island')))});
    closedVital.connect('notify::selected', () =>
        settings.set_string('vitals-closed-island', ['none', 'temperature', 'cpu'][closedVital.selected]));
    group.add(closedVital);
    const tempUnit = new Adw.ComboRow({title: 'Temperature unit',
        model: Gtk.StringList.new(['\u00b0C', '\u00b0F']), selected: settings.get_string('vitals-temperature-unit') === 'F' ? 1 : 0});
    tempUnit.connect('notify::selected', () =>
        settings.set_string('vitals-temperature-unit', tempUnit.selected === 1 ? 'F' : 'C'));
    group.add(tempUnit);
    const sampleEvery = new Adw.ComboRow({title: 'Sample every',
        model: Gtk.StringList.new(['1 second', '2 seconds', '5 seconds', '10 seconds']),
        selected: Math.max(0, [1, 2, 5, 10].indexOf(settings.get_int('vitals-sample-seconds')))});
    sampleEvery.connect('notify::selected', () =>
        settings.set_int('vitals-sample-seconds', [1, 2, 5, 10][sampleEvery.selected]));
    group.add(sampleEvery);
    return group;
}

/** A switch per page, in tab order, with arrows to move each tab; the last one on can't be turned off, so the island
 * always has a page. */
function pagesGroup(settings, window) {
    const group = new Adw.PreferencesGroup({title: 'Pages',
        description: 'The open island’s tabs, top here is left there. Use the arrows to reorder them and the switches to hide the ones you don’t use.'});
    const rows = PAGES.map(([name, title, iconName, subtitle]) => {
        const row = new Adw.SwitchRow({title, subtitle});
        row.add_prefix(new Gtk.Image({icon_name: iconName}));
        row.connect('notify::active', () => {
            const hidden = settings.get_strv('hidden-pages').filter(other => other !== name);
            if (!row.active)
                hidden.push(name);
            if (hidden.join() !== settings.get_strv('hidden-pages').join())
                settings.set_strv('hidden-pages', hidden);
        });
        return [name, row];
    });
    // The Apps, Devices, Phone, Weather, Usage and Router pages' own switches, here too, so every tab is in one place.
    const apps = switchRow(settings, 'app-usage', 'Apps', 'Time spent in each app, kept on this computer for 30 days');
    apps.add_prefix(new Gtk.Image({icon_name: 'view-app-grid-symbolic'}));
    const devices = switchRow(settings, 'devices-page', 'Devices',
        'Connected Bluetooth devices and their battery; its tab shows while one is connected');
    devices.add_prefix(new Gtk.Image({icon_name: 'bluetooth-active-symbolic'}));
    const phone = switchRow(settings, 'phone-page', 'Phone',
        'A phone or tablet paired through GSConnect: its battery, a ring to find it, and the clipboard sent over. Its tab shows while one is connected');
    phone.add_prefix(new Gtk.Image({icon_name: 'phone-symbolic'}));
    const weather = switchRow(settings, 'weather-enabled', 'Weather',
        'Current conditions, humidity, wind, sunrise and sunset, hourly forecast, five-day forecast, and nearby earthquakes');
    weather.add_prefix(new Gtk.Image({icon_name: 'weather-clear-symbolic'}));
    const usage = switchRow(settings, 'usage-enabled', 'AI Usage', 'Your AI plans’ limits, and warnings as one nears its end');
    usage.add_prefix(new Gtk.Image({icon_name: 'power-profile-performance-symbolic'}));
    // Only its switch goes grey: its tab can still be moved meanwhile.
    if (!usageProviders(settings).length) {
        lockSwitch(usage, true);
        usage.subtitle = 'Sign in to Claude Code, Codex, Grok, Antigravity, OpenCode, Qwen Code or Mistral Vibe to see your plan';
    }
    const router = switchRow(settings, 'router-enabled', 'Router',
        'Gateway usage; configure the connection on the Integrations page');
    router.add_prefix(new Gtk.Image({icon_name: 'network-transmit-receive-symbolic'}));
    // Not a page but the ✦ beside the tabs: turning it off is how to use Notchfolk without any AI.
    const assistant = switchRow(settings, 'voice-assistant', 'AI Assistant', 'The ✦ in the open island and its shortcut');
    assistant.add_prefix(new Gtk.Image({icon_name: 'audio-input-microphone-symbolic'}));

    // Every page's row by name, each with arrows to move its tab; laid out in the tabs' order, the assistant last.
    const byName = new Map([...rows, ['apps', apps], ['devices', devices], ['phone', phone], ['weather', weather],
        ['usage', usage], ['router', router]]);
    const order = () => pageOrder(settings.get_strv('page-order'));
    const arrows = new Map();
    for (const [name, row] of byName) {
        const move = (step, iconName, tooltip) => {
            const button = new Gtk.Button({icon_name: iconName, css_classes: ['flat', 'circular'], tooltip_text: tooltip,
                valign: Gtk.Align.CENTER});
            button.connect('clicked', () => settings.set_strv('page-order', storedOrder(movePage(order(), name, step))));
            row.add_suffix(button);
            return button;
        };
        const earlier = move(-1, 'go-up-symbolic', 'Move up: the tab goes left');
        const later = move(1, 'go-down-symbolic', 'Move down: the tab goes right');
        // The arrows before its switch, which stays last, as in every other row.
        const toggle = row.activatable_widget;
        const box = toggle?.get_parent();
        if (box && box.get_last_child() !== toggle)
            toggle.insert_after(box, box.get_last_child());
        arrows.set(name, {earlier, later});
    }
    const reset = new Gtk.Button({label: 'Reset Order', css_classes: ['flat'], valign: Gtk.Align.CENTER,
        tooltip_text: 'Put the tabs back in Notchfolk’s own order'});
    reset.connect('clicked', () => settings.reset('page-order'));
    group.header_suffix = reset;
    const laidOut = [];
    const layOut = () => {
        const wanted = [...order().map(name => byName.get(name)), assistant];
        if (wanted.every((row, at) => laidOut[at] === row))
            return;
        laidOut.forEach(row => group.remove(row));
        wanted.forEach(row => group.add(row));
        laidOut.splice(0, laidOut.length, ...wanted);
    };
    const syncOrder = () => {
        const current = order();
        current.forEach((name, at) => {
            const {earlier, later} = arrows.get(name);
            earlier.sensitive = at > 0;
            later.sensitive = at < current.length - 1;
        });
        reset.visible = settings.get_strv('page-order').length > 0;
        layOut();
    };
    syncOrder();
    const orderChanged = settings.connect('changed::page-order', syncOrder);
    const sync = () => {
        const hidden = settings.get_strv('hidden-pages');
        const shown = rows.filter(([name]) => !hidden.includes(name));
        for (const [name, row] of rows) {
            row.active = !hidden.includes(name);
            const last = shown.length === 1 && row.active;
            lockSwitch(row, last);
            row.subtitle = last ? 'The island keeps at least one page' : PAGES.find(([page]) => page === name)[3];
        }
    };
    const changed = settings.connect('changed::hidden-pages', sync);
    window.connect('close-request', () => {
        settings.disconnect(changed);
        settings.disconnect(orderChanged);
        return false;
    });
    sync();
    return group;
}

/** The pages whose tab has a switch of its own, by the key that turns it on; the others use `hidden-pages`. */
const CARD_PAGE_KEYS = {apps: 'app-usage', devices: 'devices-page', phone: 'phone-page', weather: 'weather-enabled',
    usage: 'usage-enabled', router: 'router-enabled'};

/** A switch per page that can have a card on Home, in the real tab order and grey while that page has no tab. */
function homeCardsGroup(settings, window) {
    const group = new Adw.PreferencesGroup({title: 'Home',
        description: 'What Home shows. A card appears while its page has a tab; Music also needs a track. Pick fewer for a cleaner island.'});
    const rows = CARD_PAGES.map(name => {
        const row = new Adw.SwitchRow({title: PAGE_TITLES.get(name) ?? name});
        row.add_prefix(new Gtk.Image({icon_name: PAGE_ICONS.get(name) ?? 'view-grid-symbolic'}));
        row.connect('notify::active', () => {
            const cards = settings.get_strv('home-cards');
            if (cards.includes(name) !== row.active)
                settings.set_strv('home-cards', row.active ? [...cards, name] : cards.filter(key => key !== name));
        });
        group.add(row);
        return [name, row];
    });
    const sync = () => {
        const cards = settings.get_strv('home-cards');
        const hidden = settings.get_strv('hidden-pages');
        for (const [name, row] of rows) {
            row.active = cards.includes(name);
            const key = CARD_PAGE_KEYS[name];
            row.sensitive = key ? settings.get_boolean(key) : !hidden.includes(name);
        }
    };
    const changed = ['home-cards', 'hidden-pages', ...Object.values(CARD_PAGE_KEYS)]
        .map(key => settings.connect(`changed::${key}`, sync));
    window.connect('close-request', () => {
        changed.forEach(id => settings.disconnect(id));
        return false;
    });
    sync();
    return group;
}

/** What the Apps page keeps, and a way to forget it; its switch is with the other pages. */
function appUsageGroup(settings, window) {
    const group = new Adw.PreferencesGroup({
        title: 'App Usage',
        description: 'With the Apps page on, the app in front is timed. Five minutes without input pause it, unless a video keeps the screen awake.',
    });
    const clear = new Adw.ActionRow({title: 'Clear app usage', subtitle: 'Forget every day recorded so far'});
    const button = new Gtk.Button({label: 'Clear…', valign: Gtk.Align.CENTER});
    button.connect('clicked', () => confirm(window, {
        heading: 'Clear app usage?',
        body: 'Every app’s time recorded so far is removed. This cannot be undone.',
        action: 'Clear',
    }, () => settings.set_boolean('app-usage-clear', true)));
    clear.add_suffix(button);
    group.add(clear);
    return group;
}

/** GNOME's World Clocks: the cities, each with its time and a remove button, and a search to add one. */
function worldClocksGroup(settings, window) {
    const shell = WorldClocks.shellSettings();
    const group = new Adw.PreferencesGroup({
        title: 'World Clocks',
        description: 'The time in other cities on the Calendar page. The same list as GNOME’s calendar menu and Clocks app.',
    });
    const show = switchRow(settings, 'world-clocks', 'Show world clocks', 'Under the day’s events; click them for more');
    group.add(show);
    if (!shell) {
        show.sensitive = false;
        show.subtitle = 'GNOME’s world clocks are not available here';
        return group;
    }
    // ButtonRow since libadwaita 1.6 (GNOME 47).
    const add = Adw.ButtonRow ? new Adw.ButtonRow({title: 'Add a City…', start_icon_name: 'list-add-symbolic'})
        : new Adw.ActionRow({title: 'Add a City…', activatable: true});
    if (!Adw.ButtonRow)
        add.add_prefix(new Gtk.Image({icon_name: 'list-add-symbolic'}));
    add.connect('activated', () => chooseCity(group.get_root(), location => {
        const cities = WorldClocks.readCities(shell).map(city => city.location);
        if (!cities.some(other => other.equal(location)))
            WorldClocks.writeCities(shell, [...cities, location]);
    }));
    let rows = [];
    /** Each row's time and day, written again each minute while Settings is open. */
    let ticks = [];
    const refresh = () => {
        rows.forEach(row => group.remove(row));
        const cities = WorldClocks.readCities(shell);
        ticks = [];
        rows = cities.map(({location, name, timezone}) => {
            const country = location.get_country_name?.() ?? '';
            const row = new Adw.ActionRow({title: name});
            const time = new Gtk.Label({css_classes: ['numeric', 'dim-label'], valign: Gtk.Align.CENTER});
            row.add_suffix(time);
            const tick = () => {
                const now = GLib.DateTime.new_now_local();
                const when = [WorldClocks.dayText(timezone, now), WorldClocks.offsetText(timezone, now) || 'Same time as here']
                    .filter(Boolean).join(' · ');
                row.subtitle = [country, when].filter(Boolean).join(' · ');
                time.label = now.to_timezone(timezone).format(useTwelveHour(settings) ? '%l:%M %p' : '%H:%M').trim();
            };
            tick();
            ticks.push(tick);
            const remove = new Gtk.Button({icon_name: 'list-remove-symbolic', valign: Gtk.Align.CENTER, css_classes: ['flat'],
                tooltip_text: 'Remove this city'});
            remove.connect('clicked', () => WorldClocks.writeCities(shell,
                WorldClocks.readCities(shell).map(city => city.location).filter(other => !other.equal(location))));
            row.add_suffix(remove);
            settings.bind('world-clocks', row, 'sensitive', Gio.SettingsBindFlags.GET);
            return row;
        });
        group.remove(add);
        rows.forEach(row => group.add(row));
        group.add(add);
    };
    group.add(add);
    settings.bind('world-clocks', add, 'sensitive', Gio.SettingsBindFlags.GET);
    const changed = shell.connect('changed::locations', refresh);
    // Notchfolk's 12/24-hour setting changed: the times again now, not at the next minute.
    const clockChanged = settings.connect('changed::clock-format', () => ticks.forEach(tick => tick()));
    // At each minute's turn by the clock, so a suspend or a changed clock is caught up at the next.
    let timer = 0;
    const next = () => {
        timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, (60 - GLib.DateTime.new_now_local().get_second()) * 1000 + 50, () => {
            ticks.forEach(tick => tick());
            next();
            return GLib.SOURCE_REMOVE;
        });
    };
    next();
    window.connect('close-request', () => {
        shell.disconnect(changed);
        settings.disconnect(clockChanged);
        GLib.Source.remove(timer);
        return false;
    });
    refresh();
    return group;
}

/** Current weather in the compact island, using a picked city or the nearest GNOME World Clock. */
function weatherGroup(settings, window) {
    const group = new Adw.PreferencesGroup({
        title: 'Weather',
        description: 'Choose a city or follow the GNOME World Clock nearest your time zone. Turn the Weather tab on under Pages. See current conditions, humidity, wind, sunrise and sunset, an hourly curve, a five-day forecast, and nearby earthquakes. Weather refreshes every 30 minutes while the page is open.',
    });
    const city = new Adw.ActionRow({title: 'Weather location', activatable: true});
    city.add_prefix(new Gtk.Image({icon_name: 'weather-clear-symbolic'}));
    const reset = new Gtk.Button({icon_name: 'edit-clear-symbolic', valign: Gtk.Align.CENTER,
        css_classes: ['flat'], tooltip_text: 'Follow GNOME World Clocks again'});
    city.add_suffix(reset);
    city.connect('activated', () => chooseCity(group.get_root(),
        location => WorldClocks.setWeatherLocation(settings, location), 'Choose a City'));
    reset.connect('clicked', () => WorldClocks.setWeatherLocation(settings, null));
    settings.bind('weather-enabled', city, 'sensitive', Gio.SettingsBindFlags.GET);

    const shell = WorldClocks.shellSettings();
    const refresh = () => {
        const custom = WorldClocks.hasWeatherLocation(settings);
        const name = WorldClocks.weatherLocationName(settings);
        city.subtitle = custom
            ? `${name || 'Chosen city'} · set for weather`
            : name ? `${name} · follows the nearest GNOME World Clock to your time zone`
                : 'Choose a city or add one to GNOME World Clocks';
        reset.visible = custom;
    };
    const locationChanged = settings.connect('changed::weather-location', refresh);
    const clocksChanged = shell?.connect('changed::locations', refresh) ?? 0;
    window.connect('close-request', () => {
        settings.disconnect(locationChanged);
        if (clocksChanged)
            shell.disconnect(clocksChanged);
        return false;
    });
    refresh();
    group.add(city);
    const tempUnit = new Adw.ComboRow({title: 'Temperature unit',
        subtitle: 'Automatic follows your system locale',
        model: Gtk.StringList.new(['Automatic', 'Celsius (\u00b0C)', 'Fahrenheit (\u00b0F)']),
        selected: Math.max(0, ['auto', 'celsius', 'fahrenheit'].indexOf(settings.get_string('weather-temperature-unit')))});
    tempUnit.connect('notify::selected', () =>
        settings.set_string('weather-temperature-unit', ['auto', 'celsius', 'fahrenheit'][tempUnit.selected]));
    settings.bind('weather-enabled', tempUnit, 'sensitive', Gio.SettingsBindFlags.GET);
    group.add(tempUnit);
    return group;
}

function clockDateRow(settings) {
    const row = switchRow(settings, 'clock-date', 'Date in the island',
        'Show the numeric date beside the clock, music, calls, and timer');
    const sync = () => (row.sensitive = settings.get_boolean('island-clock'));
    const changed = settings.connect('changed::island-clock', sync);
    row.connect('destroy', () => settings.disconnect(changed));
    sync();
    return row;
}

/** Show AM/PM, there only while the clock is 12-hour: Notchfolk's choice, or GNOME's with As GNOME. */
function meridiemRow(settings) {
    const row = switchRow(settings, 'clock-meridiem', 'Show AM/PM', 'Beside the 12-hour clock in the island and the top bar');
    const gnome = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
    const sync = () => (row.visible = useTwelveHour(settings, gnome));
    const changed = [[settings, settings.connect('changed::clock-format', sync)],
        [gnome, gnome.connect('changed::clock-format', sync)]];
    row.connect('destroy', () => changed.forEach(([source, id]) => source.disconnect(id)));
    sync();
    return row;
}

/** Whether times show with a 12-hour clock: as Notchfolk's Clock setting says, else as GNOME's clock. */
function useTwelveHour(settings, gnome = null) {
    const format = settings.get_string('clock-format');
    if (format !== 'system')
        return format === '12h';
    return (gnome ?? new Gio.Settings({schema_id: 'org.gnome.desktop.interface'})).get_string('clock-format') === '12h';
}

function desktopSettingsPage(title, content) {
    const view = new Adw.ToolbarView({content});
    view.add_top_bar(new Adw.HeaderBar());
    return new Adw.NavigationPage({title, child: view});
}

/** A dialog to search GNOME's list of cities; `onPick` gets the one chosen. */
function chooseCity(window, onPick, title = 'Add a City') {
    const cities = WorldClocks.allCities();
    const dialog = new Adw.Dialog({title, content_width: 420, content_height: 480});
    const view = new Adw.ToolbarView();
    view.add_top_bar(new Adw.HeaderBar());
    const box = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 12, margin_start: 12, margin_end: 12, margin_bottom: 12});
    const search = new Gtk.SearchEntry({placeholder_text: 'Search for a city'});
    box.append(search);
    const list = new Gtk.ListBox({css_classes: ['boxed-list'], selection_mode: Gtk.SelectionMode.NONE, valign: Gtk.Align.START});
    const scroller = new Gtk.ScrolledWindow({child: list, vexpand: true, hscrollbar_policy: Gtk.PolicyType.NEVER});
    box.append(scroller);
    const empty = new Adw.StatusPage({icon_name: 'find-location-symbolic', title: 'Search for a City',
        description: 'Type a city’s name, like Tokyo or New York', vexpand: true});
    box.append(empty);
    view.set_content(box);
    dialog.set_child(view);
    const fill = () => {
        list.remove_all();
        const query = search.text.trim().toLowerCase();
        // Names starting with what was typed first: "par" finds Paris before Parramatta's suburbs.
        const starts = city => city.name.toLowerCase().startsWith(query);
        const found = query ? cities.filter(city => city.search.includes(query))
            .sort((a, b) => starts(b) - starts(a)).slice(0, 40) : [];
        for (const city of found) {
            const row = new Adw.ActionRow({title: city.name, subtitle: city.place, activatable: true});
            row.connect('activated', () => {
                onPick(city.location);
                dialog.close();
            });
            list.append(row);
        }
        scroller.visible = found.length > 0;
        empty.visible = found.length === 0;
        empty.title = query ? 'No City Found' : 'Search for a City';
        empty.description = query ? 'Try another spelling, or a bigger city nearby' : 'Type a city’s name, like Tokyo or New York';
    };
    search.connect('search-changed', fill);
    fill();
    dialog.present(window);
}

/** The AI CLIs the voice assistant can ask, in the order "Automatic" tries them, signed-in ones first (as notchfolkd does). */
/** A provider's models, asked for once per Settings window: the row is rebuilt on every keystroke
 * in the model-id field, and each rebuild would otherwise cost another round trip to the router. */
const modelLists = new Map();
const modelList = id => {
    if (!modelLists.has(id))
        modelLists.set(id, apiModels(id));
    return modelLists.get(id);
};

const AI_PROVIDERS = [
    {id: 'claude', name: 'Claude Code', planName: 'Claude', command: 'claude', modelKey: 'voice-claude-model',
        thinkingKey: 'voice-claude-thinking', about: 'what Claude answers with'},
    {id: 'codex', name: 'Codex (ChatGPT)', planName: 'ChatGPT', command: 'codex', modelKey: 'voice-codex-model',
        thinkingKey: 'voice-codex-thinking', about: 'what ChatGPT answers with, quickly'},
    {id: 'grok', name: 'Grok', planName: 'Grok', command: 'grok', modelKey: 'voice-grok-model',
        thinkingKey: 'voice-grok-thinking', about: 'what Grok answers with, quickly'},
    {id: 'hermes', name: 'Hermes Agent', command: '', modelKey: 'voice-hermes-model',
        thinkingKey: 'voice-hermes-thinking', available: () => signedIn('hermes'),
        about: 'Hermes keeps its own personality and memory; Notchfolk adds its desktop instructions. A Hermes elsewhere: its endpoint and key below',
        noPlan: true},
    {id: 'openai-compatible', name: 'OpenAI-compatible API', command: '', modelKey: 'voice-openai-model',
        thinkingKey: 'voice-openai-thinking',
        // Always offered: its endpoint and key are set up in the rows below, which write
        // ai.env — gating on signed-in hid it from anyone who had not set it up yet (#120).
        available: () => true, about: 'The endpoint base URL and its API key, set in the rows below',
        models: () => modelList('openai-compatible')},
    {id: 'oh-my-pi', name: 'Oh My Pi', command: 'omp', modelKey: 'voice-omp-model',
        thinkingKey: 'voice-omp-thinking',
        about: 'Oh My Pi coding agent, with its own provider settings and Notchfolk desktop actions',
        // OMP discovers a large provider catalog in its own CLI. Fetching that from Settings
        // synchronously can block this window for seconds; use OMP's default or a manual id.
        models: async () => [['', 'Oh My Pi default']]},
    // Its plan is named whole ("OpenCode Go", "Free models"); its list: recent, free and plan models.
    {id: 'opencode', name: 'opencode', planName: '', command: 'opencode', modelKey: 'voice-opencode-model',
        thinkingKey: 'voice-opencode-thinking',
        about: 'your recent opencode models, your providers’, the free ones and your plan’s', noPlan: true},
    {id: 'vibe', name: 'Mistral Vibe', planName: '', command: 'vibe-acp', modelKey: 'voice-vibe-model',
        thinkingKey: 'voice-vibe-thinking', about: 'the models your Vibe configuration offers', noPlan: true},
    {id: 'agy', name: 'Antigravity', planName: 'Antigravity', command: 'agy', modelKey: 'voice-agy-model',
        thinkingKey: 'voice-agy-thinking', about: 'what Antigravity answers with'},
];

/** Model ids from API-backed providers. OMP uses its configured default or an optional manual model id. */
function apiModels(provider) {
    // Asynchronous: a synchronous call here blocks the settings process for as long as the
    // provider takes to answer (8 s and more against a router), and the shell's own D-Bus
    // service waits behind it. The row fills in when the answer comes.
    return new Promise(resolve => {
        Gio.DBus.session.call(DAEMON, DAEMON_PATH, ASSISTANT_INTERFACE, 'ListModels',
            new GLib.Variant('(s)', [provider]), new GLib.VariantType('(s)'), Gio.DBusCallFlags.NONE, 30000, null,
            (bus, result) => {
                try {
                    const [models] = bus.call_finish(result).deep_unpack();
                    resolve(JSON.parse(models).map(id => [id, id]));
                } catch (e) {
                    console.warn(`Notchfolk: could not list ${provider} models: ${e.message}`);
                    resolve([]);
                }
            });
    });
}

/** notchfolkd's `Models`: per AI `{plan, default, default_name, models: [{id, name}]}`, followed while Settings is open. */
class ModelCatalog {
    /** Reads the property now and follows its changes. */
    constructor(settings) {
        this._settings = settings;
        this._models = {};
        this._callbacks = [];
        this._subscription = Gio.DBus.session.signal_subscribe(DAEMON, 'org.freedesktop.DBus.Properties',
            'PropertiesChanged', DAEMON_PATH, ASSISTANT_INTERFACE, Gio.DBusSignalFlags.NONE,
            (_conn, _sender, _path, _iface, _signal, params) => {
                const models = params.deepUnpack()[1].Models?.deepUnpack();
                if (models !== undefined)
                    this._set(models);
            });
        Gio.DBus.session.call(DAEMON, DAEMON_PATH, 'org.freedesktop.DBus.Properties', 'Get',
            new GLib.Variant('(ss)', [ASSISTANT_INTERFACE, 'Models']), null, Gio.DBusCallFlags.NONE, -1, null,
            (conn, result) => {
                try {
                    this._set(conn.call_finish(result).deepUnpack()[0].deepUnpack());
                } catch {
                    // An notchfolkd from before 1.4 (or none): Settings offers only each AI's own default.
                    this._set('{}');
                }
            });
        // The plan may have changed since: notchfolkd asks again, and the list follows. With the assistant
        // off Notchfolk asks no AI, so only once it is turned on.
        this._assistantChanged = settings.connect('changed::voice-assistant', () => this._refresh());
        this._refresh();
    }

    /** Has notchfolkd ask each AI again, only with the assistant on. */
    _refresh() {
        if (this._settings.get_boolean('voice-assistant')) {
            Gio.DBus.session.call(DAEMON, DAEMON_PATH, ASSISTANT_INTERFACE, 'RefreshModels', null, null,
                Gio.DBusCallFlags.NONE, -1, null, null);
        }
    }

    /** Whether notchfolkd answered (or isn't there to): no more waiting for it. */
    get loaded() {
        return this._loaded ?? false;
    }

    /** Bad JSON counts as nothing known. */
    _set(json) {
        this._loaded = true;
        try {
            this._models = JSON.parse(json) ?? {};
        } catch {
            this._models = {};
        }
        this._callbacks.forEach(callback => callback());
    }

    /** AI `id`'s entry, or null. */
    of(id) {
        return this._models[id] ?? null;
    }

    /** Called on every change; no disconnect, `destroy` drops them all. */
    connect(callback) {
        this._callbacks.push(callback);
    }

    /** Must run when the window closes, or the D-Bus handler keeps it alive. */
    destroy() {
        Gio.DBus.session.signal_unsubscribe(this._subscription);
        this._settings.disconnect(this._assistantChanged);
        this._callbacks = [];
    }
}

/** Where Claude Code keeps its settings and sign-in: `$CLAUDE_CONFIG_DIR`, else ~/.claude. */
function claudeConfigDir() {
    return GLib.getenv('CLAUDE_CONFIG_DIR') || GLib.build_filenamev([GLib.get_home_dir(), '.claude']);
}

/** The user's own Codex home: `$CODEX_HOME`, else ~/.codex. */
function codexHome() {
    return GLib.getenv('CODEX_HOME') || GLib.build_filenamev([GLib.get_home_dir(), '.codex']);
}

/** The user's own Grok home: `$GROK_HOME`, else ~/.grok. */
function grokHome() {
    return GLib.getenv('GROK_HOME') || GLib.build_filenamev([GLib.get_home_dir(), '.grok']);
}

/** Whether the user signed in to agy, as notchfolkd tells (assistant/agy.rs, keyring.rs): a file before agy 1.5
 * (before 1.4, and since), the desktop's keyring from 1.5 on. Only whether its item is there is asked, by its
 * attributes, locked items included — the secret is never read. */
function agySignedIn() {
    const home = GLib.get_home_dir();
    if (['.gemini/antigravity-cli/antigravity-oauth-token', '.gemini/jetski-standalone-oauth-token']
        .some(login => GLib.file_test(GLib.build_filenamev([home, login]), GLib.FileTest.EXISTS)))
        return true;
    try {
        const [unlocked, locked] = Gio.DBus.session.call_sync('org.freedesktop.secrets', '/org/freedesktop/secrets',
            'org.freedesktop.Secret.Service', 'SearchItems',
            new GLib.Variant('(a{ss})', [{service: 'gemini', username: 'antigravity'}]),
            new GLib.VariantType('(aoao)'), Gio.DBusCallFlags.NONE, 2000, null).deepUnpack();
        return unlocked.length + locked.length > 0;
    } catch {
        // No keyring on this desktop.
        return false;
    }
}

/** Whether AI `id` has a sign-in, checked as notchfolkd does (brain.rs `signed_in`). */
function signedIn(id) {
    const exists = (...parts) => GLib.file_test(GLib.build_filenamev(parts), GLib.FileTest.EXISTS);
    const env = name => Boolean(GLib.getenv(name));
    switch (id) {
    case 'claude': {
        if (exists(claudeConfigDir(), '.credentials.json') ||
            ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX'].some(env))
            return true;
        // An API key or a cloud set in its settings.json.
        try {
            const [, bytes] = GLib.file_get_contents(GLib.build_filenamev([claudeConfigDir(), 'settings.json']));
            const json = JSON.parse(new TextDecoder().decode(bytes));
            const kept = JSON.stringify(['env', 'apiKeyHelper', 'awsAuthRefresh', 'awsCredentialExport', 'forceLoginMethod']
                .filter(key => key in json).map(key => [key, json[key]]));
            return ['apiKeyHelper', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_USE_'].some(key => kept.includes(key));
        } catch {
            return false;
        }
    }
    case 'codex':
        return exists(codexHome(), 'auth.json') || env('OPENAI_API_KEY');
    case 'grok': {
        if (env('XAI_API_KEY'))
            return true;
        // Match the token and user id notchfolkd accepts, rather than treating any auth file as a sign-in.
        try {
            const [, bytes] = GLib.file_get_contents(GLib.build_filenamev([grokHome(), 'auth.json']));
            const auth = JSON.parse(new TextDecoder().decode(bytes)) ?? {};
            return Object.values(auth).some(entry => entry?.key && entry?.user_id);
        } catch {
            return false;
        }
    }
    case 'hermes':
        if (env('HERMES_API_KEY') || aiEnvValue('HERMES_API_KEY'))
            return true;
        try {
            const [, bytes] = GLib.file_get_contents(GLib.build_filenamev([GLib.get_home_dir(), '.hermes', '.env']));
            return /^API_SERVER_KEY\s*=\s*.+$/m.test(new TextDecoder().decode(bytes));
        } catch {
            return false;
        }
    case 'openai-compatible':
        // Signed in means the chat key and the base URL are both set, in the
        // environment or in ai.env - an ai.env with only the base URL is not.
        return (env('NOTCHFOLK_OPENAI_API_KEY') && env('NOTCHFOLK_OPENAI_BASE_URL')) ||
            Boolean(aiEnvValue('NOTCHFOLK_OPENAI_API_KEY') && aiEnvValue('NOTCHFOLK_OPENAI_BASE_URL'));
    case 'agy':
        return agySignedIn();
    case 'oh-my-pi':
        return Boolean(findProgram('omp'));
    case 'opencode': {
        // As notchfolkd counts them: API keys and OAuth sign-ins, never an empty file.
        try {
            const [, bytes] = GLib.file_get_contents(GLib.build_filenamev([GLib.get_user_data_dir(), 'opencode', 'auth.json']));
            const auth = JSON.parse(new TextDecoder().decode(bytes)) ?? {};
            return Object.values(auth).some(entry => ['api', 'oauth'].includes(entry?.type));
        } catch {
            return false;
        }
    }
    case 'vibe':
        return Boolean(findProgram('vibe-acp'));
    default:
        return false;
    }
}

/** `command` on the PATH or where installers and Node version managers put it, as notchfolkd looks; else null. */
// The same places notchfolkd looks in (brain.rs `install_dirs`), for an AI installed with npm, nvm, Homebrew…
function findProgram(command) {
    const home = GLib.get_home_dir();
    const env = (name, fallback) => GLib.getenv(name) || fallback;
    const dirs = [
        GLib.build_filenamev([home, '.local/bin']), GLib.build_filenamev([home, '.npm-global/bin']),
        GLib.build_filenamev([env('BUN_INSTALL', `${home}/.bun`), 'bin']),
        GLib.build_filenamev([env('VOLTA_HOME', `${home}/.volta`), 'bin']),
        env('PNPM_HOME', `${home}/.local/share/pnpm`),
        ...['.local/share/fnm/aliases/default/bin', '.fnm/aliases/default/bin', '.claude/local', '.grok/bin',
            '.opencode/bin', '.local/share/mise/shims', '.asdf/shims', '.yarn/bin', '.linuxbrew/bin', '.nix-profile/bin']
            .map(dir => GLib.build_filenamev([home, dir])),
        '/home/linuxbrew/.linuxbrew/bin', '/run/current-system/sw/bin',
    ];
    return GLib.find_program_in_path(command) ?? [...dirs, ...nvmBins(home), '/usr/local/bin']
        .map(dir => GLib.build_filenamev([dir, command]))
        .find(path => GLib.file_test(path, GLib.FileTest.IS_EXECUTABLE)) ?? null;
}

/** nvm's Nodes' bin folders, newest first. */
function nvmBins(home) {
    const xdg = GLib.build_filenamev([GLib.get_user_config_dir(), 'nvm']);
    const dir = GLib.getenv('NVM_DIR') ||
        (GLib.file_test(xdg, GLib.FileTest.IS_DIR) ? xdg : GLib.build_filenamev([home, '.nvm']));
    const root = GLib.build_filenamev([dir, 'versions', 'node']);
    const versions = [];
    try {
        const children = Gio.File.new_for_path(root).enumerate_children('standard::name', Gio.FileQueryInfoFlags.NONE, null);
        for (let info = children.next_file(null); info; info = children.next_file(null))
            versions.push(info.get_name());
    } catch {
        return [];
    }
    const parts = name => name.replace(/^v/, '').split('.').map(Number);
    versions.sort((a, b) => {
        const [x, y] = [parts(a), parts(b)];
        const differ = x.findIndex((n, i) => n !== y[i]);
        return differ < 0 ? 0 : (y[differ] ?? 0) - (x[differ] ?? 0);
    });
    return versions.map(name => GLib.build_filenamev([root, name, 'bin']));
}

/** The AI providers signed in here, as rows to switch: Claude Code's sign-in, Codex's (or its logs), Grok's,
 * Antigravity's, OpenCode's, Qwen Code's and Mistral Vibe's; and one turned on that is signed out now, saying so. */
// Where notchfolkd reads them (usage.rs, usage/opencode.rs, usage/qwen.rs): Claude Code's config dir, the user's
// Codex home and Notchfolk's own, agy's keyring item or file, OpenCode's data dir, Qwen Code's home.
function usageProviders(settings) {
    const providers = [];
    // A switch the user turned on themselves stays listed, saying it is signed out, so the choice never looks
    // undone; one never touched (Claude's, Codex's and Grok's are on by default) simply is not listed.
    const signedOut = (key, title, app) => {
        if (settings.get_user_value(key)?.unpack() === true)
            providers.push({key, title, subtitle: `Not signed in now: sign in with ${app} and its limits show again`});
    };
    // The plan's name is notchfolkd's (Settings → Assistant, the Usage page), as the apps name it.
    if (GLib.file_test(GLib.build_filenamev([claudeConfigDir(), '.credentials.json']), GLib.FileTest.EXISTS))
        providers.push({key: 'usage-claude', title: 'Claude', subtitle: 'Signed in with Claude Code'});
    else
        signedOut('usage-claude', 'Claude', 'Claude Code');
    const codexSignedIn = GLib.file_test(GLib.build_filenamev([codexHome(), 'auth.json']), GLib.FileTest.EXISTS);
    const sessions = [[codexHome(), 'sessions'], [GLib.get_user_data_dir(), 'notchfolk', 'codex', 'sessions']];
    if (codexSignedIn || sessions.some(dir => GLib.file_test(GLib.build_filenamev(dir), GLib.FileTest.IS_DIR)))
        providers.push({key: 'usage-codex', title: 'ChatGPT', subtitle: 'Signed in with Codex'});
    else
        signedOut('usage-codex', 'ChatGPT', 'Codex');
    if (GLib.file_test(GLib.build_filenamev([grokHome(), 'auth.json']), GLib.FileTest.EXISTS))
        providers.push({key: 'usage-grok', title: 'Grok', subtitle: 'Signed in with Grok'});
    else
        signedOut('usage-grok', 'Grok', 'Grok');
    if (agySignedIn())
        providers.push({key: 'usage-agy', title: 'Antigravity',
            subtitle: 'Its Gemini, Claude and GPT, and Argon limits, read with agy when the Usage page opens, at most every 30 minutes'});
    else
        signedOut('usage-agy', 'Antigravity', 'Antigravity (agy)');
    // Found as notchfolkd looks; whether a plan with a quota is behind the sign-in, notchfolkd says.
    const found = (dir, files) => files.some(file => GLib.file_test(GLib.build_filenamev([dir, file]), GLib.FileTest.EXISTS));
    if (found(GLib.build_filenamev([GLib.get_user_data_dir(), 'opencode']), ['auth.json', 'opencode.db']))
        providers.push({key: 'usage-opencode', title: 'OpenCode',
            subtitle: 'Shows once opencode is signed in to an OpenCode Go plan: its 5-hour, weekly and monthly limits'});
    else
        signedOut('usage-opencode', 'OpenCode', 'OpenCode');
    const qwenHome = GLib.getenv('QWEN_HOME') || GLib.build_filenamev([GLib.get_home_dir(), '.qwen']);
    if (found(qwenHome, ['settings.json', 'subscription_credentials.json']))
        providers.push({key: 'usage-qwen', title: 'Qwen Code',
            subtitle: 'Shows once Qwen Code uses an Alibaba Cloud Token or Coding Plan, read with the Bailian CLI (bl)'});
    else
        signedOut('usage-qwen', 'Qwen Code', 'Qwen Code');
    const vibeHome = GLib.getenv('VIBE_HOME') || GLib.build_filenamev([GLib.get_home_dir(), '.vibe']);
    if (findProgram('vibe') || findProgram('vibe-acp') || GLib.getenv('MISTRAL_API_KEY') ||
        GLib.file_test(vibeHome, GLib.FileTest.IS_DIR) || settings.get_boolean('usage-vibe')) {
        providers.push({key: 'usage-vibe', title: 'Mistral Vibe',
            subtitle: 'Monthly Vibe Code usage, plus weekly quota where available. Uses your existing Vibe sign-in.'});
    }
    return providers;
}

/** The plans found, in the Usage page's order, with arrows to move each; top here shows first there. */
function usageOrderGroup(settings, window, found) {
    const group = new Adw.PreferencesGroup({title: 'Order',
        description: 'Which plan comes first on the Usage page.'});
    const ids = found.map(({key}) => key.replace('usage-', ''));
    const order = () => pageOrder(settings.get_strv('usage-order'), PROVIDER_ORDER);
    const rows = new Map();
    for (const {key, title} of found) {
        const id = key.replace('usage-', '');
        const row = new Adw.ActionRow({title});
        const move = (step, iconName, tooltip) => {
            const button = new Gtk.Button({icon_name: iconName, css_classes: ['flat', 'circular'], tooltip_text: tooltip,
                valign: Gtk.Align.CENTER});
            button.connect('clicked', () => {
                // Among the plans listed here; one not signed in now keeps its place.
                settings.set_strv('usage-order', storedOrder(moveAmong(order(), ids, id, step), PROVIDER_ORDER));
            });
            row.add_suffix(button);
            return button;
        };
        rows.set(id, {row, earlier: move(-1, 'go-up-symbolic', 'Move up'), later: move(1, 'go-down-symbolic', 'Move down')});
    }
    const reset = new Gtk.Button({label: 'Reset Order', css_classes: ['flat'], valign: Gtk.Align.CENTER,
        tooltip_text: 'Put the plans back in Notchfolk’s own order'});
    reset.connect('clicked', () => settings.reset('usage-order'));
    group.header_suffix = reset;
    const laidOut = [];
    const sync = () => {
        const shown = order().filter(id => rows.has(id));
        shown.forEach((id, at) => {
            rows.get(id).earlier.sensitive = at > 0;
            rows.get(id).later.sensitive = at < shown.length - 1;
        });
        reset.visible = settings.get_strv('usage-order').length > 0;
        const wanted = shown.map(id => rows.get(id).row);
        if (wanted.every((row, at) => laidOut[at] === row))
            return;
        laidOut.forEach(row => group.remove(row));
        wanted.forEach(row => group.add(row));
        laidOut.splice(0, laidOut.length, ...wanted);
    };
    sync();
    const changed = settings.connect('changed::usage-order', sync);
    window.connect('close-request', () => {
        settings.disconnect(changed);
        return false;
    });
    return group;
}

/** Items of a drop-down's list that wrap a long name rather than cutting it. */
function wrappingItems() {
    const factory = new Gtk.SignalListItemFactory();
    factory.connect('setup', (_factory, item) => item.set_child(new Gtk.Label({
        xalign: 0, wrap: true, wrap_mode: Pango.WrapMode.WORD_CHAR, max_width_chars: 36,
    })));
    factory.connect('bind', (_factory, item) => {
        item.get_child().label = item.get_item().get_string();
    });
    return factory;
}

/** A drop-down's chosen item beside its title, whole: never cut (the row's title wraps instead), as the
 * row doesn't grow taller for a value on more lines. */
function valueItem() {
    const factory = new Gtk.SignalListItemFactory();
    factory.connect('setup', (_factory, item) => item.set_child(new Gtk.Label({xalign: 1})));
    factory.connect('bind', (_factory, item) => {
        item.get_child().label = item.get_item().get_string();
    });
    return factory;
}

/** The value of `name` in ~/.config/notchfolk/ai.env, the private file notchfolkd reads for API endpoints and keys. */
function aiEnvValue(name) {
    try {
        const [, bytes] = GLib.file_get_contents(GLib.build_filenamev([GLib.get_user_config_dir(), 'notchfolk', 'ai.env']));
        const found = new TextDecoder().decode(bytes)
            .split('\n').find(line => line.trim().startsWith(`${name}=`));
        return found ? found.trim().slice(name.length + 1) : '';
    } catch {
        return '';
    }
}

function saveAiEnvValue(name, value) {
    const dir = GLib.build_filenamev([GLib.get_user_config_dir(), 'notchfolk']);
    const path = GLib.build_filenamev([dir, 'ai.env']);
    const kept = [];
    try {
        const [, bytes] = GLib.file_get_contents(path);
        for (const line of new TextDecoder().decode(bytes).split('\n'))
            if (line.trim() && !line.trim().startsWith(`${name}=`))
                kept.push(line.trimEnd());
    } catch {
        // No file yet: this makes it, private.
    }
    if (value)
        kept.push(`${name}=${value}`);
    if (!kept.length && !value)
        return;  // Nothing to keep and nothing to add: no empty file.
    GLib.mkdir_with_parents(dir, 0o700);
    GLib.file_set_contents(path, kept.length ? kept.join('\n') + '\n' : '');
    // GLib.chmod does not exist in GJS (g_chmod is a POSIX macro, never in the gir) - the
    // call threw, and the file landed world-readable, which notchfolkd refuses to read.
    // Gio's own attribute is the way that works.
    const info = new Gio.FileInfo();
    info.set_attribute_uint32(Gio.FILE_ATTRIBUTE_UNIX_MODE, 0o600);
    Gio.File.new_for_path(path).set_attributes_from_info(info, Gio.FileQueryInfoFlags.NONE, null);
}

/** A drop-down for a string or int key with `choices`: [[value, label], …]. */
function choiceRow(settings, key, title, subtitle, choices) {
    const current = () => settings.get_value(key).unpack();
    const row = new Adw.ComboRow({
        title,
        subtitle,
        model: Gtk.StringList.new(choices.map(([, label]) => label)),
        factory: valueItem(),
        list_factory: wrappingItems(),
    });
    // A value not in the list (from an older Notchfolk, say) shows as the first choice, and stays until one is picked.
    let syncing = false;
    const sync = () => {
        const index = choices.findIndex(([value]) => value === current());
        syncing = true;
        row.selected = Math.max(0, index);
        syncing = false;
    };
    sync();
    const changed = settings.connect(`changed::${key}`, sync);
    row.connect('notify::selected', () => {
        const value = choices[row.selected]?.[0];
        if (!syncing && value !== undefined && value !== current())
            settings.set_value(key, new GLib.Variant(settings.get_value(key).get_type_string(), value));
    });
    row.connect('destroy', () => settings.disconnect(changed));
    return row;
}

/** Whole numbers from `min` to `max`, bound to an int key. */
function spinRow(settings, key, title, subtitle, min, max, step = 1) {
    const row = Adw.SpinRow.new_with_range(min, max, step);
    row.title = title;
    row.subtitle = subtitle;
    settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

/** A small × beside a shortcut that takes it off; `onClick` does. */
function removeButton(onClick) {
    const button = new Gtk.Button({icon_name: 'window-close-symbolic', valign: Gtk.Align.CENTER,
        css_classes: ['flat', 'circular'], tooltip_text: 'Remove the shortcut'});
    button.update_property([Gtk.AccessibleProperty.LABEL], ['Remove the shortcut']);
    button.connect('clicked', onClick);
    return button;
}

/** A row showing `key`'s shortcut; clicking it records a new one. */
function shortcutRow(settings, key, title, subtitle) {
    const row = new Adw.ActionRow({title, subtitle, activatable: true});
    const shown = new Gtk.ShortcutLabel({disabled_text: 'Off', valign: Gtk.Align.CENTER});
    const remove = removeButton(() => settings.set_strv(key, []));
    const sync = () => {
        shown.accelerator = settings.get_strv(key)[0] ?? '';
        remove.visible = Boolean(shown.accelerator);
    };
    const changed = settings.connect(`changed::${key}`, sync);
    row.connect('destroy', () => settings.disconnect(changed));
    sync();
    row.add_suffix(shown);
    row.add_suffix(remove);
    row.connect('activated', () => recordShortcut(row.get_root(), accelerator => {
        // One GNOME or Isle already uses would take it from there: kept as it was, and said why.
        const taken = accelerator && shortcutTakenBy(accelerator, settings, key);
        if (taken) {
            row.get_root()?.add_toast?.(new Adw.Toast({title: `${Gtk.accelerator_get_label(...parsedAccelerator(accelerator))} is already ${taken}`}));
            return;
        }
        settings.set_strv(key, accelerator ? [accelerator] : []);
    }));
    return row;
}

/** `accelerator` as [keyval, modifiers], the key lower case, for comparing. */
function parsedAccelerator(accelerator) {
    const [, keyval, modifiers] = Gtk.accelerator_parse(accelerator);
    return [Gdk.keyval_to_lower(keyval), modifiers];
}

/** GNOME's shortcut settings, and what they are for (said in the warning). */
const GNOME_SHORTCUTS = [
    ['org.gnome.desktop.wm.keybindings', 'a GNOME window shortcut'],
    ['org.gnome.shell.keybindings', 'a GNOME Shell shortcut'],
    ['org.gnome.mutter.keybindings', 'a GNOME window shortcut'],
    ['org.gnome.mutter.wayland.keybindings', 'a GNOME shortcut'],
    ['org.gnome.settings-daemon.plugins.media-keys', 'a GNOME system shortcut'],
];

/** What already uses `accelerator` ("a GNOME Shell shortcut", "Isle's Calendar shortcut"), or null; `ownKey` is the
 * key being set, which may keep its own. */
function shortcutTakenBy(accelerator, settings, ownKey) {
    const [keyval, modifiers] = parsedAccelerator(accelerator);
    const same = list => list.some(other => {
        const [otherKey, otherModifiers] = parsedAccelerator(other);
        return otherKey === keyval && otherModifiers === modifiers;
    });
    const source = Gio.SettingsSchemaSource.get_default();
    for (const [id, what] of GNOME_SHORTCUTS) {
        const schema = source.lookup(id, true);
        if (!schema)
            continue;
        const gnome = new Gio.Settings({settings_schema: schema});
        const used = schema.list_keys().some(name =>
            schema.get_key(name).get_value_type().dup_string() === 'as' && same(gnome.get_strv(name)));
        if (used)
            return `used by ${what}`;
    }
    // The user's own shortcuts (Settings → Keyboard → Custom Shortcuts), each at a path of its own.
    const media = source.lookup('org.gnome.settings-daemon.plugins.media-keys', true);
    const custom = source.lookup('org.gnome.settings-daemon.plugins.media-keys.custom-keybinding', true);
    if (media && custom) {
        for (const path of new Gio.Settings({settings_schema: media}).get_strv('custom-keybindings')) {
            const own = new Gio.Settings({settings_schema: custom, path});
            const binding = own.get_string('binding');
            if (binding && same([binding]))
                return `your shortcut “${own.get_string('name')}”`;
        }
    }
    const rows = [['voice-shortcut', 'Assistant'],
        ...SHORTCUT_PAGES.map(([name, title]) => [`shortcut-${name}`, title])];
    for (const [other, title] of rows) {
        if (other !== ownKey && same(settings.get_strv(other)))
            return `Isle’s ${title} shortcut`;
    }
    return null;
}

/** Waits for a key combination with a modifier, then hands it to `done`; Esc cancels, Backspace clears it. With
 * `superV`, Super+V too: GNOME takes it before any window sees it, so Isle hands it over (shortcutRecorder.js). */
function recordShortcut(window, done, {superV = false} = {}) {
    // A small sheet, as tall as what it says (no scrolling): the keyboard on a tile, what to do, and the two keys
    // that do something else.
    const dialog = new Adw.Window({transient_for: window, modal: true, resizable: false, title: 'Shortcut', default_width: 340});
    const box = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 6, margin_start: 28, margin_end: 28,
        margin_top: 4, margin_bottom: 24, halign: Gtk.Align.CENTER});
    const tile = new Gtk.Image({icon_name: 'input-keyboard-symbolic', pixel_size: 32,
        css_classes: ['card'], width_request: 64, height_request: 64, halign: Gtk.Align.CENTER, margin_bottom: 10});
    box.append(tile);
    box.append(new Gtk.Label({label: 'Press the new shortcut', css_classes: ['title-3']}));
    box.append(new Gtk.Label({label: 'With Super, Ctrl or Alt', css_classes: ['dim-label'], margin_bottom: 14}));
    const keys = new Gtk.Box({spacing: 18, halign: Gtk.Align.CENTER});
    for (const [key, what] of [['Esc', 'Cancel'], ['Backspace', 'Remove']]) {
        const pair = new Gtk.Box({spacing: 8});
        // A key as a shortcut's are drawn, named as on the key: its name on a small raised card.
        const cap = new Gtk.Box({css_classes: ['card'], valign: Gtk.Align.CENTER});
        cap.append(new Gtk.Label({label: key, css_classes: ['caption-heading'], margin_start: 8, margin_end: 8,
            margin_top: 3, margin_bottom: 3}));
        pair.append(cap);
        pair.append(new Gtk.Label({label: what, css_classes: ['dim-label'], valign: Gtk.Align.CENTER}));
        keys.append(pair);
    }
    box.append(keys);
    const view = new Adw.ToolbarView({content: box});
    view.add_top_bar(new Adw.HeaderBar({show_title: false}));
    dialog.set_content(view);
    const presses = new Gtk.EventControllerKey();
    presses.connect('key-pressed', (_presses, keyval, keycode, state) => {
        const modifiers = state & Gtk.accelerator_get_default_mod_mask();
        if (!modifiers && keyval === Gdk.KEY_Escape) {
            dialog.close();
        } else if (!modifiers && keyval === Gdk.KEY_BackSpace) {
            done('');
            dialog.close();
        } else if (modifiers & (Gdk.ModifierType.SUPER_MASK | Gdk.ModifierType.CONTROL_MASK | Gdk.ModifierType.ALT_MASK) &&
            Gtk.accelerator_valid(keyval, modifiers)) {
            // Shift alone would take a capital letter from every app.
            done(Gtk.accelerator_name_with_keycode(null, keyval, keycode, modifiers));
            dialog.close();
        }
        return Gdk.EVENT_STOP;
    });
    dialog.add_controller(presses);
    if (superV) {
        const stop = listenForSuperV(() => {
            done('<Super>v');
            dialog.close();
        });
        dialog.connect('destroy', stop);
    }
    dialog.present();
}

/** Asks, then clears everything but pinned items from the clipboard history. */
function confirmClear(window) {
    confirm(window, {
        heading: 'Clear clipboard history?',
        body: 'Everything you copied is removed. Pinned items stay.',
        action: 'Clear',
    }, () => Gio.DBus.session.call(DAEMON, DAEMON_PATH, CLIPBOARD_INTERFACE, 'Clear', null, null,
        Gio.DBusCallFlags.NONE, -1, null, null));
}

/** Asks `heading` (with `body`) and runs `onYes` if the user picks `action`, a destructive one. */
function confirm(window, {heading, body, action}, onYes) {
    // AlertDialog since libadwaita 1.5 (GNOME 46); MessageDialog is its deprecated forerunner.
    const dialog = Adw.AlertDialog ? new Adw.AlertDialog({heading, body})
        : new Adw.MessageDialog({transient_for: window, heading, body});
    dialog.add_response('cancel', 'Cancel');
    dialog.add_response('yes', action);
    dialog.set_response_appearance('yes', Adw.ResponseAppearance.DESTRUCTIVE);
    dialog.connect('response', (_dialog, response) => {
        if (response === 'yes')
            onYes();
    });
    if (Adw.AlertDialog)
        dialog.present(window);
    else
        dialog.present();
}

/** Where updating is explained, and the command that updates a one-line install. */
const UPDATE_HELP = 'https://github.com/galyarderlabs/notchfolk/blob/main/docs/install.md#updating';
const INSTALL_COMMAND = 'curl -fsSL https://raw.githubusercontent.com/galyarderlabs/notchfolk/main/get.sh | bash';
const RELEASES = 'https://github.com/galyarderlabs/notchfolk/releases/latest';
/** Installs version `$1` with that release's own get.sh (no sudo), appending to the log `$2`: first who runs
 * it ("notchfolk-update-pid <pid> <boot id>"), last "notchfolk-update-done <exit status>". */
const UPDATE_SCRIPT = 'exec >>"$2" 2>&1 </dev/null; ' +
    'echo "notchfolk-update-pid $$ $(cat /proc/sys/kernel/random/boot_id 2>/dev/null)"; set -o pipefail; ' +
    'curl -fsSL --retry 2 "https://raw.githubusercontent.com/galyarderlabs/notchfolk/v$1/get.sh" | NOTCHFOLK_VERSION="$1" bash; ' +
    'echo "notchfolk-update-done $?"';
/** The update's log; its first line names the version ("notchfolk-update 1.5.0"). */
const UPDATE_LOG = GLib.build_filenamev([GLib.get_user_cache_dir(), 'notchfolk', 'update.log']);
/** Longest a started update may take to say who runs it before it counts as never started. */
const UPDATE_START_US = 60 * 1000000;
/** What the installer's output may say about its session; the rest of Settings' own environment is not passed. */
const UPDATE_ENV = ['PATH', 'HOME', 'LANG', 'DBUS_SESSION_BUS_ADDRESS', 'XDG_RUNTIME_DIR', 'XDG_DATA_DIRS',
    'XDG_SESSION_TYPE', 'XDG_CURRENT_DESKTOP'];

/** Whether version `a` ("1.3.0") is newer than `b`, number by number (as notchfolkd's updates.rs). */
function isNewer(a, b) {
    const parts = v => v.split('.').map(part => parseInt(part, 10) || 0);
    const [x, y] = [parts(a), parts(b)];
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
        if ((x[i] ?? 0) !== (y[i] ?? 0))
            return (x[i] ?? 0) > (y[i] ?? 0);
    }
    return false;
}

/** "today", "yesterday" or the date, for when notchfolkd last asked GitHub. */
function checkedWhen(ms) {
    const then = GLib.DateTime.new_from_unix_local(Math.floor(ms / 1000));
    const now = GLib.DateTime.new_now_local();
    const days = now.get_day_of_year() - then.get_day_of_year() + 365 * (now.get_year() - then.get_year());
    return days <= 0 ? 'today' : days === 1 ? 'yesterday' : then.format('%e %b').trim();
}

/** The version in `dir`'s metadata.json, and when it was put there (µs): after an update, the new one,
 * while the old still runs. */
function versionIn(dir) {
    try {
        const file = Gio.File.new_for_path(GLib.build_filenamev([dir, 'metadata.json']));
        const version = JSON.parse(new TextDecoder().decode(file.load_contents(null)[1]))['version-name'] ?? '';
        const at = file.query_info('time::modified', Gio.FileQueryInfoFlags.NONE, null).get_modification_date_time().to_unix_usec();
        return {version, at};
    } catch {
        return {version: '', at: 0};
    }
}

/** Why the installer stopped, in plain words: from its own "Notchfolk: …" line or a program's error, a known
 * reason; anything else is said as a try again (the details stay in the installer's log). */
function updateFailure(output) {
    const escapes = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
    // Not Notchfolk's markers, nor the steps ("==> Downloading").
    const lines = output.split('\n').map(line => line.replace(escapes, '').trim())
        .filter(line => line && !/^notchfolk-update(-pid|-done)? /.test(line) && !line.startsWith('==>'));
    const all = lines.join('\n');
    const reasons = [
        // curl: no such host, refused, timed out, TLS or the connection dropped.
        [/could not reach GitHub|^curl: \((6|7|28|35|56)\)/m, 'Notchfolk couldn’t reach GitHub; check the internet connection'],
        [/GitHub limits how often/, 'GitHub limits how often it is asked; try again in an hour'],
        [/GitHub answered|^curl: \(22\)/m, 'GitHub had a problem just now; try again in a while'],
        [/no release .*was found/, 'That version isn’t on GitHub yet; try again later'],
        [/damaged|checksum|unexpected layout|download failed/, 'The download didn’t come through whole; try again'],
        [/made for GNOME Shell (\d+ to \d+)/, 'This version of Notchfolk doesn’t support this GNOME yet; nothing was changed'],
        [/No space left on device|Disk quota exceeded/, 'The disk is full; free some space and try again'],
        [/Permission denied|Read-only file system/, 'Notchfolk couldn’t write its files; try again'],
        [/please install (\S+) first/, null],
        // Failures another try won't fix as it is: no build for this kind of computer, or one install at a time.
        [/no ready-built Notchfolk for/, 'There’s no ready-made Notchfolk for this computer; build it from source instead'],
        [/another install of Notchfolk is running/, 'Another install of Notchfolk is running; wait for it, then try again'],
        // Settings' own line when the installer couldn't be started at all.
        [/the update didn.t start/, 'The update didn’t start; try again'],
    ];
    for (const [pattern, words] of reasons) {
        const found = pattern.exec(all);
        if (found)
            return words ?? `Install ${found[1]}, then try again`;
    }
    return lines.length ? 'The update didn’t finish; try again' : 'the installer stopped';
}

/** The last update per its log, {version, text, done: exit status or null, running}, or null. Running: its
 * installer is alive in this boot, or it just started and hasn't named its pid yet. */
function readUpdateLog() {
    try {
        const file = Gio.File.new_for_path(UPDATE_LOG);
        const text = new TextDecoder().decode(file.load_contents(null)[1]);
        const version = /^notchfolk-update (\S+)/.exec(text)?.[1];
        if (!version)
            return null;
        const done = /^notchfolk-update-done (\d+)$/m.exec(text);
        const [, pid, boot] = /^notchfolk-update-pid (\d+) ?(\S*)$/m.exec(text) ?? [];
        const at = file.query_info('time::modified', Gio.FileQueryInfoFlags.NONE, null).get_modification_date_time().to_unix_usec();
        let running = false;
        if (!done && pid) {
            const [, thisBoot] = GLib.file_get_contents('/proc/sys/kernel/random/boot_id');
            const cmdline = `/proc/${pid}/cmdline`;
            running = boot === new TextDecoder().decode(thisBoot).trim() && GLib.file_test(cmdline, GLib.FileTest.EXISTS) &&
                new TextDecoder().decode(GLib.file_get_contents(cmdline)[1]).includes('notchfolk-installer');
        } else if (!done) {
            running = GLib.get_real_time() - at < UPDATE_START_US;
        }
        return {version, text, done: done ? Number(done[1]) : null, running, at};
    } catch {
        return null;
    }
}

/** Runs the installer for `version` on its own, as a unit of the user's systemd (else a process of its own),
 * so closing Settings doesn't stop it half way; its output goes to UPDATE_LOG. */
function startUpdate(version) {
    GLib.mkdir_with_parents(GLib.path_get_dirname(UPDATE_LOG), 0o700);
    GLib.file_set_contents(UPDATE_LOG, `notchfolk-update ${version}\n`);
    const script = ['bash', '-c', UPDATE_SCRIPT, 'notchfolk-installer', version, UPDATE_LOG];
    const run = argv => Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_SILENCE);
    if (GLib.find_program_in_path('systemd-run')) {
        const env = UPDATE_ENV.filter(name => GLib.getenv(name)).map(name => `--setenv=${name}=${GLib.getenv(name)}`);
        // systemd reads "$$" in a command as a "$": written twice, the shell gets its own pid.
        const escaped = script.map(arg => arg.split('$$').join('$$$$'));
        const unit = run(['systemd-run', '--user', '--collect', '--quiet', `--unit=notchfolk-update-${GLib.get_real_time()}`,
            ...env, ...escaped]);
        // No user systemd (some containers, other inits): run it directly.
        unit.wait_check_async(null, (proc, result) => {
            try {
                proc.wait_check_finish(result);
            } catch {
                run(script);
            }
        });
    } else {
        run(script);
    }
}

/** Logs out as GNOME's own menu does, asking first; GNOME Shell loads the new Notchfolk at the next login. */
function logOut() {
    Gio.DBus.session.call('org.gnome.SessionManager', '/org/gnome/SessionManager', 'org.gnome.SessionManager',
        'Logout', new GLib.Variant('(u)', [0]), null, Gio.DBusCallFlags.NONE, -1, null, (bus, result) => {
            try {
                bus.call_finish(result);
            } catch {
                GLib.spawn_async(null, ['gnome-session-quit', '--logout'], null, GLib.SpawnFlags.SEARCH_PATH, null);
            }
        });
}

/** The About page's update status and the switch to ask GitHub, following what notchfolkd last found (its
 * updates.json). A one-line install updates in a click; a package says how its kind updates. */
function updateRows(settings, window, version, dir) {
    const packaged = dir.startsWith('/usr/');
    // Its words come from the installer's output and GitHub too: shown as they are, never as markup.
    const status = new Adw.ActionRow({use_markup: false});
    const icon = new Gtk.Image({valign: Gtk.Align.CENTER});
    const spinner = new Gtk.Spinner({valign: Gtk.Align.CENTER, spinning: true, visible: false});
    status.add_prefix(icon);
    status.add_prefix(spinner);
    const button = (label, css) => new Gtk.Button({label, valign: Gtk.Align.CENTER, css_classes: css, visible: false});
    const how = button('How', ['flat']);
    how.connect('clicked', () => new Gtk.UriLauncher({uri: UPDATE_HELP}).launch(window, null, null));
    const copy = button('Copy command', []);
    copy.tooltip_text = INSTALL_COMMAND;
    copy.connect('clicked', () => {
        window.get_display().get_clipboard().set(INSTALL_COMMAND);
        copy.label = 'Copied';
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1500, () => {
            copy.label = 'Copy command';
            return GLib.SOURCE_REMOVE;
        });
    });
    const download = button('Download', []);
    download.connect('clicked', () => new Gtk.UriLauncher({uri: RELEASES}).launch(window, null, null));
    const update = button('Update', ['suggested-action']);
    const logOutButton = button('Log Out', ['suggested-action']);
    logOutButton.connect('clicked', () => logOut());
    for (const suffix of [how, copy, download, update, logOutButton])
        status.add_suffix(suffix);
    const check = switchRow(settings, 'check-updates', 'Check for new versions', 'Asks GitHub once a day; nothing else is sent');

    const file = Gio.File.new_for_path(GLib.build_filenamev([GLib.get_user_data_dir(), 'notchfolk', 'updates.json']));
    let updating = false;
    /** The timer looking at a running update again (see `sync`). */
    let watching = 0;
    const show = (iconName, css, title, subtitle, buttons = []) => {
        icon.icon_name = iconName;
        icon.css_classes = css;
        icon.visible = !updating;
        spinner.visible = updating;
        status.title = title;
        status.subtitle = subtitle;
        for (const suffix of [how, copy, download, update, logOutButton])
            suffix.visible = buttons.includes(suffix);
    };
    const readChecked = () => {
        try {
            return JSON.parse(new TextDecoder().decode(file.load_contents(null)[1]));
        } catch {
            return null;
        }
    };
    const sync = () => {
        const checked = readChecked();
        const on = settings.get_boolean('check-updates');
        const {version: installed, at: installedAt} = versionIn(dir);
        const newer = on && Boolean(checked?.latest) && isNewer(checked.latest, version);
        // The last update, also one started before Settings was closed and opened again.
        const last = readUpdateLog();
        updating = Boolean(last?.running);
        // Failed or cut off (a logout or restart ended it). Not when its version is in place (the extension
        // goes in whole, after the programs: what stopped came after) or any install came since (a terminal).
        const failed = last && !last.running && last.done !== 0 && !packaged && last.version === checked?.latest &&
            installed !== last.version && !(installedAt > last.at);
        // While it runs, looked at again now and then: an installer ended by a logout says nothing more.
        if (updating && !watching) {
            watching = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 3, () => {
                sync();
                if (updating)
                    return GLib.SOURCE_CONTINUE;
                watching = 0;
                return GLib.SOURCE_REMOVE;
            });
        }
        if (updating) {
            show(null, [], `Updating to Notchfolk ${last.version}…`, 'Downloading and installing; Settings can be closed');
        } else if (failed) {
            // Before "installed": one that stopped half way may have put part of it in place.
            update.label = 'Try Again';
            const why = (last.done === null ? 'it was cut off before it finished' : updateFailure(last.text)).replace(/\.+$/, '');
            show('dialog-warning-symbolic', ['warning'], 'Couldn’t update',
                `${why[0].toUpperCase()}${why.slice(1)}. Or paste the command in a terminal`, [copy, update]);
        } else if (installed && isNewer(installed, version)) {
            // Installed, here or from a terminal: the shell runs the old one until the next login.
            show('object-select-symbolic', ['success'], `Notchfolk ${installed} is installed`,
                'Log out and back in to finish', [logOutButton]);
        } else if (!on) {
            show('software-update-available-symbolic', ['dim-label'], 'Not checking for new versions',
                'Turn it on below to hear when one is out');
        } else if (newer && packaged) {
            const arch = GLib.file_test('/etc/arch-release', GLib.FileTest.EXISTS);
            show('software-update-available-symbolic', ['accent'], `Notchfolk ${checked.latest} is out`, arch
                ? 'Update it the way you installed it from the AUR, then log out and back in'
                : `Download its .${GLib.file_test('/etc/debian_version', GLib.FileTest.EXISTS) ? 'deb' : 'rpm'} and open it to install, then log out and back in`,
            arch ? [how] : [how, download]);
        } else if (newer) {
            update.label = 'Update';
            show('software-update-available-symbolic', ['accent'], `Notchfolk ${checked.latest} is out`,
                'Your tasks, events and settings stay', [update]);
        } else if (checked?.at_ms && checked.latest) {
            // Only once GitHub answered: a look that failed stamps the time too, with no version.
            show('object-select-symbolic', ['success'], 'You’re up to date', `Checked ${checkedWhen(checked.at_ms)}`);
        } else {
            show('software-update-available-symbolic', ['dim-label'], 'Not checked yet', 'Notchfolk asks GitHub once a day');
        }
    };
    update.connect('clicked', () => {
        const latest = readChecked()?.latest;
        // Never two at once: one may still run from before Settings was opened again.
        if (!latest || updating || readUpdateLog()?.running)
            return;
        try {
            startUpdate(latest);
        } catch (e) {
            console.warn(`Notchfolk: could not start the update: ${e.message}`);
            GLib.file_set_contents(UPDATE_LOG, `notchfolk-update ${latest}\nNotchfolk: the update didn’t start\nnotchfolk-update-done 1\n`);
        }
        sync();
    });
    // notchfolkd writes updates.json after each look (switched on, or once a day), the installer its log as it
    // goes: the row follows while open.
    const monitors = [file, Gio.File.new_for_path(UPDATE_LOG)].map(watched => {
        const monitor = watched.monitor_file(Gio.FileMonitorFlags.NONE, null);
        monitor.connect('changed', () => sync());
        return monitor;
    });
    const changed = settings.connect('changed::check-updates', () => sync());
    window.connect('close-request', () => {
        monitors.forEach(monitor => monitor.cancel());
        settings.disconnect(changed);
        if (watching)
            GLib.Source.remove(watching);
        watching = 0;
        return false;
    });
    sync();
    return [status, check];
}

/** Runs `notchfolkd --report` and puts what it says on the clipboard, saying so on `row`. */
function copyReport(window, row) {
    const notchfolkd = findProgram('notchfolkd');
    if (!notchfolkd) {
        row.subtitle = 'Notchfolk isn’t fully installed; install it again, then try this';
        return;
    }
    const process = Gio.Subprocess.new([notchfolkd, '--report'], Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_MERGE);
    process.communicate_utf8_async(null, null, (_process, result) => {
        try {
            const [, output] = process.communicate_utf8_finish(result);
            window.get_display().get_clipboard().set(output);
            row.subtitle = 'Copied: paste it into the report on GitHub';
        } catch (e) {
            console.warn(`Notchfolk: could not make the report: ${e.message}`);
            row.subtitle = 'Couldn’t make the report; try again';
        }
    });
}

/** Lists the ignored apps, each with a remove button, and a search to add one. */
function fillIgnoredApps(group, settings) {
    const key = 'clipboard-ignored-apps';
    const apps = Gio.AppInfo.get_all()
        .filter(app => app.should_show() && app.get_id())
        .sort((a, b) => a.get_display_name().localeCompare(b.get_display_name()));
    let rows = [];

    const add = new Adw.ComboRow({
        title: 'Add an app',
        model: Gtk.StringList.new(['Choose…', ...apps.map(app => app.get_display_name())]),
        // Search needs to know what text to match.
        expression: new Gtk.PropertyExpression(Gtk.StringObject, null, 'string'),
        enable_search: true,
    });
    add.connect('notify::selected', () => {
        const app = apps[add.selected - 1];
        if (!app)
            return;
        const ids = settings.get_strv(key);
        if (!ids.includes(app.get_id()))
            settings.set_strv(key, [...ids, app.get_id()]);
        add.selected = 0;
    });

    const refresh = () => {
        rows.forEach(row => group.remove(row));
        // Only apps on this computer; the built-in list names others too.
        rows = settings.get_strv(key).map(id => [id, DesktopAppInfo.new(id)]).filter(([, app]) => app).map(([id, app]) => {
            const row = new Adw.ActionRow({title: app.get_display_name()});
            if (app.get_icon())
                row.add_prefix(new Gtk.Image({gicon: app.get_icon(), pixel_size: 24}));
            const remove = new Gtk.Button({icon_name: 'list-remove-symbolic', valign: Gtk.Align.CENTER, css_classes: ['flat']});
            remove.set_tooltip_text('Keep copies from this app again');
            remove.connect('clicked', () => settings.set_strv(key, settings.get_strv(key).filter(other => other !== id)));
            row.add_suffix(remove);
            return row;
        });
        // Keep "Add an app" last.
        group.remove(add);
        rows.forEach(row => group.add(row));
        group.add(add);
    };
    group.add(add);
    const changed = settings.connect(`changed::${key}`, refresh);
    group.connect('destroy', () => settings.disconnect(changed));
    refresh();
}
