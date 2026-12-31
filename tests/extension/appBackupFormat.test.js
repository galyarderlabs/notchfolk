// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {FORMAT, MAX_DATA_BYTES, MAX_FILE_BYTES, backupPayload, encodeBackup} from '../../gnome-extension/src/appBackupFormat.js';

test('compact backup payload accepts exactly the daemon limit and its envelope round trips', () => {
    const value = 'a'.repeat(MAX_DATA_BYTES - 2);
    const payload = backupPayload(value);
    assert.equal(new TextEncoder().encode(payload).length, MAX_DATA_BYTES);
    const bytes = encodeBackup('notes', value);
    assert.ok(bytes.length > MAX_DATA_BYTES && bytes.length < MAX_FILE_BYTES);
    const file = JSON.parse(new TextDecoder().decode(bytes));
    assert.equal(file.format, FORMAT);
    assert.equal(file.version, 1);
    assert.equal(backupPayload(file.data), payload);
});

test('payload limit is measured in UTF-8 bytes, before encoding or restoring', () => {
    const value = 'é'.repeat(MAX_DATA_BYTES / 2);
    assert.throws(() => backupPayload(value), /too large/);
    assert.throws(() => encodeBackup('notes', value), /too large/);
});

test('daemon and extension agree on the compact payload limit', () => {
    const source = readFileSync(new URL('../../crates/notchfolk-daemon/src/backup.rs', import.meta.url), 'utf8');
    const [, mib] = source.match(/const MAX_BYTES: usize = (\d+) \* 1024 \* 1024;/);
    assert.equal(MAX_DATA_BYTES, Number(mib) * 1024 * 1024);
});
