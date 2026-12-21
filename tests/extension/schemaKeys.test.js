// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian

// Every page Settings offers a shortcut for must have its `shortcut-<page>` key in the schema. A page added to PAGES
// (or to the extra pages of SHORTCUT_PAGES, which controller.js binds too) without that key kills the whole Settings
// window: Gio.Settings throws on the first key it is asked for that the schema lacks, and prefs.js builds every page
// before it shows any. The keys are read from the source here, not listed, so a new page fails this test until its
// schema key is written as well. GNOME is not needed: the schema is read as text.

import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {dirname, relative, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const root = resolve(repo, 'gnome-extension');
const at = path => relative(repo, path);

/** The body of `const <declaration> = […`, from its `[` to the `]` that closes it. */
function arrayBody(source, file, declaration) {
    const start = source.indexOf(`const ${declaration} = [`);
    assert.notEqual(start, -1, `${at(file)} no longer declares ${declaration}`);
    const open = source.indexOf('[', start);
    const close = source.indexOf('];', open);
    assert.notEqual(close, -1, `${at(file)}: ${declaration} never closes`);
    return source.slice(open + 1, close);
}

/** The body of `const <declaration> = {`, from its `{` to its `}`. */
function objectBody(source, file, declaration) {
    const start = source.indexOf(`const ${declaration} = {`);
    assert.notEqual(start, -1, `${at(file)} no longer declares ${declaration}`);
    const open = source.indexOf('{', start);
    const close = source.indexOf('};', open);
    assert.notEqual(close, -1, `${at(file)}: ${declaration} never closes`);
    return source.slice(open + 1, close);
}

/** The first string of every `['<name>', …]` entry in `body`; `spread` is the list it may spread, if any. */
function pageNames(body, spread) {
    // A spread of a mapped list (PAGES) is another list of pages, but has no names written here to read.
    assert.ok(!spread || body.includes(`...${spread}.map(`) || body.includes(`...${spread}.filter(`),
        `the spread of ${spread} is gone: the list changed shape, so its pages cannot be read`);
    return [...body.matchAll(/\[\s*'([^']+)'\s*,/g)].map(m => m[1]);
}

/** Pages a spread filters out before mapping, as SHORTCUT_PAGES leaves Home out. */
function filteredPages(body, spread) {
    const pattern = new RegExp(`\\.\\.\\.${spread}\\.filter\\(\\s*\\(\\[name\\]\\)\\s*=>\\s*name !== '([^']+)'\\s*\\)`, 'g');
    return new Set([...body.matchAll(pattern)].map(match => match[1]));
}

const schemaFiles = readdirSync(resolve(root, 'schemas'))
    .filter(file => file.endsWith('.gschema.xml'))
    .map(file => resolve(root, 'schemas', file));
const schemaKeys = new Set(schemaFiles
    .flatMap(file => [...readFileSync(file, 'utf8').matchAll(/<key\s+name="([^"]+)"/g)].map(m => m[1])));

const prefsFile = resolve(root, 'prefs.js');
const prefs = readFileSync(prefsFile, 'utf8');
const pages = pageNames(arrayBody(prefs, prefsFile, 'PAGES'));
const shortcutBody = arrayBody(prefs, prefsFile, 'SHORTCUT_PAGES');
const shortcutPages = pageNames(shortcutBody, 'PAGES');
const noShortcut = filteredPages(shortcutBody, 'PAGES');
const pagesWithShortcuts = pages.filter(name => !noShortcut.has(name));

// SUPER_V_PAGES (the Shelf, the Calendar) open Super+V rather than a shortcut of their own: no key is made for them.
const superVPages = new Set([...objectBody(prefs, prefsFile, 'SUPER_V_PAGES').matchAll(/(\w+)\s*:/g)].map(m => m[1]));

assert.ok(pages.length && shortcutPages.length, `${at(prefsFile)}: no pages read, the lists changed shape`);

test('every page with a shortcut has its key in the schema', () => {
    const wanted = [...new Set([...pagesWithShortcuts, ...shortcutPages])]
        .filter(name => !superVPages.has(name))
        .map(name => `shortcut-${name}`);
    assert.ok(noShortcut.has('home') && !wanted.includes('shortcut-home'),
        'Home is a page, not a shortcut: its filtered spread must stay excluded');
    const missing = wanted.filter(key => !schemaKeys.has(key));
    assert.deepEqual(missing, [], `missing from the schema: ${missing.join(', ')}`);
    // A key outliving its page, or one Super+V uses, is fine to keep: named, never a failure.
    const extra = [...schemaKeys].filter(key => key.startsWith('shortcut-') && !wanted.includes(key));
    if (extra.length)
        console.log(`schema shortcut keys with no page of their own (fine): ${extra.join(', ')}`);
});
