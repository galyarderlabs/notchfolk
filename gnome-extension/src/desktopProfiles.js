// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {OTHER_DOCKS} from './dockRules.js';

export const DESKTOP_PROFILES = {
    dock: {
        label: 'Dock',
        legacy: 'glidedock@bquangthien25.github.io',
        version: 3,
        schema: 'org.gnome.shell.extensions.glidedock',
        settingsPath: 'glidedock',
        switchKey: 'dock',
        files: ['lib', 'helper', 'icons', 'locale', 'prefs.js', 'stylesheet.css', 'LICENSE'],
    },
    controlCenter: {
        label: 'Control Center',
        legacy: 'macos-control-center@keyunge.dev',
        version: 10,
        schema: 'org.gnome.shell.extensions.macos-control-center',
        settingsPath: 'macos-control-center',
        switchKey: 'desktop-control-center',
        files: ['appearance.js', 'blur.js', 'controlCenterPanel.js', 'dockGlass.js', 'extension.js',
            'glass.js', 'glassSurface.js', 'icons.js', 'logging.js', 'monitor.js', 'prefs.js', 'shortcuts.js',
            'spotlight.js', 'lg', 'shaders', 'icons', 'icons-sfsymbols', 'locale', 'stylesheet.css', 'LICENSE'],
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

export function alignImportedStatusArea(dir) {
    const entry = dir.get_child('extension.js');
    const original = read(entry);
    const aligned = original
        .replace("            container('focused-app'),", '            Main.panel.statusArea["notchfolk-app"]?.container,')
        .replace("            container('battery'),\n            container('bluetooth'),",
            '            container(\'battery\'),\n            Main.panel.statusArea["notchfolk-assistant"]?.container,\n            container(\'bluetooth\'),');
    if (aligned !== original)
        write(entry, aligned);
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

export function profileMetadata(profile, dir = profileDir(profile)) {
    const metadata = JSON.parse(read(dir.get_child('metadata.json')));
    return {...metadata, dir, path: dir.get_path(), uuid: `notchfolk-${profile.settingsPath}`};
}

export function profileSettings(dir, id) {
    const source = Gio.SettingsSchemaSource.new_from_directory(dir.get_child('schemas').get_path(), null, false);
    const schema = source.lookup(id, false);
    if (!schema)
        throw new Error(`Missing desktop profile schema ${id}`);
    return new Gio.Settings({settings_schema: schema});
}

/** Existing imports keep their original assets and settings. A fresh install can use the supplied profiles directly. */
export function resolveDesktopProfile(profile, extensionDir) {
    if (hasProfile(profile)) {
        const dir = profileDir(profile);
        return {dir, settings: (id = profile.schema) => profileSettings(dir, id)};
    }
    const dir = extensionDir.get_child('desktop').get_child(profile.settingsPath);
    if (!dir.get_child('metadata.json').query_exists(null))
        return null;
    return {
        dir,
        settings: (id = profile.schema) => profileSettings(extensionDir,
            id.replace('org.gnome.shell.extensions.', 'org.gnome.shell.extensions.notchfolk.')),
    };
}

export function canImportProfile(profile) {
    return !hasProfile(profile) && legacyDir(profile).get_child('metadata.json').query_exists(null);
}

function adaptControlCenter(dir) {
    const entry = dir.get_child('extension.js');
    const original = read(entry);
    if (!original.includes('    #toggleControlCenter() {') || !original.includes("['focused-app', new FocusedAppIndicator({gettext})],"))
        throw new Error('The Control Center entry point differs from the supported version.');
    const updated = original
        .replace(/^ {12}\['focused-app', new FocusedAppIndicator\(\{gettext\}\)\],\r?\n/m, '')
        .replace('        this.#excludeBlurOnlyMenusFromLiquidGlass();\n', '')
        .replace('    #toggleControlCenter() {',
            '    toggleControlCenter() {\n        this.#toggleControlCenter();\n    }\n\n    #toggleControlCenter() {')
        .replace('        group.push(this.#clockActor());',
            '        if (!Main.panel.statusArea["notchfolk-clock"]?.container.visible)\n            group.push(this.#clockActor());');
    write(entry, updated);
    alignImportedStatusArea(dir);

    // The dock's children can already be disposed when its root's destroy signal reaches the glass watcher.
    const glassFile = dir.get_child('dockGlass.js');
    const glass = read(glassFile)
        .replace(/^import /m, "import {isActorValid} from './lg/actors/lifecycle.js';\nimport ")
        .replace('                actor.remove_style_class_name(TRANSPARENT_CLASS);',
            '                if (isActorValid(actor))\n                    actor.remove_style_class_name(TRANSPARENT_CLASS);')
        .replace('                actor.opacity = opacity;',
            '                if (isActorValid(actor))\n                    actor.opacity = opacity;');
    write(glassFile, glass);

    // GObject keeps explicit type names registered after disabling the original extension.
    for (const name of [
        'glass.js', 'monitor.js', 'lg/actors/unpickable.js', 'lg/rendering/backdropGlass.js', 'lg/rendering/relays.js',
    ]) {
        const file = dir.resolve_relative_path(name);
        write(file, read(file).replaceAll("GTypeName: 'MacOsCC_", "GTypeName: 'NotchfolkImportedCC_"));
    }
}

/** Install a private snapshot so the old UUID, code directory and preferences can be left behind. */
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
        copy(metadataFile, stage.get_child('metadata.json'));
        for (const name of profile.files)
            copy(legacy.get_child(name), stage.get_child(name));
        const schemas = stage.get_child('schemas');
        schemas.make_directory(null);
        const defaultPath = `/org/gnome/shell/extensions/${profile.settingsPath}/`;
        const profilePath = `/org/gnome/shell/extensions/notchfolk/imported/${profile.settingsPath}/`;
        const schemaIds = [profile.schema];
        if (profile === DESKTOP_PROFILES.controlCenter) {
            schemaIds.push(`${profile.schema}.glass`);
            adaptControlCenter(stage);
        }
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
