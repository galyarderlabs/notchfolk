// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {
    existsSync,
    lstatSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readlinkSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const exists = path => existsSync(resolve(root, path));
const installer = read('install.sh');
const appearance = read('gnome-extension/appearance/apply.sh');
const systemDestination = shellFunction(appearance, 'appearance_system_destination');
const uninstaller = read('uninstall.sh');

function shellFunction(source, name) {
    const start = source.indexOf(`${name}() {`);
    assert.notEqual(start, -1, `missing shell function: ${name}`);
    const end = source.indexOf('\n}', start);
    assert.notEqual(end, -1, `unclosed shell function: ${name}`);
    return source.slice(start, end + 2);
}

test('the extension carries the complete distributable appearance bundle', () => {
    for (const path of [
        'gnome-extension/appearance/themes/MacTahoe-Dark/gnome-shell/gnome-shell.css',
        'gnome-extension/appearance/themes/MacTahoe-Light/gnome-shell/gnome-shell.css',
        'gnome-extension/appearance/themes/MacTahoe-Dark/gtk-4.0/gtk.css',
        'gnome-extension/appearance/themes/MacTahoe-Light/gtk-4.0/gtk.css',
        'gnome-extension/appearance/icons/MacTahoe-dark/index.theme',
        'gnome-extension/appearance/icons/MacTahoe-light/index.theme',
        'gnome-extension/appearance/icons/MacTahoe-dark/cursors',
        'gnome-extension/appearance/icons/MacTahoe-light/cursors',
        'gnome-extension/appearance/fonts/InterVariable.ttf',
        'gnome-extension/appearance/fonts/JetBrainsMono[wght].ttf',
        'gnome-extension/appearance/licenses/MacTahoe-gtk-COPYING',
        'gnome-extension/appearance/licenses/MacTahoe-icon-COPYING',
        'gnome-extension/appearance/licenses/Inter-OFL.txt',
        'gnome-extension/appearance/licenses/JetBrainsMono-OFL.txt',
        'gnome-extension/appearance/SHA256SUMS',
        'gnome-extension/appearance/sources.json',
    ])
        assert.ok(exists(path), `${path} is missing from the extension bundle`);

    const sources = JSON.parse(read('gnome-extension/appearance/sources.json'));
    assert.equal(sources.gtk.upstream, 'https://github.com/vinceliuice/MacTahoe-gtk-theme');
    assert.equal(sources.gtk.license, 'MIT');
    assert.equal(sources.icons.upstream, 'https://github.com/vinceliuice/MacTahoe-icon-theme');
    assert.equal(sources.icons.license, 'GPL-3.0');
    assert.equal(sources.fonts.inter.license, 'OFL-1.1');
    assert.equal(sources.fonts.jetbrainsMono.license, 'OFL-1.1');
    assert.equal(sources.appleFontsAndSymbolsIncluded, false);
});

