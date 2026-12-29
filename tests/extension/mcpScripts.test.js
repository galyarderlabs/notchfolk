// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = path => readFileSync(resolve(root, path), 'utf8');

test('MCP scripts find package-relative files while preferring existing user data', () => {
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-mcp-scripts-'));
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
