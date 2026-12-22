// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const generator = resolve(dirname(fileURLToPath(import.meta.url)), '../../scripts/bot-mascots.py');
const driver = `
import importlib.util
import json
import sys
import types
from pathlib import Path
pil = types.ModuleType('PIL')
pil.Image = types.ModuleType('PIL.Image')
pil.ImageDraw = types.ModuleType('PIL.ImageDraw')
sys.modules['PIL'] = pil
sys.modules['PIL.Image'] = pil.Image
sys.modules['PIL.ImageDraw'] = pil.ImageDraw
spec = importlib.util.spec_from_file_location('bot_mascots', sys.argv[1])
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
print(json.dumps(module.definitions(Path(sys.argv[2])), sort_keys=True))
`;

function fixture(t, examples) {
    const source = mkdtempSync(join(tmpdir(), 'notchfolk-mascots-'));
    t.after(() => rmSync(source, {recursive: true, force: true}));
    mkdirSync(join(source, 'gallery'));
    mkdirSync(join(source, 'packages/core/src'), {recursive: true});
    writeFileSync(join(source, 'packages/core/src/examples.ts'), examples);
    return source;
}

function definitions(source) {
    return spawnSync('python3', ['-c', driver, generator, source], {encoding: 'utf8', timeout: 5000});
}

test('the generator reads concatenated official definitions and rejects malformed path expressions', t => {
    const source = fixture(t, `
        { id: 'cat', name: 'Cat', body: { path: 'M0 0' + 'L1 1', },
          eyes: { x: 1, y: 2, spacing: 3, scale: 1 } },
        { id: 'bad', name: 'Bad', body: { path: 'M0 0' + nope, },
          eyes: { x: 1, y: 2, spacing: 3, scale: 1 } },
    `);
    const result = definitions(source);
    assert.equal(result.error, undefined, result.error?.message);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), {
        cat: {body: {path: 'M0 0L1 1'}, eyes: {x: 1, y: 2, spacing: 3}},
    });
});

test('the generator rejects an unterminated path without exponential backtracking', t => {
    const source = fixture(t, "id: 'x', name: 'x', body: { path: " + "' ' ".repeat(28));
    const result = definitions(source);
    assert.equal(result.error, undefined, result.error?.message);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), {});
});
