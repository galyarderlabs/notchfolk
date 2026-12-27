// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const css = readFileSync(resolve(root, 'gnome-extension/stylesheet.css'), 'utf8');
const expanded = readFileSync(resolve(root, 'gnome-extension/src/expanded.js'), 'utf8');

test('the Large type is up to date with every local page’s font sizes', () => {
    const run = spawnSync('python3', ['scripts/large-type.py', '--check'], {cwd: root, encoding: 'utf8'});
    assert.equal(run.status, 0, `${run.stderr}${run.stdout}`.trim() || 'scripts/large-type.py --check failed');
});

test('Large type is generated once at 1.12×, including Notchfolk-only pages', () => {
    const begin = '/* Large type: begin (written by scripts/large-type.py, not by hand) */';
    const end = '/* Large type: end */';
    assert.equal(css.split(begin).length - 1, 1);
    assert.equal(css.split(end).length - 1, 1);
    const block = css.slice(css.indexOf(begin), css.indexOf(end));
    assert.ok(block.includes('.notchfolk-page.notchfolk-large'));
    assert.ok(block.includes('font-size: 13.5px'), '12 px becomes 13.5 px');
    assert.ok(block.includes('font-size: 17px'), '15 px becomes 17 px to the half pixel');
    for (const page of ['camera', 'router', 'weather', 'vitals', 'home', 'calorie', 'water', 'prayer'])
        assert.ok(block.includes(`.notchfolk-${page}`), `Large type excludes ${page}`);
});

test('ExpandedView puts the generated Large class on every page', () => {
    assert.ok(expanded.includes("page.add_style_class_name('notchfolk-large')"));
    assert.ok(expanded.includes("page.remove_style_class_name('notchfolk-large')"));
});

test('GNOME Text Size is applied once, not once in compat and again in the stylesheet', () => {
    const compat = readFileSync(resolve(root, 'gnome-extension/src/compat.js'), 'utf8');
    const extension = readFileSync(resolve(root, 'gnome-extension/extension.js'), 'utf8');
    assert.ok(compat.includes('return displayScale() * zoom;'));
    assert.ok(compat.includes('return Math.round(n * zoom);'));
    assert.ok(!compat.includes('textScale()'));
    assert.deepEqual([...extension.matchAll(/this\._desktop\s*=\s*new\s+([\w.]+)\(/g)].map(match => match[1]),
        ['Gio.Settings']);
    assert.ok(extension.includes('this._desktopIntegrations = new DesktopIntegrations(this)'));
    assert.ok(extension.includes("this._desktop.connect('changed::text-scaling-factor', resize)"));
    const textSize = readFileSync(resolve(root, 'gnome-extension/src/textSize.js'), 'utf8');
    assert.ok(textSize.includes("export const DISPLAY_KEYS = ['island-monitor']"));
    assert.ok(extension.includes('...DISPLAY_KEYS.map'));
});
