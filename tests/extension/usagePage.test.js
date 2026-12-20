// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The Usage page's new providers (Antigravity, OpenCode, Qwen Code): every logo and accent it names for them is
// really there, the schema declares their switches (off until turned on) and the order key, and the controller
// sends them to notchfolkd and watches them. GNOME is not needed: the sources are read as text.

import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const icons = resolve(root, 'gnome-extension/icons');
const usage = readFileSync(resolve(root, 'gnome-extension/src/pages/usage.js'), 'utf8');
const controller = readFileSync(resolve(root, 'gnome-extension/src/controller.js'), 'utf8');
const schema = readFileSync(resolve(root, 'gnome-extension/schemas/org.gnome.shell.extensions.notchfolk.gschema.xml'), 'utf8');

/** The body of `const <declaration> = {…}`, from its `{` to the `}` that closes it. */
function objectBody(source, declaration) {
    const start = source.indexOf(`const ${declaration} = {`);
    assert.notEqual(start, -1, `usage.js no longer declares ${declaration}`);
    const open = source.indexOf('{', start);
    const close = source.indexOf('};', open);
    assert.notEqual(close, -1, `usage.js: ${declaration} never closes`);
    return source.slice(open + 1, close);
}

/** The ids a `const <declaration> = {id: …}` map names. */
function mapKeys(source, declaration) {
    return [...objectBody(source, declaration).matchAll(/(\w[\w-]*):/g)].map(match => match[1]);
}

// The providers the backends report (usage.rs): Antigravity is a card per pool, each under its own id.
const NEW_PROVIDERS = ['agy', 'agy-claude-gpt', 'agy-argon', 'opencode', 'qwen'];
// A provider's own id, as usage.js groups them (agy-claude-gpt and agy-argon are Antigravity's).
const own = id => id.split('-')[0];

test('every provider logo the Usage page names is a shipped icon', () => {
    const logos = [...objectBody(usage, 'LOGOS').matchAll(/:\s*'([\w-]+)'/g)].map(match => match[1]);
    assert.ok(logos.length >= 6, `LOGOS names only ${logos.length} logos`);
    const missing = logos.filter(name => !existsSync(resolve(icons, `${name}.svg`)));
    assert.deepEqual(missing, [], 'the Usage page names logos the extension does not ship');
});

test('each new provider has an accent and a logo under its own id', () => {
    const accents = mapKeys(usage, 'ACCENTS');
    const logos = mapKeys(usage, 'LOGOS');
    for (const id of NEW_PROVIDERS) {
        assert.ok(accents.includes(own(id)), `no accent for ${id} (own id ${own(id)})`);
        assert.ok(logos.includes(own(id)), `no logo for ${id} (own id ${own(id)})`);
    }
    // The existing plans keep theirs.
    for (const id of ['claude', 'codex', 'grok'])
        assert.ok(accents.includes(id) && logos.includes(id), `${id} lost its accent or logo`);
});

test('the new providers have their own switch, off until turned on, and there is an order key', () => {
    for (const key of ['usage-agy', 'usage-opencode', 'usage-qwen']) {
        const match = schema.match(new RegExp(`<key name="${key}" type="b">\\s*<default>(\\w+)</default>`));
        assert.ok(match, `${key} is not a boolean key in the schema`);
        assert.equal(match[1], 'false', `${key} should be off until turned on`);
    }
    assert.ok(/<key name="usage-order" type="as">\s*<default>\[\]<\/default>/.test(schema),
        'usage-order is not a string-list key defaulting to empty');
});

test('the controller sends the new providers to notchfolkd and watches their switches', () => {
    const sync = controller.slice(controller.indexOf('_syncUsage() {'));
    for (const id of ['agy', 'opencode', 'qwen'])
        assert.ok(sync.includes(`${id}: this._settings.get_boolean('usage-${id}')`),
            `_syncUsage does not send ${id}`);
    assert.ok(sync.includes("get_strv('usage-order')"), '_syncUsage does not pass the plan order to the page');
    // Each new switch and the order key re-sync on change.
    const watched = controller.slice(controller.indexOf("for (const key of ['usage-enabled'"));
    for (const key of ['usage-agy', 'usage-opencode', 'usage-qwen', 'usage-order'])
        assert.ok(watched.includes(`'${key}'`), `controller.js does not watch ${key}`);
});
