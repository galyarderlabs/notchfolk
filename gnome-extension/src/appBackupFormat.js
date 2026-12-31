// SPDX-License-Identifier: GPL-3.0-or-later

export const FORMAT = 'notchfolk-app-backup';
// Keep the compact category payload in sync with daemon backup.rs.
export const MAX_DATA_BYTES = 4 * 1024 * 1024;
// A separate file bound allows the envelope and legacy pretty-printed files.
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export function backupPayload(data) {
    const payload = JSON.stringify(data);
    if (new TextEncoder().encode(payload).length > MAX_DATA_BYTES)
        throw new Error('This category is too large to back up.');
    return payload;
}

export function encodeBackup(category, data) {
    backupPayload(data);
    const bytes = new TextEncoder().encode(JSON.stringify({format: FORMAT, version: 1, category, data}));
    if (bytes.length > MAX_FILE_BYTES)
        throw new Error('This category is too large to back up.');
    return bytes;
}
