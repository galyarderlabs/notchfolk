// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assetManifest } from '../asset-manifest.mjs';
import * as exportScript from '../scripts/export.mjs';

const { mediaDestination, validateRelativeTarget } = exportScript;

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(siteRoot, '..');

test('generated targets are limited to the approved paths', () => {
  for (const target of ['docs/index.html', 'docs/changelog', 'docs/_next']) {
    assert.equal(validateRelativeTarget(target), target);
  }
  for (const target of ['../outside', '/tmp', 'docs/other', 'docs/changelog/extra', '']) {
    assert.throws(() => validateRelativeTarget(target), /Refusing generated target/);
  }
});

test('media destinations cannot escape the generated media root', () => {
  const outDir = path.join(repoRoot, 'site', 'out');
  assert.equal(
    mediaDestination(outDir, 'icon.svg'),
    path.join(outDir, '_next', 'static', 'media', 'icon.svg'),
  );
  assert.throws(() => mediaDestination(outDir, '../secret'), /Refusing media path/);
  assert.throws(() => mediaDestination(outDir, '/etc/passwd'), /Refusing media path/);
});

test('development preparation preserves the exported media guards', () => {
  assert.equal(typeof exportScript.prepareAssets, 'function');
  assert.equal(typeof exportScript.cleanDevelopmentAssets, 'function');
  assert.throws(() => exportScript.mediaDestination('/tmp/notchfolk', '../secret'), /Refusing media path/);
  assert.throws(() => exportScript.mediaDestination('/tmp/notchfolk', '/etc/passwd'), /Refusing media path/);
});

test('manifest names are unique and every source is canonical', () => {
  const names = new Set();
  for (const entry of assetManifest) {
    assert.ok(!names.has(entry.name), entry.name);
    names.add(entry.name);
    assert.ok(!entry.source.startsWith('refs/'));
    assert.ok(existsSync(path.join(repoRoot, entry.source)), entry.source);
  }
});
