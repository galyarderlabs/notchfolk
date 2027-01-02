// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// aboutSystem.js imports gi:// and GNOME Shell modules, so node cannot import it. As layoutFixGuards.test.js
// does, read the source and assert the shape of the specification rows. The GNOME, kernel and NotchFolk
// versions must each stay a separate row below the other details, never folded into a summary line again.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const source = readFileSync(resolve(root, 'gnome-extension/src/aboutSystem.js'), 'utf8');
const stylesheet = readFileSync(resolve(root, 'gnome-extension/stylesheet.css'), 'utf8');

function specificationRows() {
    const match = /const rows = \[([\s\S]*?)\n    \];/.exec(source);
    assert.ok(match, 'missing the About specification rows');
    return match[1].trim().split('\n').map(line => {
        const row = /^\['([^']+)',\s*(.*)\],$/.exec(line.trim());
        assert.ok(row, `unparsed About specification row: ${line.trim()}`);
        return [row[1], row[2]];
    });
}

test('GNOME, kernel and NotchFolk versions are separate rows below the other details', () => {
    const rows = specificationRows();
    const labels = rows.map(([label]) => label);
    const valueOf = label => rows.find(([name]) => name === label)?.[1];

    assert.ok(labels.indexOf('Windowing') < labels.indexOf('Desktop'),
        'the GNOME version row must come after the other details');
    assert.ok(labels.indexOf('Desktop') < labels.indexOf('Kernel'),
        'the kernel row must follow the GNOME version row');
    assert.ok(labels.indexOf('Kernel') < labels.indexOf('NotchFolk'),
        'the NotchFolk row must follow the kernel row');
    for (const label of ['Desktop', 'Kernel', 'NotchFolk'])
        assert.equal(labels.filter(name => name === label).length, 1, `${label} must have exactly one row`);

    assert.equal(valueOf('Desktop'), '`GNOME ${PACKAGE_VERSION}`');
    assert.equal(valueOf('Kernel'), "readSystemFile('/proc/sys/kernel/osrelease')");
    assert.equal(valueOf('NotchFolk'), 'version');
});

test('the combined versions summary is gone, and Copy Details has no duplicate version lines', () => {
    assert.doesNotMatch(source, /notchfolk-about-versions/);
    assert.doesNotMatch(stylesheet, /notchfolk-about-versions/);
    assert.doesNotMatch(source, /versions\.join/);
    assert.doesNotMatch(source, /`Desktop: GNOME \$\{PACKAGE_VERSION\}`/);
    assert.doesNotMatch(source, /`Kernel: \$\{kernel\}`/);
    assert.doesNotMatch(source, /`NotchFolk: \$\{version\}`/);

    const start = source.indexOf("copy.connect('clicked', () => {");
    assert.notEqual(start, -1, 'missing the Copy Details handler');
    const handler = source.slice(start, source.indexOf('});', start));
    assert.match(handler, /\[\.\.\.details\]/, 'Copy Details reads the specification rows');
    assert.doesNotMatch(handler, /PACKAGE_VERSION|\bkernel\b/, 'Copy Details must not append versions twice');
});

test('missing version data still hides its row instead of leaving a blank value', () => {
    assert.match(source, /detail\.text = value \? String\(value\) : '';/);
    assert.match(source, /detail\.get_parent\(\)\.visible = Boolean\(value\);/);
});