test('the installer links bundled assets without replacing existing themes', () => {
    const fn = shellFunction(appearance, 'install_bundled_appearance');
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-appearance-install-'));
    try {
        const home = join(dir, 'home');
        const data = join(dir, 'data');
        const dest = join(dir, 'extension');
        for (const [group, names] of Object.entries({
            themes: ['MacTahoe-Dark', 'MacTahoe-Light'],
            icons: ['MacTahoe-dark', 'MacTahoe-light'],
        })) {
            for (const name of names)
                mkdirSync(join(dest, 'appearance', group, name), {recursive: true});
        }
        mkdirSync(join(dest, 'appearance', 'fonts'), {recursive: true});
        for (const name of ['InterVariable.ttf', 'JetBrainsMono[wght].ttf'])
            writeFileSync(join(dest, 'appearance', 'fonts', name), name);

        const existing = join(home, '.themes', 'MacTahoe-Dark');
        mkdirSync(existing, {recursive: true});
        writeFileSync(join(existing, 'keep'), 'existing theme');
        const log = join(dir, 'gsettings.log');
        const script = `
            set -euo pipefail
            HOME=${JSON.stringify(home)}
            DATA=${JSON.stringify(data)}
            DEST=${JSON.stringify(dest)}
            LOG=${JSON.stringify(log)}
            fc-cache() { :; }
            ${systemDestination}
            ${fn}
            install_bundled_appearance
            install_bundled_appearance
        `;
        const result = spawnSync('bash', ['-c', script], {encoding: 'utf8'});
        assert.equal(result.status, 0, result.stderr);
        assert.equal(readFileSync(join(existing, 'keep'), 'utf8'), 'existing theme');

        const expected = [
            [join(home, '.themes', 'MacTahoe-Light'), join(dest, 'appearance', 'themes', 'MacTahoe-Light')],
            [join(data, 'icons', 'MacTahoe-dark'), join(dest, 'appearance', 'icons', 'MacTahoe-dark')],
            [join(data, 'icons', 'MacTahoe-light'), join(dest, 'appearance', 'icons', 'MacTahoe-light')],
            [join(data, 'fonts', 'notchfolk', 'InterVariable.ttf'), join(dest, 'appearance', 'fonts', 'InterVariable.ttf')],
            [join(data, 'fonts', 'notchfolk', 'JetBrainsMono[wght].ttf'), join(dest, 'appearance', 'fonts', 'JetBrainsMono[wght].ttf')],
        ];
        for (const [link, target] of expected) {
            assert.ok(lstatSync(link).isSymbolicLink(), `${link} is not a symlink`);
            assert.equal(readlinkSync(link), target);
        }
        assert.ok(!lstatSync(existing).isSymbolicLink(), 'an existing theme was replaced');
        const recorded = readFileSync(join(data, 'notchfolk', 'appearance-links'), 'utf8').trim().split('\n');
        assert.equal(new Set(recorded).size, recorded.length, 're-running install duplicates link records');
        assert.ok(!recorded.includes(existing), 'an existing theme was recorded as installer-owned');
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});

test('fresh install applies the appearance preset inside the existing first-install block', () => {
    const fn = shellFunction(appearance, 'apply_appearance_preset');
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-appearance-preset-'));
    try {
        const log = join(dir, 'gsettings.log');
        const script = `
            set -euo pipefail
            HOME=${JSON.stringify(join(dir, 'home'))}
            XDG_DATA_HOME=${JSON.stringify(join(dir, 'data'))}
            DEST=${JSON.stringify(join(dir, 'extension'))}
            LOG=${JSON.stringify(log)}
            gsettings() { printf '<%s>' "$@" >> "$LOG"; printf '\\n' >> "$LOG"; }
            ${fn}
            apply_appearance_preset
        `;
        const result = spawnSync('bash', ['-c', script], {encoding: 'utf8'});
        assert.equal(result.status, 0, result.stderr);
        const commands = readFileSync(log, 'utf8');
        for (const expected of [
            '<set><org.gnome.desktop.interface><color-scheme><prefer-dark>',
            '<set><org.gnome.desktop.interface><gtk-theme><MacTahoe-Dark>',
            '<set><org.gnome.desktop.interface><icon-theme><MacTahoe-dark>',
            '<set><org.gnome.desktop.interface><cursor-theme><MacTahoe-dark>',
            '<set><org.gnome.desktop.interface><font-name><Inter 11>',
            '<set><org.gnome.desktop.interface><monospace-font-name><JetBrains Mono 10>',
            '<set><org.gnome.desktop.wm.preferences><button-layout><close,minimize,maximize:>',
            '<set><org.gnome.shell.extensions.notchfolk><island-theme><crystal>',
            '<set><org.gnome.shell.extensions.notchfolk><island-shape><pill>',
            '<set><org.gnome.shell.extensions.notchfolk><dock-look><crystal>',
            '<set><org.gnome.shell.extensions.notchfolk.macos-control-center><dark-gtk-theme><MacTahoe-Dark>',
            '<set><org.gnome.shell.extensions.notchfolk.macos-control-center><light-icon-theme><MacTahoe-light>',
            '<set><org.gnome.shell.extensions.notchfolk.macos-control-center><dark-font><Inter 11>',
        ])
            assert.ok(commands.includes(expected), `missing preset command: ${expected}`);

        const start = installer.indexOf('step "Setting up the top bar"');
        assert.notEqual(start, -1);
        const end = installer.indexOf('\nfi', start);
        assert.notEqual(end, -1);
        assert.match(installer.slice(start, end), /apply_appearance_preset/);
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});

test('Appearance Settings and the runtime controller expose the bundle switch and fonts', () => {
    const schema = read('gnome-extension/schemas/org.gnome.shell.extensions.notchfolk.macos-control-center.gschema.xml');
    const prefs = read('gnome-extension/desktop/control-center/prefs.js');
    const controller = read('gnome-extension/desktop/control-center/appearance.js');
    for (const key of [
        'appearance-enabled',
        'light-font',
        'dark-font',
        'light-monospace-font',
        'dark-monospace-font',
    ]) {
        assert.match(schema, new RegExp(`<key name="${key}"`), `${key} is missing from the schema`);
        assert.ok(prefs.includes(`'${key}'`), `${key} is missing from Settings`);
        assert.ok(controller.includes(`'${key}'`), `${key} is missing from the runtime controller`);
    }
    assert.match(controller, /font-name/);
    assert.match(controller, /monospace-font-name/);
    assert.match(controller, /document-font-name/);
    assert.match(prefs, /Appearance controls unavailable/);
});

test('uninstall removes only symlinks owned by the appearance bundle', () => {
    const fn = shellFunction(uninstaller, 'remove_bundled_appearance_links');
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-appearance-uninstall-'));
    try {
        const data = join(dir, 'data');
        const home = join(dir, 'home');
        const target = join(dir, 'target');
        const link = join(home, '.themes', 'MacTahoe-Dark');
        const keep = join(home, '.themes', 'KeepTheme');
        mkdirSync(target, {recursive: true});
        mkdirSync(dirname(link), {recursive: true});
        mkdirSync(keep, {recursive: true});
        mkdirSync(join(data, 'notchfolk'), {recursive: true});
        symlinkSync(target, link);
        writeFileSync(join(keep, 'keep'), 'do not delete');
        writeFileSync(join(data, 'notchfolk', 'appearance-links'), `${link}\n${keep}\n`);
        const script = `
            set -euo pipefail
            HOME=${JSON.stringify(home)}
            DATA=${JSON.stringify(data)}
            ${fn}
            remove_bundled_appearance_links
        `;
        const result = spawnSync('bash', ['-c', script], {encoding: 'utf8'});
        assert.equal(result.status, 0, result.stderr);
        assert.equal(existsSync(link), false, 'the bundle symlink was not removed');
        assert.equal(readFileSync(join(keep, 'keep'), 'utf8'), 'do not delete');
        assert.equal(existsSync(join(data, 'notchfolk', 'appearance-links')), false);
        assert.match(uninstaller, /^remove_bundled_appearance_links$/m);
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});
