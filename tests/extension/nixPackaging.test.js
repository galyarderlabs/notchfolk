// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const exists = path => existsSync(resolve(root, path));

test('the flake exposes local Notchfolk packages and both module outputs with locked inputs', () => {
    for (const path of ['flake.nix', 'flake.lock', 'nix/package.nix', 'nix/module.nix', 'nix/home-manager.nix', 'NIXOS.md'])
        assert.ok(exists(path), `${path} is missing`);
    const flake = read('flake.nix');
    assert.match(flake, /description = "Notchfolk/);
    assert.match(flake, /packages\.\$\{system\} = \{[\s\S]*notchfolk = notchfolkPackage;[\s\S]*default = notchfolkPackage;/);
    assert.match(flake, /nixosModules\.notchfolk = self\.nixosModules\.default;/);
    assert.match(flake, /homeManagerModules\.notchfolk = self\.homeManagerModules\.default;/);
    assert.match(flake, /src = \.\/\.;/);
    assert.match(flake, /programs\.notchfolk\.package = lib\.mkDefault self\.packages\.\$\{pkgs\.stdenv\.hostPlatform\.system\}\.default;/g);
    const lock = JSON.parse(read('flake.lock'));
    for (const name of ['nixpkgs', 'home-manager']) {
        assert.match(lock.nodes[name].locked.rev, /^[0-9a-f]{40}$/);
        assert.match(lock.nodes[name].locked.narHash, /^sha256-/);
    }
    assert.equal(lock.nodes.root.inputs['home-manager'], 'home-manager');
    assert.equal(lock.nodes.root.inputs.nixpkgs, 'nixpkgs');
});

test('the package builds and installs every Notchfolk runtime and local integration', () => {
    const pkg = read('nix/package.nix');
    assert.match(pkg, /pname = "notchfolk";/);
    for (const crate of ['notchfolk-daemon', 'notchfolk-shelf', 'notchfolk-terminal', 'notchfolk-whisper'])
        assert.ok(pkg.includes(`-p ${crate}`), `${crate} is not built`);
    for (const binary of ['notchfolkd', 'notchfolk-shelf', 'notchfolk-terminal', 'notchfolk-whisper'])
        assert.ok(pkg.includes(`target/release/${binary}`), `${binary} is not installed`);
    const buildInputs = /buildInputs = \[([\s\S]*?)\];/.exec(pkg)?.[1] ?? '';
    for (const input of ['gtk4', 'libadwaita', 'vte-gtk4', 'udev', 'dbus', 'vulkan-headers', 'vulkan-loader'])
        assert.match(buildInputs, new RegExp(`\\b${input}\\b`), `${input} is missing from buildInputs`);
    assert.ok(pkg.includes('uuid=io.galyarderlabs.notchfolk'));
    assert.match(pkg, /install -Dm644 -t \$out\/share\/gsettings-schemas "\$ext"\/schemas\/\*\.gschema\.xml/);
    assert.match(pkg, /glib-compile-schemas \$out\/share\/gsettings-schemas/);
    assert.match(pkg, /scriptPath=\$\{lib\.makeBinPath \[[^\]]*systemd[^\]]*\]\}/);
    for (const script of ['notchfolk-setup-voice', 'notchfolk-setup-mcp', 'notchfolk-mcp', 'notchfolk-mcp-keygen',
        'notchfolk-mcp-tunnel', 'notchfolk-charge-limit', 'notchfolk-migrate-from-isle'])
        assert.ok(pkg.includes(script), `${script} is not installed`);
    assert.match(pkg, /cp -r mcp\/\. "\$out\/lib\/notchfolk\/mcp\/"/);
    assert.ok(pkg.includes('$out/share/notchfolk/mcp/requirements.txt'));
    for (const service of ['io.galyarderlabs.notchfolk.Daemon.service', 'io.galyarderlabs.notchfolk.ShelfWindow.service',
        'notchfolkd.service', 'notchfolk-mcp.service'])
        assert.ok(pkg.includes(service), `${service} is not installed`);
    assert.ok(pkg.includes('io.galyarderlabs.notchfolk.Terminal.desktop'));
    assert.ok(pkg.includes('notchfolk-terminal-symbolic.svg'));
    assert.match(pkg, /if \[ -f NIXOS\.md \]; then\s+install -Dm644 NIXOS\.md \$out\/share\/doc\/notchfolk\/NIXOS\.md;\s+fi/);
    assert.doesNotMatch(pkg, /install -Dm644 -t \$out\/share\/doc\/notchfolk README\.md CHANGELOG\.md LICENSE NIXOS\.md/);
    assert.match(pkg, /wrapGApp \$out\/bin\/notchfolk-shelf/);
    assert.match(pkg, /wrapGApp \$out\/bin\/notchfolk-terminal \\\n\s+--prefix PATH : \$\{lib\.makeBinPath \[tmux\]\}/);
    assert.doesNotMatch(pkg, /wrapProgram \$out\/bin\/notchfolk-terminal/);
    assert.doesNotMatch(pkg, /pname = "isle"|isle@zickrian|github\.com\/zickrian\/isle/);
});

