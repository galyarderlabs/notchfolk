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
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const applyPath = resolve(root, 'gnome-extension/appearance/apply.sh');
const applySource = read('gnome-extension/appearance/apply.sh');
const systemDestination = shellFunction(applySource, 'appearance_system_destination');
const controllerSource = read('gnome-extension/desktop/control-center/appearance.js');
const UUID = 'io.galyarderlabs.notchfolk';

function shellFunction(source, name) {
    const start = source.indexOf(`${name}() {`);
    assert.notEqual(start, -1, `missing shell function: ${name}`);
    const end = source.indexOf('\n}', start);
    assert.notEqual(end, -1, `unclosed shell function: ${name}`);
    return source.slice(start, end + 2);
}

function jsMethod(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

function fakeSettings(values) {
    return {
        values: {...values},
        settings_schema: {has_key: key => Object.hasOwn(values, key)},
        get_string(key) { return this.values[key] ?? ''; },
        set_string(key, value) { this.values[key] = value; },
        get_boolean(key) { return this.values[key] ?? false; },
        disconnect() {},
    };
}

function fakeCommand(directory, name, body) {
    const path = join(directory, name);
    writeFileSync(path, `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(path, 0o755);
}

function fixture(dir) {
    const home = join(dir, 'home');
    const data = join(dir, 'data');
    const bin = join(dir, 'bin');
    const log = join(dir, 'commands.log');
    mkdirSync(bin, {recursive: true});
    for (const name of ['gsettings', 'gnome-extensions']) {
        fakeCommand(bin, name, `
            printf '${name}' >> "$LOG"
            printf ' <%s>' "$@" >> "$LOG"
            printf '\\n' >> "$LOG"
            if [ "${name}" = gsettings ]; then
                if [ "$1" = writable ]; then echo true; fi
                if [ "$*" = 'get org.gnome.shell enabled-extensions' ]; then
                    printf '%s\\n' "$EXISTING_EXTENSIONS"
                fi
            fi
            exit 0
        `);
    }
    fakeCommand(bin, 'fc-cache', 'printf \'cache\\n\' >> "$LOG"');
    fakeCommand(bin, 'dconf', 'printf \'%s\\n\' "$DCONF_LIST_OUTPUT"');
    return {
        home,
        data,
        log,
        env: {
            ...process.env,
            HOME: home,
            XDG_DATA_HOME: data,
            DCONF_LIST_OUTPUT: '',
            EXISTING_EXTENSIONS: '@as []',
            LOG: log,
            PATH: `${bin}:${process.env.PATH}`,
        },
    };
}

test('an existing user updating without a marker never replays the preset', () => {
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-update-no-replay-'));
    try {
        const {data, log, env} = fixture(dir);
        mkdirSync(join(data, 'gnome-shell', 'extensions', UUID), {recursive: true});
        env.NOTCHFOLK_DEST = join(dir, 'new-extension');
        const result = spawnSync('bash', [applyPath], {encoding: 'utf8', env});
        assert.equal(result.status, 0, result.stderr);
        assert.ok(existsSync(join(data, 'notchfolk', 'appearance-preset-applied')));
        const commands = existsSync(log) ? readFileSync(log, 'utf8') : '';
        assert.doesNotMatch(commands, /color-scheme/);
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});

test('a system-package login offers setup once without replaying desktop defaults', () => {
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-system-login-'));
    try {
        const {data, log, env} = fixture(dir);
        const system = join(dir, 'system');
        mkdirSync(join(system, 'gnome-shell', 'extensions', UUID), {recursive: true});
        env.XDG_DATA_DIRS = system;
        env.DCONF_LIST_OUTPUT = 'system-key';
        const result = spawnSync('bash', [applyPath], {encoding: 'utf8', env});
        assert.equal(result.status, 0, result.stderr);
        const commands = readFileSync(log, 'utf8');
        assert.match(commands, /gnome-extensions <enable> <io.galyarderlabs.notchfolk>/);
        assert.doesNotMatch(commands, /color-scheme/);
        assert.match(commands, /<set> <org.gnome.shell.extensions.notchfolk> <desktop-setup-pending> <true>/);
        assert.equal(existsSync(join(data, 'notchfolk', 'appearance-preset-applied')), true);
        const second = spawnSync('bash', [applyPath], {encoding: 'utf8', env});
        assert.equal(second.status, 0, second.stderr);
        assert.equal(readFileSync(log, 'utf8').match(/<set> .*<desktop-setup-pending>/g)?.length, 1);
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});


test('a system-package upgrade with Notchfolk already enabled does not offer setup', () => {
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-system-upgrade-'));
    try {
        const {log, env} = fixture(dir);
        env.XDG_DATA_DIRS = join(dir, 'system');
        mkdirSync(join(env.XDG_DATA_DIRS, 'gnome-shell', 'extensions', UUID), {recursive: true});
        env.EXISTING_EXTENSIONS = `['${UUID}']`;
        const result = spawnSync('bash', [applyPath], {encoding: 'utf8', env});
        assert.equal(result.status, 0, result.stderr);
        assert.doesNotMatch(readFileSync(log, 'utf8'), /<desktop-setup-pending>/);
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});

test('system data dirs suppress per-user asset links', () => {
    const fn = shellFunction(applySource, 'install_bundled_appearance');
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-system-links-'));
    try {
        const home = join(dir, 'home');
        const data = join(dir, 'data');
        const system = join(dir, 'system');
        const dest = join(system, 'gnome-shell', 'extensions', UUID);
        mkdirSync(join(dest, 'appearance', 'icons', 'MacTahoe-dark'), {recursive: true});
        const script = `
            set -euo pipefail
            HOME=${JSON.stringify(home)}
            DATA=${JSON.stringify(data)}
            DEST=${JSON.stringify(dest)}
            XDG_DATA_DIRS=${JSON.stringify(system)}
            fc-cache() { :; }
            ${systemDestination}
            ${fn}
            install_bundled_appearance
        `;
        const result = spawnSync('bash', ['-c', script], {encoding: 'utf8'});
        assert.equal(result.status, 0, result.stderr);
        assert.equal(existsSync(join(data, 'icons', 'MacTahoe-dark')), false);
        assert.equal(existsSync(join(data, 'notchfolk', 'appearance-links')), false);
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});

test('an imported Control Center profile keeps its own settings during the preset', () => {
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-imported-preset-'));
    try {
        const {data, log, env} = fixture(dir);
        const dest = join(dir, 'extension');
        mkdirSync(join(dest, 'schemas'), {recursive: true});
        mkdirSync(join(data, 'notchfolk', 'desktop-profiles', 'macos-control-center', 'schemas'), {recursive: true});
        writeFileSync(join(data, 'notchfolk', 'desktop-profiles', 'macos-control-center', 'schemas', 'gschemas.compiled'), 'imported');
        env.NOTCHFOLK_DEST = dest;
        const runner = join(dir, 'run-apply-appearance-preset.sh');
        writeFileSync(runner, `#!/usr/bin/env bash
set -euo pipefail
source "$APPLY_PATH"
apply_appearance_preset
`);
        chmodSync(runner, 0o755);
        const result = spawnSync('bash', [runner], {
            encoding: 'utf8',
            env: {
                ...env,
                APPLY_PATH: applyPath,
                DATA: data,
                DEST: dest,
            },
        });
        assert.equal(result.status, 0, result.stderr);
        const commands = readFileSync(log, 'utf8');
        assert.match(commands, /org.gnome.desktop.interface/);
        assert.doesNotMatch(commands, /org.gnome.shell.extensions.notchfolk.macos-control-center/);
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});

test('destroy does not restore anything after appearance was disabled', () => {
    const destroy = runInNewContext(`({${jsMethod(controllerSource, 'destroy() {')}}).destroy`, {
        Main: {sessionMode: {isLocked: false}},
    });
    const view = {
        _destroyed: false,
        _restoring: false,
        _settings: fakeSettings({'appearance-enabled': false}),
        _signalIds: [],
        _wallpaperSignals: [],
        _setWallpaperTimer() {},
        _modeSignal: 0,
        _interface: null,
        _background: null,
        _shellTheme: null,
        _baseline: {},
        _appliedValues: new Map(),
        _appliedShell: null,
        _shellStylesheetPath: '',
        _applyCurrent() { throw new Error('disabled appearance was restored'); },
        _restoreApplied() { throw new Error('disabled appearance was restored'); },
    };
    assert.doesNotThrow(() => destroy.call(view));
});

test('restore only writes values still owned by the controller', () => {
    const restore = runInNewContext(`({${jsMethod(controllerSource, '_restoreApplied() {')}})._restoreApplied`, {});
    const owned = fakeSettings({'gtk-theme': 'MacTahoe-Dark'});
    const changed = fakeSettings({'gtk-theme': 'UserChoice'});
    const view = {
        _appliedValues: new Map([
            [owned, new Map([['gtk-theme', {applied: 'MacTahoe-Dark', baseline: 'Adwaita'}]])],
            [changed, new Map([['gtk-theme', {applied: 'MacTahoe-Dark', baseline: 'Adwaita'}]])],
        ]),
        _appliedShell: null,
        _restoreShell() {},
        _applyShellTheme() {},
    };
    restore.call(view);
    assert.equal(owned.values['gtk-theme'], 'Adwaita');
    assert.equal(changed.values['gtk-theme'], 'UserChoice');
    assert.equal(view._appliedValues.size, 0);
});

test('User Themes state changes are observed and disconnected', () => {
    assert.match(controllerSource, /extension-state-changed/);
    assert.match(controllerSource, /this\._extensionStateSignal/);
    assert.match(controllerSource, /disconnect\(this\._extensionStateSignal\)/);
});

test('the schema fallback requires gschemas.compiled, not just a directory', () => {
    assert.match(applySource, /\[ -f "\$DEST\/schemas\/gschemas\.compiled" \]/);
});

test('AUR guards the appearance block for older pinned tarballs', () => {
    assert.match(read('packaging/aur/PKGBUILD'), /if \[\[ -d "\$ext\/appearance" \]\]; then/);
});

test('fc-cache runs only when a link was actually created', () => {
    const fn = shellFunction(applySource, 'install_bundled_appearance');
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-fc-cache-once-'));
    try {
        const home = join(dir, 'home');
        const data = join(dir, 'data');
        const dest = join(dir, 'extension');
        const log = join(dir, 'cache.log');
        mkdirSync(join(dest, 'appearance', 'icons', 'MacTahoe-dark'), {recursive: true});
        const script = `
            set -euo pipefail
            HOME=${JSON.stringify(home)}
            DATA=${JSON.stringify(data)}
            DEST=${JSON.stringify(dest)}
            LOG=${JSON.stringify(log)}
            fc-cache() { printf 'cache\\n' >> "$LOG"; }
            ${systemDestination}
            ${fn}
            install_bundled_appearance
            install_bundled_appearance
        `;
        const result = spawnSync('bash', ['-c', script], {encoding: 'utf8'});
        assert.equal(result.status, 0, result.stderr);
        assert.equal(readFileSync(log, 'utf8').trim().split('\n').length, 1);
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});

test('system packages ship and compile non-locking dconf defaults', () => {
    for (const path of ['scripts/package-system.sh', 'packaging/aur/PKGBUILD'])
        assert.ok(read(path).includes('00-notchfolk-appearance'), `${path} lacks the dconf defaults file`);
    for (const path of ['scripts/package-system.sh', 'packaging/aur/notchfolk-bin.install']) {
        const text = read(path);
        assert.ok(text.includes('dconf update'), `${path} does not compile dconf defaults`);
        assert.ok(text.includes('system-db:local'), `${path} does not enable the system dconf database`);
    }
    const defaults = read('gnome-extension/appearance/dconf-defaults');
    assert.match(defaults, /\[org\/gnome\/desktop\/interface\]/);
    assert.match(defaults, /gtk-theme='MacTahoe-Dark'/);
    assert.match(defaults, /\[org\/gnome\/shell\/extensions\/notchfolk\/imported\/macos-control-center\]/);
});

test('the enable fallback also removes Notchfolk from disabled-extensions', () => {
    const fn = shellFunction(applySource, 'enable_notchfolk');
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-enable-disabled-'));
    try {
        const log = join(dir, 'commands.log');
        const script = `
            set -euo pipefail
            LOG=${JSON.stringify(log)}
            gnome-extensions() { return 1; }
            gsettings() {
                printf '<%s>' "$@" >> "$LOG"
                printf '\\n' >> "$LOG"
                if [ "\${1:-}" = get ] && [ "\${3:-}" = disabled-extensions ]; then
                    printf "['io.galyarderlabs.notchfolk']\\n"
                elif [ "\${1:-}" = get ] && [ "\${3:-}" = enabled-extensions ]; then
                    printf '@as []\\n'
                fi
            }
            ${fn}
            enable_notchfolk
        `;
        const result = spawnSync('bash', ['-c', script], {encoding: 'utf8'});
        assert.equal(result.status, 0, result.stderr);
        const commands = readFileSync(log, 'utf8');
        assert.match(commands, /<set><org.gnome.shell><disabled-extensions>/);
        assert.match(commands, /<set><org.gnome.shell><enabled-extensions>/);
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});

test('uninstall finds bundle-owned links even when the record file is lost', () => {
    const fn = shellFunction(read('uninstall.sh'), 'remove_bundled_appearance_links');
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-lost-link-record-'));
    try {
        const home = join(dir, 'home');
        const data = join(dir, 'data');
        const owned = join(home, '.themes', 'MacTahoe-Dark');
        const other = join(home, '.themes', 'OtherTheme');
        const target = join(dir, 'gnome-shell', 'extensions', UUID, 'appearance', 'themes', 'MacTahoe-Dark');
        mkdirSync(dirname(owned), {recursive: true});
        mkdirSync(target, {recursive: true});
        mkdirSync(join(dir, 'other'), {recursive: true});
        symlinkSync(target, owned);
        symlinkSync(join(dir, 'other'), other);
        const script = `
            set -euo pipefail
            HOME=${JSON.stringify(home)}
            DATA=${JSON.stringify(data)}
            UUID=${JSON.stringify(UUID)}
            ${fn}
            remove_bundled_appearance_links
        `;
        const result = spawnSync('bash', ['-c', script], {encoding: 'utf8'});
        assert.equal(result.status, 0, result.stderr);
        assert.equal(existsSync(owned), false, 'the bundle link was left dangling');
        assert.equal(existsSync(other), true, 'an unrelated user link was removed');
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});

test('the autostart desktop entry quotes and escapes the install path', () => {
    assert.match(read('gnome-extension/appearance/notchfolk-appearance.desktop'),
        /Exec="@BINDIR@\/notchfolk-appearance"/);
    assert.match(read('install.sh'), /BINDIR_SED/);
});

test('system packages declare the dconf CLI required by their postinst', () => {
    const packaging = read('scripts/package-system.sh');
    assert.match(packaging, /Depends:.*dconf-cli/, 'Debian Depends must include dconf-cli');
    assert.match(packaging, /Requires: dconf\b/, 'RPM Requires must include dconf');
    assert.match(read('packaging/aur/PKGBUILD'), /'dconf'/, 'AUR depends must include dconf');
});
