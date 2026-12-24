// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assetManifest } from '../asset-manifest.mjs';

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(siteRoot, '..');
const read = (name) => readFileSync(path.join(siteRoot, name), 'utf8');

test('routes use real release content and canonical assets', () => {
  const page = read('app/page.tsx');
  assert.match(page, /1\.9\.0/);
  assert.match(page, /Linux\/GNOME/);
  assert.match(page, /assetPath\('icon\.svg'\)/);
  const changelog = read('app/changelog/page.tsx');
  assert.match(changelog, /CHANGELOG\.md/);
  assert.match(changelog, /readFileSync/);
});

test('manifest sources exist and exclude reference captures', () => {
  assert.ok(assetManifest.length >= 3);
  for (const entry of assetManifest) {
    assert.ok(!entry.source.startsWith('refs/'));
    assert.ok(!entry.name.startsWith('/'));
    assert.ok(!entry.name.includes('..'));
    assert.ok(existsSync(path.join(repoRoot, entry.source)), entry.source);
  }
});

test('layout and styles use the canonical font', () => {
  const css = read('app/globals.css');
  assert.match(css, /@import "tailwindcss";/);
  assert.match(css, /\/notchfolk\/_next\/static\/media\/fonts\/InterVariable\.ttf/);
});

test('the minimal route mounts two independent client islands', () => {
  const page = read('app/page.tsx');
  assert.match(page, /IslandDemo/);
  assert.match(page, /1\.9\.0/);
  assert.match(page, /Linux\/GNOME/);
  const demo = read('components/island/IslandDemo.tsx');
  assert.ok((demo.match(/createDemoContext/g) ?? []).length >= 2);
  assert.equal((demo.match(/useState\(\(\) => createDemoContext/g) ?? []).length, 2);
  assert.match(demo, /page: 'music'/);
  assert.match(demo, /page: 'focus'/);
  assert.match(demo, /Start demo call/);
  assert.match(demo, /End demo call/);
  assert.match(demo, /call\/set-active/);
  assert.doesNotMatch(demo, /second\.dispatch|localStorage|fetch\(|D-Bus|wire\.js|shapes\.js|window\./);
});

test('VanillaPage returns mount cleanup and Frame uses an external store', () => {
  const vanilla = read('components/island/VanillaPage.tsx');
  assert.match(vanilla, /return mount\(/);
  assert.match(vanilla, /rendererForPage/);
  assert.match(vanilla, /\[context, page\]/);
  const frame = read('components/island/IslandFrame.tsx');
  assert.match(frame, /useSyncExternalStore/);
  assert.match(frame, /availablePages/);
  assert.match(frame, /useId/);
  assert.match(frame, /nfk-i/);
  assert.match(frame, /nfk-shell nfk-real/);
  assert.doesNotMatch(frame, /document\.addEventListener\(['"]click|notchfolkIsland/);
});

test('Frame tabs have unique ARIA relationships and scoped keyboard selection', () => {
  const frame = read('components/island/IslandFrame.tsx');
  for (const pattern of [/role="tablist"/, /role="tab"/, /role="tabpanel"/, /aria-selected/, /aria-controls/,
    /aria-labelledby/, /tabIndex/, /ArrowLeft/, /ArrowRight/, /Home/, /End/, /island\/page/, /island\/open/, /island\/close/]) {
    assert.match(frame, pattern);
  }
  assert.match(frame, /querySelector/);
  assert.doesNotMatch(frame, /page === 'lyrics'|page: 'lyrics'/);
});

test('client sources and styles preserve the runtime boundary', () => {
  for (const name of ['VanillaPage.tsx', 'IslandFrame.tsx', 'IslandDemo.tsx']) {
    const source = read(`components/island/${name}`);
    assert.match(source, /^\/\/ SPDX-License-Identifier: GPL-3\.0-or-later\n\/\/ Copyright \(C\) 2026 Galyarder Labs\n'use client';/);
  }
  const types = read('components/island/types.ts');
  assert.match(types, /ReturnType<typeof createDemoContext>/);
  assert.match(types, /ReturnType<IslandContext\['getState'\]>/);
  const css = read('app/globals.css');
  assert.match(css, /@import "\.\.\/components\/island\/island\.css";/);
  const layout = read('app/layout.tsx');
  assert.match(layout, /<link rel="stylesheet" href=\{assetPath\('island\/real-scoped\.css'\)\} \/>/);
  assert.ok(assetManifest.some(entry => entry.name === 'island/real-scoped.css' && entry.source === 'docs/island/real-scoped.css'));
  const island = read('components/island/island.css');
  assert.match(island, /overflow-x:\s*auto/);
  assert.match(island, /opacity:\s*\.45/);
  assert.match(island, /prefers-reduced-motion:\s*reduce/);
  assert.match(island, /:focus-visible/);
});

test('every frame tab icon resolves to a canonical manifest entry', () => {
  const frame = read('components/island/IslandFrame.tsx');
  const names = new Set(assetManifest.map(entry => entry.name));
  const icons = [...frame.matchAll(/icon: '([^']+)'/g)].map(match => `icons/${match[1]}.svg`);
  assert.equal(icons.length, 20);
  assert.equal(new Set(icons).size, icons.length);
  for (const icon of icons) assert.ok(names.has(icon), icon);
});

test('web demo behavior and network limits are documented', () => {
  const spec = readFileSync(path.join(repoRoot, 'docs/product-spec.md'), 'utf8');
  const security = readFileSync(path.join(repoRoot, 'SECURITY.md'), 'utf8');
  const readme = read('README.md');
  assert.match(spec, /Web demo runtime/);
  assert.match(spec, /memory-only/);
  assert.match(security, /website demo/i);
  assert.match(security, /same-origin static/i);
  assert.match(readme, /127\.0\.0\.1/);
  assert.match(readme, /--ignore-scripts/);
});

test('web demo README records its commands and export boundary', () => {
  const readme = read('README.md');
  for (const command of [
    'npm ci --ignore-scripts',
    'npm test',
    'npm run lint',
    'npm run typecheck',
    'npm run build',
    'npm audit',
    'npm run dev -- --hostname 127.0.0.1 --port 8766'
  ]) {
    assert.ok(readme.includes(command), command);
  }
  assert.match(readme, /memory-only/);
  assert.match(readme, /public\/_next\/static\/media/);
  assert.match(readme, /npm run export/);
  assert.match(readme, /forbidden/i);
  assert.match(readme, /landing parity/i);
});

test('control inventory records browser evidence and remaining verification boundaries', () => {
  const inventory = readFileSync(path.join(repoRoot, 'docs/island/demo/control-inventory.md'), 'utf8');
  assert.match(inventory, /Task 11 \| `3b14707cce43`/);
  assert.match(inventory, /`399402961ee5`/);
  assert.match(inventory, /`68ee09bd388f`/);
  assert.match(inventory, /Manual GNOME verification \| Not run/);
  assert.match(inventory, /Interactive browser verification \| Passed with limits/);
  assert.match(inventory, /184\/184 enabled control keys/);
  assert.match(inventory, /synthetic `document\.hidden\/visibilitychange`/);
  assert.match(inventory, /External AUR publication \| Not run/);
  assert.match(inventory, /Landing parity \| Passed with limits/);
});
