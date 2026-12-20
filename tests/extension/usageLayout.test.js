// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The Usage page's layout setting (single/rows/columns): the schema declares it, Settings offers it, the controller
// passes it to the page, and the page renders rows and columns as real alternatives to the one-provider stack (not a
// no-op), without dropping what Home's card imports (mark, Bar) or calls (summary, _level). The pure logic
// (usageLayout, grouped, resets) is tested in pageOrder.test.js; GNOME is not needed here: the sources are read as
// text.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const usage = readFileSync(resolve(root, 'gnome-extension/src/pages/usage.js'), 'utf8');
const home = readFileSync(resolve(root, 'gnome-extension/src/pages/home.js'), 'utf8');
const prefs = readFileSync(resolve(root, 'gnome-extension/prefs.js'), 'utf8');
const controller = readFileSync(resolve(root, 'gnome-extension/src/controller.js'), 'utf8');
const schema = readFileSync(resolve(root, 'gnome-extension/schemas/org.gnome.shell.extensions.notchfolk.gschema.xml'), 'utf8');
const stylesheet = readFileSync(resolve(root, 'gnome-extension/stylesheet.css'), 'utf8');

/** The body of `function <name>(…) {…}` / `<name>(…) {…}`, from its `{` to the `}` that closes it at column 0 or
 * the method's own indentation; good enough to read one method out of a source. */
function methodBody(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `source no longer has ${signature}`);
    const open = source.indexOf('{', start);
    assert.notEqual(open, -1, `${signature} has no body`);
    let depth = 0;
    for (let at = open; at < source.length; at++) {
        if (source[at] === '{')
            depth++;
        else if (source[at] === '}' && --depth === 0)
            return source.slice(open + 1, at);
    }
    assert.fail(`${signature} never closes`);
}

test('the schema declares usage-layout with its three choices, one at a time by default', () => {
    const match = schema.match(/<key name="usage-layout" type="s">([\s\S]*?)<\/key>/);
    assert.ok(match, 'usage-layout is not a string key in the schema');
    const [, body] = match;
    for (const choice of ['single', 'rows', 'columns'])
        assert.ok(body.includes(`<choice value="${choice}"/>`), `usage-layout has no ${choice} choice`);
    assert.ok(/<default>'single'<\/default>/.test(body), 'usage-layout should default to single');
});

test('Settings offers the layout as a choice row bound to usage-enabled', () => {
    const page = methodBody(prefs, '_usagePage(settings, window) {');
    const layout = page.slice(page.indexOf("title: 'Layout'"));
    assert.ok(layout.length > 0, 'prefs.js has no Layout group on the AI Usage page');
    assert.ok(layout.includes("choiceRow(settings, 'usage-layout'"), 'the Layout group has no usage-layout choice row');
    for (const [value, label] of [['single', 'One at a time'], ['rows', 'All, in rows'], ['columns', 'All, side by side']])
        assert.ok(layout.includes(`['${value}', '${label}']`), `the layout choice misses ${value} (${label})`);
    assert.ok(layout.includes("settings.bind('usage-enabled', layoutGroup, 'sensitive'"),
        'the Layout group is not bound to usage-enabled');
});

test('the controller passes the order and layout to the page and watches the layout key', () => {
    const sync = controller.slice(controller.indexOf('_syncUsage() {'));
    assert.ok(sync.includes("page?.setLook(this._settings.get_strv('usage-order'), this._settings.get_string('usage-layout'))"),
        '_syncUsage does not pass the plan order and layout to the page');
    const watched = controller.slice(controller.indexOf("for (const key of ['usage-enabled'"));
    assert.ok(watched.includes("'usage-layout'"), 'controller.js does not watch usage-layout');
});

