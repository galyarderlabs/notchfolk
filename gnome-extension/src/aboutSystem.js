// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {PACKAGE_VERSION} from 'resource:///org/gnome/shell/misc/config.js';
import {ModalDialog} from 'resource:///org/gnome/shell/ui/modalDialog.js';
import {VERTICAL} from './compat.js';
import {GlassBackdrop} from './glass.js';
import {lookOf} from './theme.js';

function readSystemFile(path) {
    try {
        const [, contents] = GLib.file_get_contents(path);
        return new TextDecoder().decode(contents).trim();
    } catch {
        return '';
    }
}

function hardwareText(value = '') {
    const text = value.split('\0')[0].trim().replace(/\s+/g, ' ');
    return /^(?:to be filled by o\.?e\.?m\.?|system (?:product name|manufacturer|version|family)|default string|not specified|not applicable|n\/a|none|unknown|oem|0+)$/i.test(text)
        ? '' : text;
}

function computerName(...candidates) {
    return candidates.map(hardwareText).find(name => name &&
        !/^(?:localhost(?:\.localdomain)?|\(none\)|[0-9a-f]{12}|[0-9a-f]{64})$/i.test(name)) || '';
}

function hardwareIdentity(host, firmware) {
    const manufacturer = hardwareText(host.HardwareVendor) || firmware.vendor;
    const vendor = manufacturer.replace(/^(?:hewlett-packard|hp inc\.?)$/i, 'HP')
        .replace(/^dell inc\.?$/i, 'Dell').replace(/^lenovo$/i, 'Lenovo');
    const version = firmware.version;
    const namedLenovoModel = vendor === 'Lenovo' && /^(?:ThinkPad|ThinkBook|IdeaPad|Yoga|Legion|LOQ|ThinkCentre|ThinkStation)\b/i.test(version);
    const model = (namedLenovoModel ? version : hardwareText(host.HardwareModel)) ||
        firmware.model || firmware.treeModel || firmware.family;
    const name = computerName(host.StaticHostname, firmware.configuredHostname,
        firmware.hostname, host.PrettyHostname);
    const modelIsCode = /^[a-z0-9][a-z0-9._/-]{4,23}$/i.test(model) && /[0-9]/.test(model);
    const genericModel = /^(?:virtual machine|standard pc|desktop|laptop|computer|pc)$/i.test(model);
    const modelTitle = model && vendor && !model.toLowerCase().startsWith(vendor.toLowerCase())
        ? `${vendor} ${model}` : model;
    const title = (name && (modelIsCode || genericModel) ? name : modelTitle) || name || vendor || 'Computer';

    const chassis = host.Chassis;
    const portable = ['laptop', 'convertible', 'detachable'].includes(chassis) ||
        (!chassis && [8, 9, 10, 14, 31, 32].includes(firmware.chassis));
    let type = 'Computer';
    if (portable)
        type = 'Laptop';
    else if (chassis === 'vm' || chassis === 'container')
        type = 'Virtual system';
    else if (['desktop', 'all-in-one', 'mini-pc', 'workstation'].includes(chassis) ||
        (!chassis && [3, 4, 5, 6, 7, 13, 15, 16, 35, 36].includes(firmware.chassis)))
        type = 'Desktop PC';
    else if (chassis === 'tablet' || firmware.chassis === 30)
        type = 'Tablet';
    else if (chassis === 'server')
        type = 'Server';
    return {title, name, portable, type};
}

function readFirmware() {
    const dmi = field => hardwareText(readSystemFile(`/sys/class/dmi/id/${field}`));
    return {
        vendor: dmi('sys_vendor'), model: dmi('product_name'), version: dmi('product_version'),
        family: dmi('product_family'), chassis: Number(dmi('chassis_type')),
        treeModel: hardwareText(readSystemFile('/proc/device-tree/model')),
        configuredHostname: readSystemFile('/etc/hostname').split('\n').find(line =>
            line.trim() && !line.trim().startsWith('#')),
        hostname: GLib.get_host_name(),
    };
}

