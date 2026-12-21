// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The layout options ported from upstream Isle (icon-only tabs, the capture button, auto-hide's small tab)
// each need their schema key, a Settings row and the source that reads them; a key missing from the schema
// kills the whole Settings window (Gio.Settings throws on the first key it is asked for that the schema
// lacks), and a button whose icon file is missing draws blank. GNOME is not needed: everything is read as
// text, as schemaKeys.test.js does.

import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const extension = resolve(root, 'gnome-extension');
const schema = readFileSync(resolve(extension, 'schemas/org.gnome.shell.extensions.notchfolk.gschema.xml'), 'utf8');
const prefs = readFileSync(resolve(extension, 'prefs.js'), 'utf8');
const read = name => readFileSync(resolve(extension, 'src', name), 'utf8');

/** The `<key name="…" type="…">` block of `key`, or null. */
function keyBlock(key) {
    const start = schema.indexOf(`<key name="${key}"`);
    if (start === -1)
        return null;
    return schema.slice(start, schema.indexOf('</key>', start));
}

const KEYS = [
    // [key, type, default, the source file that reads it]
    ['icon-only-tabs', 'b', 'false', 'expanded.js'],
    ['capture-button', 'b', 'false', 'expanded.js'],
    ['auto-hide-rest', 's', "'hidden'", 'controller.js'],
];

test('the layout option keys are in the schema, with a Settings row and a reader', () => {
    for (const [key, type, fallback, source] of KEYS) {
        const block = keyBlock(key);
        assert.ok(block, `${key} is missing from the schema`);
        assert.ok(block.includes(`type="${type}"`), `${key} is not of type ${type}`);
        assert.ok(block.includes(`<default>${fallback}</default>`), `${key} does not default to ${fallback}`);
        assert.ok(prefs.includes(`'${key}'`), `Settings has no row for ${key}`);
        assert.ok(read(source).includes(`'${key}'`), `${source} never reads ${key}`);
    }
});

test('auto-hide-rest offers hidden and tab', () => {
    const block = keyBlock('auto-hide-rest');
    assert.ok(block.includes('<choice value="hidden"/>'), 'auto-hide-rest has no hidden choice');
    assert.ok(block.includes('<choice value="tab"/>'), 'auto-hide-rest has no tab choice');
});

test('the capture button’s icon is a file in the extension icons', () => {
    assert.ok(read('expanded.js').includes("'notchfolk-capture'"), 'expanded.js names no capture icon');
    assert.ok(existsSync(resolve(extension, 'icons/notchfolk-capture.svg')), 'notchfolk-capture.svg is missing');
});