test('the page renders rows and columns as real alternatives, not a no-op', () => {
    // The layout is kept and validated through the shared helper.
    assert.ok(usage.includes('this._layout = usageLayout(layout);'), 'setLook does not validate the layout');
    assert.ok(usage.includes("from '../pageOrder.js'") && /import \{[^}]*\busageLayout\b[^}]*\} from '\.\.\/pageOrder\.js'/.test(usage),
        'usage.js does not import usageLayout from pageOrder.js');
    // Together means a non-single layout with more than one provider to show.
    const together = methodBody(usage, 'get _together() {');
    assert.ok(together.includes("this._layout !== 'single'") && together.includes('length > 1'),
        '_together does not require a non-single layout and more than one provider');
    // The card is rebuilt as rows or columns when together, one provider's content otherwise.
    const update = methodBody(usage, '_update() {');
    assert.ok(update.includes("this._layout === 'rows' ? this._rows(grouped(providers)) : this._columns(grouped(providers))"),
        '_update does not dispatch to the rows/columns rendering when together');
    assert.ok(update.includes('this._updateDots(together ? 0 : providers.length, index)'),
        'the dots are not hidden when every provider is on the page');
    // Each alternative really builds a box per provider with its limits, expanding from the top as the final
    // upstream lays them out (a bin aligns only a child that expands).
    const rows = methodBody(usage, '_rows(providers) {');
    assert.ok(rows.includes("style_class: `notchfolk-usage-rows") && rows.includes('for (const provider of providers)')
        && rows.includes('this._limitsOf(provider,'), '_rows does not build a line per provider with its limits');
    assert.ok(rows.includes('y_expand: true') && rows.includes('y_align: Clutter.ActorAlign.START'),
        '_rows does not expand from the top like the final upstream layout');
    const columns = methodBody(usage, '_columns(providers) {');
    assert.ok(columns.includes("style_class: 'notchfolk-usage-columns'")
        && columns.includes('for (const provider of providers)') && columns.includes('this._limitsOf(provider,'),
    '_columns does not build a column per provider with its limits');
    assert.ok(columns.includes('y_expand: true'), '_columns does not expand like the final upstream layout');
    // A limit knows where it is shown, and the mark takes a size for the smaller layouts.
    assert.ok(usage.includes("_limit({label: name, percent, resets_at_ms: resetsAt}, accent, where = 'single') {"),
        '_limit has no where parameter');
    assert.ok(usage.includes('function mark(id, size = 18) {'), 'mark has no size parameter');
    // Scrolling moves between providers only in the one-at-a-time stack.
    const scroll = methodBody(usage, '_onScroll(event) {');
    assert.ok(scroll.includes('count < 2 || this._together'), '_onScroll still moves between providers when together');
});

test("Home's card keeps its exports: mark and Bar stay exported, summary and _level unchanged", () => {
    // home.js imports {Bar, mark} from './usage.js' and calls page.summary(); dropping any of these breaks ESM
    // even when the text above still matches.
    assert.ok(home.includes("import {Bar, mark} from './usage.js';"), 'home.js no longer imports Bar and mark');
    assert.ok(home.includes('page.summary()'), 'home.js no longer calls page.summary()');
    assert.ok(usage.includes('export function mark(id, size = 18) {'), 'mark is no longer exported with its size');
    assert.ok(usage.includes('export const Bar = GObject.registerClass('), 'Bar is no longer exported');
    assert.ok(usage.includes('_level(shown) {'), 'usage.js has no _level(shown)');
    // summary() keeps main's semantics: each plan listed separately (Antigravity's pools not merged), coloured
    // through _level.
    const summary = methodBody(usage, 'summary() {');
    assert.ok(summary.includes('this._providers()') && summary.includes('this._level(shown)'),
        'summary no longer lists the providers with their levels');
    assert.ok(!summary.includes('grouped('), 'summary merges the pools; main lists them separately');
    // A limit keeps main's level, the single/where split and its expanding width.
    const limit = methodBody(usage, "accent, where = 'single') {");
    assert.ok(limit.includes('this._level(shown)'), '_limit does not colour through _level');
    assert.ok(limit.includes("const single = where === 'single';"), '_limit has no single split');
    assert.ok(limit.includes('x_expand: true'), '_limit no longer expands');
});

test('the stylesheet styles the rows and columns layouts', () => {
    for (const klass of ['.notchfolk-usage-rows', '.notchfolk-usage-rows.roomy', '.notchfolk-usage-row',
        '.notchfolk-usage-who', '.notchfolk-usage-meters', '.notchfolk-usage-columns', '.notchfolk-usage-column',
        '.notchfolk-usage-limits.compact', '.notchfolk-usage-name.small', '.notchfolk-usage-plan-plain',
        '.notchfolk-usage-window.small', '.notchfolk-usage-percent.small'])
        assert.ok(stylesheet.includes(klass), `stylesheet.css has no ${klass}`);
});