function pciGraphics(request, update) {
    const lspci = GLib.find_program_in_path('lspci');
    if (!lspci)
        return;
    let process;
    try {
        process = Gio.Subprocess.new([lspci, '-mm'], Gio.SubprocessFlags.STDOUT_PIPE |
            Gio.SubprocessFlags.STDERR_SILENCE);
    } catch {
        return;
    }
    process.communicate_utf8_async(null, request, (source, result) => {
        try {
            const [, output] = source.communicate_utf8_finish(result);
            if (!source.get_successful() || request.is_cancelled())
                return;
            const names = output.trim().split('\n').flatMap(line => {
                const [, fields] = GLib.shell_parse_argv(line);
                const [, deviceClass, vendor, device] = fields;
                return /^(?:vga compatible|3d|display) controller$/i.test(deviceClass) && device
                    ? [device.startsWith(vendor) ? device : `${vendor} ${device}`] : [];
            });
            update([...new Set(names)].join(', '));
        } catch {
            // PCI information is optional on systems without readable hardware data.
        }
    });
}

function readGraphics(bus, request, update) {
    bus.call('net.hadess.SwitcherooControl', '/net/hadess/SwitcherooControl',
        'org.freedesktop.DBus.Properties', 'Get',
        new GLib.Variant('(ss)', ['net.hadess.SwitcherooControl', 'GPUs']),
        null, Gio.DBusCallFlags.NONE, 1500, request, (connection, reply) => {
            if (request.is_cancelled())
                return;
            let names = [];
            try {
                const [devices] = connection.call_finish(reply).deep_unpack();
                names = devices.deep_unpack().map(device => hardwareText(device.Name?.deep_unpack())).filter(Boolean);
            } catch {
                // Some systems do not install switcheroo-control.
            }
            if (names.length)
                update([...new Set(names)].join(', '));
            else
                pciGraphics(request, update);
        });
}

