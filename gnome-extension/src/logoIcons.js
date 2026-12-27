// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const DEFAULT_ICON = 'start-here-symbolic';
const LOCAL_PREFIX = 'local:';
const BUILTIN = new Map([
    ['theme', ['System icon', null]],
    ['notchfolk', ['Notchfolk', 'notchfolk-logo.png']],
    ['debian', ['Debian', 'icons/notchfolk-debian-logo.svg']],
]);

const localFolder = () => Gio.File.new_for_path(GLib.build_filenamev([
    GLib.get_user_data_dir(), 'notchfolk', 'logo-presets',
]));

const legacyFolder = () => Gio.File.new_for_path(GLib.build_filenamev([
    GLib.get_user_data_dir(), 'gnome-shell', 'extensions', 'logomenu@aryan_k', 'Resources',
]));

function svgNames(folder) {
    let files;
    try {
        files = folder.enumerate_children('standard::name,standard::type',
            Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
    } catch (error) {
        if (error.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.NOT_FOUND) ||
            error.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.PERMISSION_DENIED))
            return [];
        throw error;
    }
    try {
        const names = [];
        for (let info = files.next_file(null); info; info = files.next_file(null)) {
            if (info.get_file_type() === Gio.FileType.REGULAR && /^[a-z0-9_-]+\.svg$/i.test(info.get_name()))
                names.push(info.get_name());
        }
        return names;
    } finally {
        files.close(null);
    }
}

function legacyLabel(name) {
    const label = name.replace(/\.svg$/i, '').replace(/[-_]logo(?=-|$)/i, '');
    const symbolic = label.endsWith('-symbolic');
    const words = label.replace(/-symbolic$/, '').split(/[-_]/);
    const brand = {arch: 'Arch Linux', gnome: 'GNOME', nixos: 'NixOS', pop: 'Pop!', bsd: 'BSD',
        freebsd: 'FreeBSD', openbsd: 'OpenBSD', netbsd: 'NetBSD', opensuse: 'openSUSE', ublue: 'uBlue'};
    const title = words.map(word => brand[word] ?? word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    return symbolic ? `${title} (symbolic)` : title;
}

export function logoChoices() {
    const builtIn = [...BUILTIN].map(([id, [label]]) => [id, label]);
    const local = [...new Set([...svgNames(localFolder()), ...svgNames(legacyFolder())])]
        .filter(name => name !== 'debian-logo.svg')
        .map(name => [LOCAL_PREFIX + name, legacyLabel(name)])
        .sort((a, b) => a[1].localeCompare(b[1]));
    return [...builtIn, ...local];
}

export function keepLogoPresets() {
    const source = legacyFolder();
    const names = svgNames(source);
    if (!names.length)
        return;
    const target = localFolder();
    GLib.mkdir_with_parents(target.get_path(), 0o755);
    for (const name of names) {
        try {
            source.get_child(name).copy(target.get_child(name), Gio.FileCopyFlags.NOFOLLOW_SYMLINKS, null, null);
        } catch (error) {
            if (!error.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.EXISTS))
                throw error;
        }
    }
}

function fileIcon(file) {
    const path = file?.get_path();
    if (!path || !GLib.file_test(path, GLib.FileTest.IS_REGULAR))
        return null;
    const [format] = GdkPixbuf.Pixbuf.get_file_info(path);
    return format ? new Gio.FileIcon({file}) : null;
}

export function menuLogoIcon(settings, extensionDir) {
    const customPath = settings.get_string('top-bar-logo-path');
    if (settings.get_boolean('top-bar-logo-custom') && customPath) {
        const custom = fileIcon(Gio.File.new_for_path(customPath));
        if (custom)
            return custom;
    }

    const id = settings.get_string('top-bar-logo-preset');
    const builtin = BUILTIN.get(id)?.[1];
    if (builtin) {
        const icon = fileIcon(extensionDir.resolve_relative_path(builtin));
        if (icon)
            return icon;
    }
    if (id.startsWith(LOCAL_PREFIX)) {
        const name = id.slice(LOCAL_PREFIX.length);
        if (/^[a-z0-9_-]+\.svg$/i.test(name)) {
            const icon = fileIcon(localFolder().get_child(name)) ?? fileIcon(legacyFolder().get_child(name));
            if (icon)
                return icon;
        }
    }
    return new Gio.ThemedIcon({name: DEFAULT_ICON});
}
