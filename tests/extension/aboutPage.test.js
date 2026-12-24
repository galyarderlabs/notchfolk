// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../gnome-extension');
const prefs = readFileSync(resolve(root, 'prefs.js'), 'utf8');

test('About packages and shows the Notchfolk logo, name, and version', () => {
    const logo = resolve(root, 'notchfolk-logo.png');
    assert.ok(existsSync(logo), 'gnome-extension/notchfolk-logo.png must ship in the extension');
    assert.ok(readFileSync(logo).subarray(1, 4).toString() === 'PNG', 'the About asset is not a PNG');
    assert.ok(prefs.includes("'notchfolk-logo.png'"), 'About does not load the packaged logo');
    assert.ok(prefs.includes("label: 'Notchfolk'"), 'About does not show the Notchfolk name');
    assert.ok(prefs.includes("this.metadata['version-name']"), 'About does not show the installed version');
    assert.ok(prefs.includes('pixel_size: 56'), 'About logo has no explicit presentational size');
    assert.ok(prefs.includes('A little world in your notch'), 'About does not show the short description');
});

test('Settings does not present Notchfolk as a modified Isle UI', () => {
    assert.ok(!prefs.includes('A modified version of Isle'));
    assert.ok(!/modified version of Isle/i.test(prefs));
    assert.ok(prefs.includes('© 2026 Galyarder Labs and zickrian'));
    assert.ok(prefs.includes('free software under the GPL'));
});