export function createAboutSystemDialog(version, extensionDir) {
    const dialog = new ModalDialog({styleClass: 'notchfolk-about-system', shellReactive: true});
    dialog.accessible_name = 'About This System';
    const content = dialog.contentLayout;
    content.add_style_class_name('notchfolk-about-content');
    const surface = content.get_parent();
    const backdrop = new GlassBackdrop({wallpaperOnly: true});
    backdrop.set_position(0, 0);
    surface.get_parent().insert_child_below(backdrop, surface);
    backdrop.look = lookOf('crystal').blur;
    const placeGlass = () => {
        if (!surface.mapped || !surface.width || !surface.height)
            return;
        const [stageX, stageY] = surface.get_transformed_position();
        const {width, height} = surface;
        const radius = surface.get_theme_node().get_border_radius(St.Corner.TOPLEFT);
        backdrop.set_position(surface.x, surface.y);
        backdrop.place({stageX, stageY, width, height, left: 0, right: width,
            radius, crown: radius, reach: 4, open: 1});
    };
    surface.connect('notify::allocation', placeGlass);
    dialog.connect('opened', placeGlass);
    const close = new St.Button({accessible_name: 'Close', can_focus: true,
        style_class: 'notchfolk-about-close', x_align: Clutter.ActorAlign.START});
    close.connect('clicked', () => dialog.close());
    content.add_child(close);
    dialog.setInitialKeyFocus(close);
    dialog.connect('key-press-event', (_actor, event) => {
        if (event.get_key_symbol() !== Clutter.KEY_Escape)
            return Clutter.EVENT_PROPAGATE;
        dialog.close();
        return Clutter.EVENT_STOP;
    });

    const center = {x_align: Clutter.ActorAlign.CENTER};
    const device = new St.Widget({...center, style_class: 'notchfolk-about-device',
        layout_manager: new Clutter.BinLayout()});
    const deviceImage = new Clutter.Actor({x_expand: true, y_expand: true,
        request_mode: Clutter.RequestMode.CONTENT_SIZE,
        content_gravity: Clutter.ContentGravity.RESIZE_ASPECT});
    device.add_child(deviceImage);
    const showDevice = portable => {
        const path = extensionDir.resolve_relative_path(
            `data/about-${portable ? 'laptop' : 'desktop'}.png`).get_path();
        try {
            const pixbuf = GdkPixbuf.Pixbuf.new_from_file(path);
            const image = new St.ImageContent();
            const width = pixbuf.get_width();
            const height = pixbuf.get_height();
            const format = pixbuf.get_has_alpha() ? Cogl.PixelFormat.RGBA_8888 : Cogl.PixelFormat.RGB_888;
            image.set_preferred_width(width);
            image.set_preferred_height(height);
            let context = null;
            try {
                context = global.stage.context.get_backend().get_cogl_context();
            } catch {
                // GNOME 46 and 47 do not require a Cogl context.
            }
            const shapes = [
                ['set_bytes', [context, pixbuf.read_pixel_bytes(), format, width, height, pixbuf.get_rowstride()]],
                ['set_bytes', [pixbuf.read_pixel_bytes(), format, width, height, pixbuf.get_rowstride()]],
                ['set_data', [context, pixbuf.get_pixels(), format, width, height, pixbuf.get_rowstride()]],
                ['set_data', [pixbuf.get_pixels(), format, width, height, pixbuf.get_rowstride()]],
            ];
            let uploaded = false;
            for (const [method, args] of shapes) {
                try {
                    image[method](...args);
                    uploaded = true;
                    break;
                } catch {
                    // Try the signature provided by this GNOME Shell version.
                }
            }
            if (!uploaded)
                throw new Error('image upload is not supported');
            deviceImage.content = image;
        } catch (error) {
            console.warn(`Notchfolk: could not load device image: ${error.message}`);
        }
    };
    showDevice(false);
    content.add_child(device);
    const title = new St.Label({style_class: 'notchfolk-about-title'});
    title.clutter_text.set_line_wrap(true);
    title.clutter_text.set_line_wrap_mode(Pango.WrapMode.WORD_CHAR);
    content.add_child(title);
    const subtitle = new St.Label({style_class: 'notchfolk-about-subtitle'});
    subtitle.clutter_text.set_line_wrap(true);
    subtitle.clutter_text.set_line_wrap_mode(Pango.WrapMode.WORD_CHAR);
    content.add_child(subtitle);
    const firmware = readFirmware();
    const updateIdentity = host => {
        const {title: model, name, portable, type} = hardwareIdentity(host, firmware);
        title.text = model;
        subtitle.text = name && name !== model ? `${type} · ${name}` : type;
        subtitle.visible = subtitle.text !== model;
        showDevice(portable);
    };
    updateIdentity({});
    const cpuInfo = readSystemFile('/proc/cpuinfo');
    const processor = /^(?:model name|Hardware)\s*:\s*(.+)$/m.exec(cpuInfo)?.[1];
    const memoryKiB = Number(/^MemTotal:\s*(\d+)/m.exec(readSystemFile('/proc/meminfo'))?.[1]);
    const os = GLib.get_os_info('PRETTY_NAME') || GLib.get_os_info('NAME');
    const formatSize = bytes => GLib.format_size_full(bytes, GLib.FormatSizeFlags.IEC_UNITS);
    const rows = [
        ['OS', os],
        ['Processor', processor],
        ['Memory', memoryKiB > 0 ? formatSize(memoryKiB * 1024) : null],
        ['Graphics', null],
        ['System Storage', null],
        ['Windowing', {wayland: 'Wayland', x11: 'X11'}[GLib.getenv('XDG_SESSION_TYPE')]],
    ];
    const kernel = readSystemFile('/proc/sys/kernel/osrelease');
    const versions = [`GNOME ${PACKAGE_VERSION}`, kernel && `Linux ${kernel}`,
        version && `NotchFolk ${version}`].filter(Boolean);
    const summary = new St.Label({text: versions.join(' · '), style_class: 'notchfolk-about-versions'});
    summary.clutter_text.set_line_wrap(true);
    summary.clutter_text.set_line_wrap_mode(Pango.WrapMode.WORD_CHAR);
    summary.clutter_text.set_ellipsize(Pango.EllipsizeMode.NONE);
    content.add_child(summary);
    const details = new Map();
    const scroll = new St.ScrollView({style_class: 'notchfolk-about-scroll',
        hscrollbar_policy: St.PolicyType.NEVER, vscrollbar_policy: St.PolicyType.AUTOMATIC,
        overlay_scrollbars: true, can_focus: true, accessible_name: 'System details'});
    const specs = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-about-specs'});
    scroll.set_child(specs);
    content.add_child(scroll);
    const setDetail = (name, value) => {
        const detail = details.get(name);
        detail.text = value ? String(value) : '';
        detail.get_parent().visible = Boolean(value);
    };
    for (const [name, value] of rows) {
        const row = new St.BoxLayout({style_class: 'notchfolk-about-row'});
        const label = new St.Label({text: name, style_class: 'notchfolk-about-key'});
        const detail = new St.Label({x_expand: true, style_class: 'notchfolk-about-value'});
        detail.clutter_text.set_ellipsize(Pango.EllipsizeMode.NONE);
        detail.clutter_text.set_line_wrap(true);
        detail.clutter_text.set_line_wrap_mode(Pango.WrapMode.WORD_CHAR);
        row.add_child(label);
        row.add_child(detail);
        specs.add_child(row);
        details.set(name, detail);
        setDetail(name, value);
    }

    const request = new Gio.Cancellable();
    dialog.connect('destroy', () => {
        request.cancel();
        backdrop.destroy();
    });
    Gio.bus_get(Gio.BusType.SYSTEM, request, (_source, result) => {
        let bus;
        try {
            bus = Gio.bus_get_finish(result);
        } catch {
            if (!request.is_cancelled())
                pciGraphics(request, value => setDetail('Graphics', value));
            return;
        }
        readGraphics(bus, request, value => setDetail('Graphics', value));
        bus.call('org.freedesktop.hostname1', '/org/freedesktop/hostname1',
            'org.freedesktop.DBus.Properties', 'GetAll', new GLib.Variant('(s)', ['org.freedesktop.hostname1']),
            null, Gio.DBusCallFlags.NONE, 1500, request, (connection, reply) => {
                let properties;
                try {
                    [properties] = connection.call_finish(reply).deep_unpack();
                } catch {
                    return; // Minimal systems may not run systemd-hostnamed.
                }
                if (!request.is_cancelled())
                    updateIdentity(Object.fromEntries(Object.entries(properties).map(([key, value]) => [key, value.deep_unpack()])));
            });
    });

    const root = Gio.File.new_for_path('/');
    root.query_filesystem_info_async('filesystem::size', GLib.PRIORITY_DEFAULT, request, (file, reply) => {
        try {
            const bytes = file.query_filesystem_info_finish(reply).get_attribute_uint64('filesystem::size');
            if (bytes > 0 && !request.is_cancelled())
                setDetail('System Storage', formatSize(bytes));
        } catch {
            // Some filesystems do not report a capacity.
        }
    });

    const actions = new St.BoxLayout({...center, style_class: 'notchfolk-about-actions'});
    content.add_child(actions);
    const copy = new St.Button({label: 'Copy Details', can_focus: true, style_class: 'notchfolk-about-more'});
    copy.connect('clicked', () => {
        const report = [
            ...[...details].filter(([, detail]) => detail.text)
                .map(([name, detail]) => `${name}: ${detail.text}`),
            `Desktop: GNOME ${PACKAGE_VERSION}`,
            ...(kernel ? [`Kernel: ${kernel}`] : []),
            ...(version ? [`NotchFolk: ${version}`] : []),
        ].join('\n');
        St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, report);
        copy.label = 'Details Copied';
    });
    actions.add_child(copy);
    const settings = GLib.find_program_in_path('gnome-control-center');
    if (settings) {
        const more = new St.Button({label: 'System Settings…', can_focus: true,
            style_class: 'notchfolk-about-more'});
        more.connect('clicked', () => {
            dialog.close();
            try {
                Gio.Subprocess.new([settings, 'system', 'about'], Gio.SubprocessFlags.NONE);
            } catch {
                Main.notifyError('About This System', 'Could not open System Settings.');
            }
        });
        actions.add_child(more);
    }
    content.add_child(new St.Label({text: '© 2026 Galyarder Labs', style_class: 'notchfolk-about-copyright'}));
    return dialog;
}