test('both modules use Notchfolk identifiers, a pinned release, and declarative dconf settings', () => {
    for (const path of ['nix/module.nix', 'nix/home-manager.nix']) {
        const module = read(path);
        assert.ok(module.includes('config.programs.notchfolk'), path);
        assert.ok(module.includes('uuid = "io.galyarderlabs.notchfolk"'), path);
        assert.ok(module.includes('owner = "galyarderlabs"'), path);
        assert.ok(module.includes('repo = "notchfolk"'), path);
        assert.ok(module.includes('rev = cfg.rev'), path);
        assert.ok(module.includes('default = "1.9.0"'), path);
        assert.ok(module.includes('default = "3e20143833fe3c038da3ab80e4c5c7217107e804"'), path);
        assert.ok(module.includes('default = "sha256-smzQ05nT5EzOWcJSad5rVZbazFSgtr/0Jvo41XC0UDs="'), path);
        assert.ok(module.includes('org/gnome/shell/extensions/notchfolk'), path);
        assert.doesNotMatch(module, /programs\.isle|isle@zickrian|owner = "zickrian"|repo = "isle"|extensions\/isle/);
    }
    const nixos = read('nix/module.nix');
    assert.match(nixos, /services\.dbus\.packages = \[ cfg\.package \];/);
    assert.match(nixos, /systemd\.packages = \[ cfg\.package \];/);
    assert.match(nixos, /programs\.dconf = \{[\s\S]*profiles\.user\.databases = \[/);
    assert.match(nixos, /"org\/gnome\/shell"\.enabled-extensions = \[ uuid \];/);
    const home = read('nix/home-manager.nix');
    assert.match(home, /home\.packages = \[ cfg\.package \];/);
    assert.match(home, /xdg\.dataFile = \{[\s\S]*gnome-shell\/extensions\/\$\{uuid\}/);
    assert.match(home, /home\.activation\.notchfolkSettings/);
    assert.match(home, /dconf read/);
    assert.match(home, /if \[ -z /);
    assert.match(home, /dconf write/);
    assert.match(home, /lib\.hm\.gvariant\.mkValue/);
    assert.doesNotMatch(home, /dconf\.settings/, 'Home Manager settings must be defaults, not authoritative dconf load writes');
    assert.match(home, /systemd\.user\.services\.notchfolkd = \{/);
    assert.doesNotMatch(home, /enabled-extensions/, 'Home Manager must not replace a user’s other enabled extensions');
});

test('MCP scripts find package-relative files while preferring existing user data', () => {
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-nix-scripts-'));
    try {
        const pkg = join(dir, 'pkg');
        const data = join(dir, 'data');
        mkdirSync(join(pkg, 'bin'), {recursive: true});
        mkdirSync(join(pkg, 'lib/notchfolk/mcp'), {recursive: true});
        mkdirSync(join(pkg, 'share/notchfolk/mcp'), {recursive: true});
        mkdirSync(join(data, 'notchfolk/mcp-venv/bin'), {recursive: true});
        for (const script of ['notchfolk-mcp', 'setup-mcp.sh']) {
            const target = join(pkg, 'bin', script);
            writeFileSync(target, read(`scripts/${script}`));
            chmodSync(target, 0o755);
        }
        writeFileSync(join(pkg, 'lib/notchfolk/mcp/server.py'), '# package server\n');
        writeFileSync(join(pkg, 'share/notchfolk/mcp/requirements.txt'), 'fastmcp>=4,<5\n');
        const log = join(dir, 'log');
        const fakePython = join(dir, 'python');
        writeFileSync(fakePython, `#!/usr/bin/env bash
printf '%s\\n' "$*" >> '${log}'
if [ "\${1:-}" = -m ] && [ "\${2:-}" = venv ]; then
    mkdir -p "$3/bin"
    cp '${fakePython}' "$3/bin/python"
fi
for arg in "$@"; do
    case "$arg" in *requirements.txt) [ -f "$arg" ] || exit 9 ;; esac
done
`);
        chmodSync(fakePython, 0o755);
        writeFileSync(join(data, 'notchfolk/mcp-venv/bin/python'), `#!/usr/bin/env bash
printf '%s\\n' "$*" >> '${log}'
`);
        chmodSync(join(data, 'notchfolk/mcp-venv/bin/python'), 0o755);
        const env = {...process.env, XDG_DATA_HOME: data, PYTHON: fakePython};
        const mcp = spawnSync('bash', [join(pkg, 'bin/notchfolk-mcp')], {encoding: 'utf8', env});
        assert.equal(mcp.status, 0, mcp.stderr);
        assert.match(readFileSync(log, 'utf8'), new RegExp(`${pkg}/lib/notchfolk/mcp/server.py`));
        const setup = spawnSync('bash', [join(pkg, 'bin/setup-mcp.sh')], {encoding: 'utf8', env});
        assert.equal(setup.status, 0, setup.stderr || setup.stdout);
        assert.match(readFileSync(log, 'utf8'), new RegExp(`${pkg}/share/notchfolk/mcp/requirements.txt`));
        mkdirSync(join(data, 'notchfolk/mcp'), {recursive: true});
        writeFileSync(join(data, 'notchfolk/mcp/server.py'), '# user server\n');
        const user = spawnSync('bash', [join(pkg, 'bin/notchfolk-mcp')], {encoding: 'utf8', env});
        assert.equal(user.status, 0, user.stderr);
        assert.match(readFileSync(log, 'utf8'), new RegExp(`${data}/notchfolk/mcp/server.py`));
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});

test('NixOS documentation covers installation, modules, updating, and removal with Notchfolk links', () => {
    const doc = read('NIXOS.md');
    for (const text of ['nix build .#notchfolk', 'nixosModules', 'homeManagerModules', 'programs.notchfolk',
        'io.galyarderlabs.notchfolk', 'org/gnome/shell/extensions/notchfolk', 'nixos-rebuild', 'home-manager'])
        assert.ok(doc.includes(text), `NIXOS.md lacks ${text}`);
    assert.match(doc, /remov|uninstall|recovery/i);
    assert.doesNotMatch(doc, /programs\.isle|github:zickrian\/isle|isle@zickrian|org\/gnome\/shell\/extensions\/isle/);
    assert.match(read('README.md'), /\]\(NIXOS\.md\)|\]\(docs\/NIXOS\.md\)/);
    assert.match(read('docs/install.md'), /\.\.\/NIXOS\.md|NIXOS\.md/);
});
