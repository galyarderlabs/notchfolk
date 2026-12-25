// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assetManifest } from '../asset-manifest.mjs';
import * as exportScript from '../scripts/export.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const required = [
  'island/real-scoped.css',
  'icons/notchfolk-music.svg',
  'icons/notchfolk-play-symbolic.svg',
  'icons/notchfolk-mic-off-symbolic.svg',
  'icons/notchfolk-bell-off.svg',
  'icons/notchfolk-lyrics-fill.svg',
  'icons/notchfolk-output-fill.svg',
  'icons/notchfolk-pin-fill.svg',
  'icons/notchfolk-search.svg',
  'icons/notchfolk-water.svg',
  'icons/notchfolk-sun-symbolic.svg',
  'icons/notchfolk-cloud-symbolic.svg',
  'icons/notchfolk-moon.svg',
  'icons/notchfolk-home.svg',
  'icons/notchfolk-calendar.svg',
  'icons/notchfolk-tasks.svg',
  'icons/notchfolk-gauge.svg',
  'icons/notchfolk-devices.svg',
  'icons/notchfolk-headphones.svg',
  'icons/notchfolk-heartbeat.svg',
  'icons/notchfolk-water-tab.svg',
  'icons/notchfolk-bell-fill.svg',
  'icons/notchfolk-calendar-fill.svg',
  'icons/notchfolk-home-fill.svg',
  'icons/notchfolk-tasks-fill.svg',
  'icons/notchfolk-timer-fill.svg',
  'icons/notchfolk-pin.svg',
  'covers/bleachers.png',
  'covers/avatar.png',
];

test('manifest contains unique canonical runtime assets and no reference captures', () => {
  const names = assetManifest.map((entry) => entry.name);
  assert.equal(new Set(names).size, names.length);
  for (const name of required) assert.ok(names.includes(name), name);
  for (const entry of assetManifest) {
    assert.ok(!entry.source.startsWith('refs/'), entry.source);
    assert.ok(!path.isAbsolute(entry.name), entry.name);
    assert.ok(!entry.name.split('/').includes('..'), entry.name);
    const source = path.join(repo, entry.source);
    assert.ok(existsSync(source), entry.source);
    const relative = path.relative(repo, realpathSync(source));
    assert.ok(relative && !relative.startsWith('..') && !path.isAbsolute(relative), entry.source);
  }
});

test('development mirror removes stale files and copies canonical bytes', (t) => {
  const out = mkdtempSync(path.join(tmpdir(), 'notchfolk-assets-'));
  const fresh = mkdtempSync(path.join(tmpdir(), 'notchfolk-assets-fresh-'));
  t.after(() => {
    rmSync(out, { recursive: true, force: true });
    rmSync(fresh, { recursive: true, force: true });
  });
  const media = path.join(out, '_next', 'static', 'media');
  mkdirSync(media, { recursive: true });
  writeFileSync(path.join(media, 'stale.svg'), 'stale');

  assert.equal(typeof exportScript.prepareAssets, 'function');
  exportScript.prepareAssets(out);

  assert.equal(existsSync(path.join(media, 'stale.svg')), false);
  assert.equal(
    readFileSync(path.join(media, 'icons/notchfolk-music.svg'), 'utf8'),
    readFileSync(path.join(repo, 'docs/icons/notchfolk-music.svg'), 'utf8'),
  );
  assert.deepEqual(
    JSON.parse(readFileSync(path.join(media, 'manifest.json'), 'utf8')),
    assetManifest.map(({ name, source }) => ({ name, source })),
  );
  assert.doesNotThrow(() => exportScript.prepareAssets(fresh));
  assert.ok(existsSync(path.join(fresh, '_next/static/media/icons/notchfolk-music.svg')));

  assert.equal(typeof exportScript.cleanDevelopmentAssets, 'function');
  exportScript.cleanDevelopmentAssets(out);
  assert.equal(existsSync(path.join(out, '_next')), false);
  assert.doesNotThrow(() => exportScript.cleanDevelopmentAssets(out));
  exportScript.cleanDevelopmentAssets(fresh);
  assert.equal(existsSync(path.join(fresh, '_next')), false);
});
