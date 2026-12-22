// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {dirname, relative, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../gnome-extension/src');
const read = name => readFileSync(resolve(root, name), 'utf8');
const count = (source, snippet) => source.split(snippet).length - 1;

/** Every production module, so a raw site cannot hide in a custom page. */
function modules(dir = root) {
    return readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
        const path = resolve(dir, entry.name);
        return entry.isDirectory() ? modules(path) : entry.name.endsWith('.js') ? [path] : [];
    });
}

/** Comments blanked without moving any following line, so diagnostics keep their source line numbers. */
function codeOnly(source) {
    return source.replace(/\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, ' '))
        .replace(/^\s*\/\/.*$/gm, '');
}

const lineAt = (source, at) => source.slice(0, at).split('\n').length;

test('no raw icon_size value remains and every user imports compat iconSize', () => {
    const problems = [];
    let checked = 0;
    for (const file of modules()) {
        const name = relative(root, file);
        const source = readFileSync(file, 'utf8');
        source.split('\n').forEach((line, at) => {
            if (!line.includes('icon_size') || line.includes('iconSize('))
                return;
            const compatComment = name === 'compat.js' && /^\s*(?:\/\/|\*|\/\*)/.test(line);
            if (!compatComment)
                problems.push(`${name}:${at + 1}: icon_size line has no iconSize(...) conversion`);
        });
        const code = codeOnly(source);
        for (const match of code.matchAll(/\bicon_size\b/g)) {
            checked++;
            const where = `${name}:${lineAt(code, match.index)}`;
            const rest = code.slice(match.index + match[0].length);
            if (/^\s*:/.test(rest)) {
                if (!/^\s*:\s*iconSize\s*\(/.test(rest))
                    problems.push(`${where}: raw icon_size property`);
            } else if (/^\s*=/.test(rest)) {
                // A chained assignment is converted when its final value is iconSize(...), as in compact.js.
                const statement = rest.split(';', 1)[0];
                const lastEquals = statement.lastIndexOf('=');
                if (lastEquals < 0 || !statement.slice(lastEquals + 1).trimStart().startsWith('iconSize('))
                    problems.push(`${where}: raw icon_size assignment`);
            } else {
                problems.push(`${where}: unclassified icon_size occurrence`);
            }
        }
        if (name !== 'compat.js' && /\biconSize\s*\(/.test(code)) {
            const imports = [...code.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"](?:\.\.\/|\.\/)compat\.js['"]/g)];
            if (!imports.some(match => match[1].split(',').map(part => part.trim()).includes('iconSize')))
                problems.push(`${name}: iconSize is used without a compat import`);
        }
    }
    assert.ok(checked > 0, 'the source guard scanned no icon_size sites');
    assert.deepEqual(problems, []);
});

