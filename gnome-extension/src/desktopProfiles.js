// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {OTHER_DOCKS} from './dockRules.js';

export const DESKTOP_PROFILES = {
    dock: {
        label: 'Dock',
        directory: 'dock',
        entry: 'lib/dock.js',
        legacy: 'glidedock@bquangthien25.github.io',
        version: 3,
        schema: 'org.gnome.shell.extensions.glidedock',
        settingsPath: 'glidedock',
        switchKey: 'dock',
    },
    controlCenter: {
        label: 'Control Center',
        directory: 'control-center',
        entry: 'controlCenter.js',
        legacy: 'macos-control-center@keyunge.dev',
        version: 10,
        schema: 'org.gnome.shell.extensions.macos-control-center',
        settingsPath: 'macos-control-center',
        switchKey: 'desktop-control-center',
        assets: ['icons', 'icons-sfsymbols'],
    },
};

export const COMPETING_DOCKS = [DESKTOP_PROFILES.dock.legacy, ...Object.keys(OTHER_DOCKS)];
export const LEGACY_DESKTOP = [DESKTOP_PROFILES.controlCenter.legacy, ...COMPETING_DOCKS, 'logomenu@aryan_k'];

/** Carry over the dock that was visible before both implementations shared one switch. */
export function migrateDockSwitch(settings) {
    if (settings.get_boolean('desktop-glide-dock')) {
        settings.set_boolean('dock', true);
        settings.reset('desktop-glide-dock');
    }
}

const children = (directory, callback) => {
    const files = directory.enumerate_children('standard::name,standard::type', Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
    try {
        for (let entry = files.next_file(null); entry; entry = files.next_file(null))
            callback(entry.get_name(), entry.get_file_type());
    } finally {
        files.close(null);
    }
};

function copy(source, target) {
    switch (source.query_file_type(Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null)) {
    case Gio.FileType.DIRECTORY:
        target.make_directory(null);
        children(source, name => copy(source.get_child(name), target.get_child(name)));
        break;
    case Gio.FileType.REGULAR:
        source.copy(target, Gio.FileCopyFlags.NOFOLLOW_SYMLINKS, null, null);
        break;
    }
}

function removeStage(file) {
    if (file.query_file_type(Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null) === Gio.FileType.DIRECTORY)
        children(file, name => removeStage(file.get_child(name)));
    file.delete(null);
}

function read(file) {
    const [, contents] = file.load_contents(null);
    return new TextDecoder().decode(contents);
}

function write(file, contents) {
    file.replace_contents(new TextEncoder().encode(contents), null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
}

export function profileDir(profile) {
    return Gio.File.new_for_path(GLib.build_filenamev([
        GLib.get_user_data_dir(), 'notchfolk', 'desktop-profiles', profile.settingsPath,
    ]));
}

function legacyDir(profile) {
    return Gio.File.new_for_path(GLib.build_filenamev([
        GLib.get_user_data_dir(), 'gnome-shell', 'extensions', profile.legacy,
    ]));
}

export function hasProfile(profile) {
    return profileDir(profile).resolve_relative_path('schemas/gschemas.compiled').query_exists(null);
}

export function profileSettings(dir, id) {
    const schemaDir = dir.get_child('schemas');
    if (schemaDir.get_child('gschemas.compiled').query_exists(null)) {
        const source = Gio.SettingsSchemaSource.new_from_directory(schemaDir.get_path(), null, false);
        const schema = source.lookup(id, false);
        if (!schema)
            throw new Error(`Missing desktop profile schema ${id}`);
        return new Gio.Settings({settings_schema: schema});
    }

    // System packages compile schemas into the default system source instead of
    // keeping a compiled file inside the extension directory.
    const schema = Gio.SettingsSchemaSource.get_default()?.lookup(id, true);
    if (!schema)
        throw new Error(`Missing desktop profile schema ${id}`);
    return new Gio.Settings({settings_schema: schema});
}

/** Use Notchfolk's modules with imported settings and icon files when present. */
export function resolveDesktopProfile(profile, extensionDir) {
    const dir = extensionDir.get_child('desktop').get_child(profile.directory);
    const entry = dir.resolve_relative_path(profile.entry);
    if (!entry.query_exists(null))
        return null;
    if (hasProfile(profile)) {
        const imported = profileDir(profile);
        return {dir, entry, imported, settings: (id = profile.schema) => profileSettings(imported, id)};
    }
    return {
        dir, entry,
        settings: (id = profile.schema) => profileSettings(extensionDir,
            id.replace('org.gnome.shell.extensions.', 'org.gnome.shell.extensions.notchfolk.')),
    };
}

export function canImportProfile(profile) {
    return !hasProfile(profile) && legacyDir(profile).get_child('metadata.json').query_exists(null);
}

/** Import the settings and local artwork used by Notchfolk's desktop modules. */
export function importDesktopProfile(profile) {
    if (hasProfile(profile))
        return;
    const legacy = legacyDir(profile);
    const metadataFile = legacy.get_child('metadata.json');
    const metadata = JSON.parse(read(metadataFile));
    if (metadata.uuid !== profile.legacy || metadata.version !== profile.version)
        throw new Error(`This import expects ${profile.label} version ${profile.version}.`);

    const target = profileDir(profile);
    const parent = target.get_parent().get_path();
    GLib.mkdir_with_parents(parent, 0o700);
    const stage = target.get_parent().get_child(`.import-${GLib.uuid_string_random()}`);
    stage.make_directory(null);
    try {
        for (const name of profile.assets ?? [])
            copy(legacy.get_child(name), stage.get_child(name));
        const schemas = stage.get_child('schemas');
        schemas.make_directory(null);
        const defaultPath = `/org/gnome/shell/extensions/${profile.settingsPath}/`;
        const profilePath = `/org/gnome/shell/extensions/notchfolk/imported/${profile.settingsPath}/`;
        const schemaIds = [profile.schema];
        if (profile === DESKTOP_PROFILES.controlCenter)
            schemaIds.push(`${profile.schema}.glass`);
        for (const id of schemaIds) {
            const name = `${id}.gschema.xml`;
            const schema = read(legacy.resolve_relative_path(`schemas/${name}`));
            if (!schema.includes(defaultPath))
                throw new Error(`Unsupported settings path in ${name}`);
            write(schemas.get_child(name), schema.replaceAll(defaultPath, profilePath));
        }
        const compiler = Gio.Subprocess.new(['glib-compile-schemas', '--strict', schemas.get_path()],
            Gio.SubprocessFlags.STDERR_PIPE);
        const [, , stderr] = compiler.communicate_utf8(null, null);
        if (!compiler.get_successful())
            throw new Error(stderr || 'Could not compile profile settings.');

        for (const id of schemaIds) {
            const old = profileSettings(legacy, id);
            const imported = profileSettings(stage, id);
            imported.delay();
            for (const key of imported.settings_schema.list_keys()) {
                const value = old.get_user_value(key);
                if (value !== null && imported.get_user_value(key) === null)
                    imported.set_value(key, value);
            }
            imported.apply();
        }
        stage.move(target, Gio.FileCopyFlags.NONE, null, null);
        Gio.Settings.sync();
    } finally {
        if (stage.query_exists(null))
            removeStage(stage);
    }
}
