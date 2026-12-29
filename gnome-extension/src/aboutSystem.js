// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Clutter from 'gi://Clutter';
import Cairo from 'cairo';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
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
    const title = model && vendor && !model.toLowerCase().startsWith(vendor.toLowerCase())
        ? `${vendor} ${model}` : model || name || vendor || 'Computer';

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

function paintDevice(area, portable) {
    const [width, height] = area.get_surface_size();
    const cr = area.get_context();
    cr.scale(width / 240, height / 145);
    const rounded = (x, y, w, h, r) => {
        cr.newSubPath();
        for (const [cx, cy, start] of [[x + w - r, y + r, -0.5], [x + w - r, y + h - r, 0],
            [x + r, y + h - r, 0.5], [x + r, y + r, 1]])
            cr.arc(cx, cy, r, start * Math.PI, (start + 0.5) * Math.PI);
        cr.closePath();
    };
    const metal = new Cairo.LinearGradient(0, 105, 0, 140);
    metal.addColorStopRGB(0, 0.77, 0.84, 0.91);
    metal.addColorStopRGB(1, 0.35, 0.45, 0.57);
    if (!portable) {
        cr.setSource(metal);
        rounded(108, 102, 24, 33, 3);
        cr.fill();
        rounded(76, 132, 88, 8, 4);
        cr.fill();
    }

    const inset = portable ? 32 : 13;
    const bottom = portable ? 116 : 114;
    cr.setSourceRGB(0.62, 0.71, 0.82);
    rounded(inset, 5, 240 - inset * 2, bottom - 5, 9);
    cr.fill();
    cr.setSourceRGB(0.065, 0.09, 0.14);
    rounded(inset + 1.5, 6.5, 237 - inset * 2, bottom - 8, 8);
    cr.fill();
    const screen = new Cairo.LinearGradient(inset, 14, 240 - inset, bottom);
    screen.addColorStopRGB(0, 0.16, 0.73, 0.76);
    screen.addColorStopRGB(0.52, 0.19, 0.41, 0.70);
    screen.addColorStopRGB(1, 0.12, 0.17, 0.39);
    rounded(inset + 6, 13, 228 - inset * 2, bottom - 21, 4);
    cr.setSource(screen);
    cr.fillPreserve();
    cr.save();
    cr.clip();
    cr.moveTo(inset, 96);
    cr.curveTo(99, 119, 130, 32, 240 - inset, 40);
    cr.lineTo(240 - inset, bottom);
    cr.lineTo(inset, bottom);
    cr.closePath();
    cr.setSourceRGBA(0.36, 0.85, 0.95, 0.24);
    cr.fill();
    cr.restore();
    cr.arc(120, 9.5, 1.4, 0, Math.PI * 2);
    cr.setSourceRGB(0.33, 0.45, 0.57);
    cr.fill();

    if (portable) {
        cr.moveTo(33, 114);
        cr.lineTo(207, 114);
        cr.lineTo(234, 127);
        cr.curveTo(237, 129, 234, 136, 223, 136);
        cr.lineTo(17, 136);
        cr.curveTo(6, 136, 3, 129, 6, 127);
        cr.closePath();
        cr.setSource(metal);
        cr.fill();
        rounded(99, 118, 42, 8, 3);
        cr.setSourceRGBA(0.14, 0.22, 0.34, 0.34);
        cr.fill();
    }
    cr.$dispose();
}

export function createAboutSystemDialog(version) {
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
    const close = new St.Button({label: '×', accessible_name: 'Close', can_focus: true,
        style_class: 'notchfolk-about-close', x_align: Clutter.ActorAlign.END});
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
    const device = new St.DrawingArea({...center, style_class: 'notchfolk-about-device'});
    let laptop = false;
    device.connect('repaint', () => paintDevice(device, laptop));
    content.add_child(device);
    const title = new St.Label({style_class: 'notchfolk-about-title'});
    title.clutter_text.set_line_wrap(true);
    content.add_child(title);
    const subtitle = new St.Label({style_class: 'notchfolk-about-subtitle'});
    subtitle.clutter_text.set_line_wrap(true);
    content.add_child(subtitle);
    const firmware = readFirmware();
    const updateIdentity = host => {
        const {title: model, name, portable, type} = hardwareIdentity(host, firmware);
        title.text = model;
        subtitle.text = name && name !== model ? `${type} · ${name}` : type;
        subtitle.visible = subtitle.text !== model;
        laptop = portable;
        device.queue_repaint();
    };
    updateIdentity({});
    const request = new Gio.Cancellable();
    dialog.connect('destroy', () => request.cancel());
    Gio.bus_get(Gio.BusType.SYSTEM, request, (_source, result) => {
        let bus;
        try {
            bus = Gio.bus_get_finish(result);
        } catch {
            return;
        }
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

    const processor = /^model name\s*:\s*(.+)$/m.exec(readSystemFile('/proc/cpuinfo'))?.[1];
    const memoryKiB = Number(/^MemTotal:\s*(\d+)/m.exec(readSystemFile('/proc/meminfo'))?.[1]);
    const os = GLib.get_os_info('PRETTY_NAME') || GLib.get_os_info('NAME');
    const rows = [
        ['OS', os],
        ['Processor', processor],
        ['Memory', memoryKiB > 0 ? GLib.format_size_full(memoryKiB * 1024, GLib.FormatSizeFlags.IEC_UNITS) : null],
        ['Desktop', `GNOME ${PACKAGE_VERSION}`],
        ['NotchFolk', version],
    ];
    const specs = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-about-specs'});
    content.add_child(specs);
    for (const [name, value] of rows) {
        if (!value)
            continue;
        const row = new St.BoxLayout({style_class: 'notchfolk-about-row'});
        const label = new St.Label({text: name, style_class: 'notchfolk-about-key'});
        const detail = new St.Label({text: String(value), x_expand: true});
        detail.clutter_text.set_line_wrap(true);
        row.add_child(label);
        row.add_child(detail);
        specs.add_child(row);
    }

    const settings = GLib.find_program_in_path('gnome-control-center');
    if (settings) {
        const more = new St.Button({...center, label: 'More Info…', can_focus: true,
            style_class: 'notchfolk-about-more'});
        more.connect('clicked', () => {
            dialog.close();
            try {
                Gio.Subprocess.new([settings, 'system', 'about'], Gio.SubprocessFlags.NONE);
            } catch {
                Main.notifyError('About This System', 'Could not open System Settings.');
            }
        });
        content.add_child(more);
    }
    content.add_child(new St.Label({text: '© 2026 Galyarder Labs', style_class: 'notchfolk-about-copyright'}));
    return dialog;
}