test('representative computed and NotchFolk-custom icon sizes keep their exact CSS size expressions', () => {
    const expected = {
        'widgets.js': [
            ['icon_size: iconSize(size)', 2],
            ['icon_size: iconSize(Math.round(size * 0.42))', 1],
            ['this._placeholder.icon_size = iconSize(Math.round(size * 0.42));', 1],
        ],
        'peek.js': [
            ['this._ringIcon.icon_size = iconSize(alert.ringIconSize ?? 12);', 1],
            ['this._icon.icon_size = iconSize(appIcon ? 28 : 16);', 1],
        ],
        'pages/media.js': [['icon_size: iconSize(Math.min(22, Math.round(size * 0.3)))', 1]],
        'pages/usage.js': [['icon_size: iconSize(size)', 1]],
        'pages/files.js': [
            ['icon_size: iconSize(ICON_SIZE * 0.6)', 1],
            ['icon_size: iconSize(ICON_SIZE)', 1],
        ],
        'pages/camera.js': [['icon_size: iconSize(28)', 3]],
        'pages/terminal.js': [
            ['icon_size: iconSize(24)', 1],
            ['icon_size: iconSize(16)', 1],
        ],
        'pages/prayer.js': [
            ['icon_size: iconSize(15)', 1],
            ['icon_size: iconSize(11)', 1],
        ],
        'pages/router.js': [['icon_size: iconSize(16)', 1]],
        'pages/water.js': [
            ['icon_size: iconSize(16)', 1],
            ['icon_size: iconSize(13)', 2],
        ],
        'pages/calories.js': [['icon_size: iconSize(14)', 1]],
        'pages/clips.js': [
            ['icon_size: iconSize(24)', 1],
            ['icon_size: iconSize(18)', 1],
            ['icon_size: iconSize(11)', 1],
            ['icon_size: iconSize(13)', 1],
            ['icon_size: iconSize(this._large ? 48 : 28)', 1],
        ],
        'pages/gsconnect.js': [
            ['icon_size: iconSize(20)', 1],
            ['icon_size: iconSize(15)', 1],
        ],
        'pages/tasks.js': [
            ['icon_size: iconSize(12)', 2],
            ['icon_size: iconSize(10)', 1],
        ],
    };
    for (const [name, snippets] of Object.entries(expected)) {
        const source = read(name);
        for (const [snippet, occurrences] of snippets)
            assert.equal(count(source, snippet), occurrences, `${name}: ${snippet}`);
    }
});

test('calendar list padding scales its CSS length without shrinking the stage-pixel room', () => {
    const source = read('pages/calendar.js');
    assert.match(source, /import\s*\{[^}]*\bcssLength\b[^}]*\}\s*from\s*'\.\.\/compat\.js';/);
    assert.ok(source.includes('this._list.style = `padding-bottom: ${cssLength(LIST_PADDING + room / uiScale())};`;'));
    assert.ok(!source.includes('this._list.style = `padding-bottom: ${LIST_PADDING + room / uiScale()}px;`;'));

    // At 150% Text Size on a 200% display, uiScale() is 3. The inline length is 48 CSS px;
    // St's display scale renders it as 96 stage px: LIST_PADDING * 3 + the 90 px room.
    const zoom = 1.5, displayScale = 2, uiScale = zoom * displayScale;
    const LIST_PADDING = 2, room = 90;
    const cssLength = n => `${n * zoom}px`;
    const style = cssLength(LIST_PADDING + room / uiScale);
    assert.equal(style, '48px');
    assert.equal(Number.parseFloat(style) * displayScale, LIST_PADDING * uiScale + room);
});

test('the Calendar month starts at the top so its bottom date is not clipped', () => {
    const source = read('pages/calendar.js');
    assert.ok(source.includes("style_class: 'notchfolk-cal-month', y_align: Clutter.ActorAlign.START"));
    assert.ok(!source.includes("style_class: 'notchfolk-cal-month', y_align: Clutter.ActorAlign.CENTER"));
});

test('the other audited inline CSS math uses cssLength with stage-to-CSS conversion', () => {
    const widgets = read('widgets.js');
    assert.ok(widgets.includes('const base = `border-radius: ${cssLength(this._radius)};`;'));
    assert.ok(!widgets.includes('${this._radius}px'));

    const camera = read('pages/camera.js');
    assert.ok(camera.includes('const corner = cssLength(radius / uiScale());'));
    assert.ok(camera.includes('box-shadow: inset 0 0 0 ${cssLength(1000)} black;'));
    assert.ok(camera.includes('const margin = cssLength(inset / uiScale());'));
    assert.ok(!camera.includes('${radius}px'));
    assert.ok(!camera.includes('${inset}px'));
    assert.ok(!camera.includes('0 1000px black'));

    const files = read('pages/files.js');
    assert.ok(files.includes('padding-left: ${cssLength(pad / uiScale())};'));
    assert.ok(files.includes('padding-right: ${cssLength(pad / uiScale())};'));
    assert.ok(!files.includes('${pad}px'));
});
