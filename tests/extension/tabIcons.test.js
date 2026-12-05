// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// Each tab draws its page's icon in lines, and swaps to `-fill` while that
// page is open (see expanded.js, `_buildTabs` and `_syncTabs`). `icon()` falls
// back to a themed icon for a name it has no file for, and no theme carries
// ours: a tab whose `-fill` is missing goes blank the moment its page opens.
// The camera shipped that way. Every icon a tab names must be a file here.

import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const icons = resolve(root, 'gnome-extension/icons');

/** The icon names TABS names, from expanded.js. */
function tabIcons() {
    const source = readFileSync(resolve(root, 'gnome-extension/src/expanded.js'), 'utf8');
    const start = source.indexOf('const TABS = {');
    assert.notEqual(start, -1, 'expanded.js has no TABS');
    const end = source.indexOf('\n};', start);
    assert.notEqual(end, -1, 'TABS is not closed');
    return [...source.slice(start, end).matchAll(/icon: '([\w-]+)'/g)].map(match => match[1]);
}

test('every tab icon, drawn and filled, is a file in the extension icons', () => {
    const names = tabIcons();
    assert.ok(names.length > 0, 'TABS names no icons');
    const missing = names.flatMap(name => [name, `${name}-fill`])
        .filter(file => !existsSync(resolve(icons, `${file}.svg`)));
    assert.deepEqual(missing, [], 'tabs name icons the extension does not ship');
});
