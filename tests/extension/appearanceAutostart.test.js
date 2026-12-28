// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {
    chmodSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    statSync,
    writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const applyPath = resolve(root, 'gnome-extension/appearance/apply.sh');

function fakeCommand(directory, name, body) {
    const path = join(directory, name);
    writeFileSync(path, `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(path, 0o755);
}

test('direct bundle application runs once per user and then leaves settings alone', () => {
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-appearance-autostart-'));
    try {
        const home = join(dir, 'home');
        const data = join(dir, 'data');
        const dest = join(dir, 'extension');
        const bin = join(dir, 'bin');
        const log = join(dir, 'commands.log');
        mkdirSync(bin, {recursive: true});
        mkdirSync(join(dest, 'schemas'), {recursive: true});
        mkdirSync(join(dest, 'appearance', 'themes', 'MacTahoe-Dark'), {recursive: true});
        mkdirSync(join(dest, 'appearance', 'icons', 'MacTahoe-dark'), {recursive: true});
        mkdirSync(join(dest, 'appearance', 'fonts'), {recursive: true});
        writeFileSync(join(dest, 'appearance', 'fonts', 'InterVariable.ttf'), 'font');
        fakeCommand(bin, 'gsettings', `
            printf 'gsettings' >> "$LOG"
            printf ' <%s>' "$@" >> "$LOG"
            printf '\\n' >> "$LOG"
        `);
        fakeCommand(bin, 'gnome-extensions', `
            printf 'gnome-extensions' >> "$LOG"
            printf ' <%s>' "$@" >> "$LOG"
            printf '\\n' >> "$LOG"
        `);
        fakeCommand(bin, 'fc-cache', ':');
        fakeCommand(bin, 'dconf', 'printf \'%s\\n\' "$DCONF_LIST_OUTPUT"');
        const env = {
            ...process.env,
            HOME: home,
            XDG_DATA_HOME: data,
            DCONF_LIST_OUTPUT: '',
            NOTCHFOLK_DEST: dest,
            LOG: log,
            PATH: `${bin}:${process.env.PATH}`,
        };
        const first = spawnSync('bash', [applyPath], {encoding: 'utf8', env});
        assert.equal(first.status, 0, first.stderr);
        const marker = join(data, 'notchfolk', 'appearance-preset-applied');
        assert.ok(existsSync(marker), 'the first application did not write its once-per-user marker');
        const once = readFileSync(log, 'utf8');
        assert.match(once, /color-scheme/);
        assert.match(once, /gnome-extensions <enable> <io.galyarderlabs.notchfolk>/);
        assert.ok(existsSync(join(home, '.themes', 'MacTahoe-Dark')));

        const second = spawnSync('bash', [applyPath], {encoding: 'utf8', env});
        assert.equal(second.status, 0, second.stderr);
        assert.equal(readFileSync(log, 'utf8'), once, 'the second login replayed the preset');
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});

test('system packages never create per-user links to the system extension', () => {
    const apply = read('gnome-extension/appearance/apply.sh');
    assert.match(apply, /XDG_DATA_DIRS/,
        'system destinations must be detected through the standard data dirs');
});

test('user and system installers all install the same appearance autostart', () => {
    for (const path of ['install.sh', 'scripts/package-system.sh', 'packaging/aur/PKGBUILD']) {
        const text = read(path);
        assert.ok(text.includes('notchfolk-appearance.desktop'), `${path} lacks the autostart entry`);
        assert.ok(text.includes('notchfolk-appearance'), `${path} lacks the bundle command`);
    }
    for (const path of ['scripts/package-system.sh', 'packaging/aur/PKGBUILD']) {
        const text = read(path);
        assert.ok(text.includes('/etc/xdg/autostart'), `${path} lacks the system autostart directory`);
        assert.ok(text.includes('appearance/themes'), `${path} lacks system theme links`);
        assert.ok(text.includes('appearance/icons'), `${path} lacks system icon links`);
    }
    assert.match(read('uninstall.sh'), /notchfolk-appearance\.desktop/);
});

test('the bundled autostart entry point is executable', () => {
    assert.notEqual(statSync(applyPath).mode & 0o111, 0,
        'apply.sh must be executable when the desktop entry runs it directly');
});
