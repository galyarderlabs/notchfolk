// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The clock and top-bar options ported from upstream (b777e5d, 3f459e2 and the final files): the schema keys with
// their exact types, defaults and choices, and the rows and readers that use them. A key offered in Settings or read
// by the extension but missing from the schema kills the whole Settings window (Gio.Settings throws on it), so the
// keys are read from the sources here, not listed by hand. GNOME is not needed: the schema is read as text.
// `node --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../gnome-extension');
const schema = readFileSync(resolve(root, 'schemas/org.gnome.shell.extensions.notchfolk.gschema.xml'), 'utf8');

/** The `<key name="…">` element's body, from its tag to `</key>`. */
function keyBody(name) {
    const start = schema.indexOf(`<key name="${name}"`);
    assert.notEqual(start, -1, `schema has no key ${name}`);
    const close = schema.indexOf('</key>', start);
    assert.notEqual(close, -1, `schema key ${name} never closes`);
    return schema.slice(start, close);
}

/** The key's type, default and choices, as written in the schema. */
function keySpec(name) {
    const body = keyBody(name);
    return {
        type: /<key name="[^"]+" type="([^"]+)"/.exec(body)?.[1],
        default: /<default>([^<]+)<\/default>/.exec(body)?.[1],
        choices: [...body.matchAll(/<choice value="([^"]+)"\/>/g)].map(m => m[1]),
    };
}

// The exact keys, types, defaults and choices of upstream's final files (main 920330e); the defaults keep today's
// visible behavior: the island's clock on, no clock of Notchfolk's in the bar, the bar coloured as before.
const KEYS = {
    'clock-seconds': {type: 's', default: "'system'", choices: ['system', 'show', 'hide']},
    'island-clock': {type: 'b', default: 'true', choices: []},
    'top-bar-clock': {type: 's', default: "'off'", choices: ['off', 'left', 'right']},
    'top-bar-clock-shows': {type: 's', default: "'time'", choices: ['time', 'day', 'date', 'date-only']},
    'top-bar-color': {type: 'b', default: 'true', choices: []},
};

test('the clock and top-bar keys are in the schema with their exact types, defaults and choices', () => {
    for (const [name, wanted] of Object.entries(KEYS))
        assert.deepEqual(keySpec(name), wanted, `schema key ${name}`);
});

test('every key is offered in Settings and read by the extension', () => {
    const prefs = readFileSync(resolve(root, 'prefs.js'), 'utf8');
    const controller = readFileSync(resolve(root, 'src/controller.js'), 'utf8');
    const shell = readFileSync(resolve(root, 'src/shell.js'), 'utf8');
    const compact = readFileSync(resolve(root, 'src/compact.js'), 'utf8');
    for (const name of Object.keys(KEYS))
        assert.ok(prefs.includes(`'${name}'`), `prefs.js offers no row for ${name}`);
    // The controller reads the island's own clock settings; the top bar reads the bar's.
    for (const name of ['clock-seconds', 'island-clock'])
        assert.ok(controller.includes(`'${name}'`), `controller.js never reads ${name}`);
    for (const name of ['top-bar-clock', 'top-bar-clock-shows', 'top-bar-color'])
        assert.ok(shell.includes(`'${name}'`), `shell.js never reads ${name}`);
    // The closed island's clock switch reaches the compact view through the controller's `clockAway`.
    assert.ok(compact.includes('clockAway'), 'compact.js has no clockAway');
    assert.ok(controller.includes('clockAway'), 'controller.js never sets clockAway');
});
