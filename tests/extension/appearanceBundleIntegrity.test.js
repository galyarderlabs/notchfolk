// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const bundle = resolve(root, 'gnome-extension/appearance');

test('the base MacTahoe icon theme required by dark and light is bundled', () => {
    assert.ok(existsSync(resolve(bundle, 'icons/MacTahoe/index.theme')),
        'icons/MacTahoe/index.theme is missing; dark and light symlinks depend on it');
});

test('every bundle symlink is relative and resolves inside the bundle', () => {
    const absolute = spawnSync('find', [bundle, '-type', 'l', '-lname', '/*', '-print'], {encoding: 'utf8'});
    assert.equal(absolute.status, 0, absolute.stderr);
    assert.equal(absolute.stdout, '', `absolute symlink targets:\n${absolute.stdout}`);

    const broken = spawnSync('find', ['-L', bundle, '-type', 'l', '-print'], {encoding: 'utf8'});
    assert.equal(broken.status, 0, broken.stderr);
    assert.equal(broken.stdout, '', `broken symlinks:\n${broken.stdout}`);
});

test('the checksum manifest covers the bundle metadata and verifies every file', () => {
    const manifest = readFileSync(resolve(bundle, 'SHA256SUMS'), 'utf8');
    for (const path of ['apply.sh', 'notchfolk-appearance.desktop', 'sources.json'])
        assert.ok(manifest.includes(` ${path}\n`), `${path} is missing from SHA256SUMS`);
    const checked = spawnSync('sha256sum', ['-c', '--quiet', 'SHA256SUMS'], {cwd: bundle, encoding: 'utf8'});
    assert.equal(checked.status, 0, `${checked.stdout}\n${checked.stderr}`);
});
