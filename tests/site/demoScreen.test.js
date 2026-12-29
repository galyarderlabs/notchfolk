// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = path => readFileSync(resolve(root, path), 'utf8');

const SECTIONS = [
  'site/components/sections/Demo.tsx',
  'site/components/sections/Look.tsx',
  'site/components/sections/Stage.tsx',
  'site/components/sections/Assistant.tsx',
];

test('all demo sections use the main Demo screen preset', () => {
  const screen = read('site/components/Screen.tsx');
  assert.match(screen, /export const DEMO_SCREEN = \{[\s\S]*?wallpaper: 'coast',[\s\S]*?width: 1160,[\s\S]*?height: 652\.5,[\s\S]*?framed: true,[\s\S]*?\} as const;/);
  assert.doesNotMatch(screen, /narrowHeight/);

  for (const path of SECTIONS) {
    assert.match(read(path), /<Screen \{\.\.\.DEMO_SCREEN\}[^>]*>/, `${path} must spread DEMO_SCREEN`);
  }

  assert.match(screen, /showWidgets = true/);
  assert.match(read('site/components/sections/Demo.tsx'), /showWidgets=\{showWidgets\}/);
  assert.match(read('site/components/sections/Look.tsx'), /picture\.src = asset\('\/sea\/coast\.jpg'\);/);
  const stage = read('site/components/sections/Stage.tsx');
  assert.doesNotMatch(stage, /slide\.wallpaper/);
  assert.doesNotMatch(stage, /wallpaper: '/);
});
