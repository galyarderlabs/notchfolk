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
