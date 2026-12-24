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
const read = (name) => {
  const file = path.join(siteRoot, name);
  assert.ok(existsSync(file), `missing ${name}`);
  return readFileSync(file, 'utf8');
};

test('release source carries the exact factual 1.9.0 values', () => {
  const release = read('lib/release.server.ts');
  assert.match(release, /version:\s*'1\.9\.0'/);
  assert.match(release, /tag:\s*'v1\.9\.0'/);
  assert.match(release, /name:\s*'Notchfolk 1\.9\.0'/);
  assert.match(release, /published:\s*'2026-12-22'/);
  assert.match(release, /https:\/\/github\.com\/galyarderlabs\/notchfolk\/releases\/tag\/v1\.9\.0/);
  assert.match(release, /releases\/download\/v1\.9\.0\/notchfolk_1\.9\.0_amd64\.deb/);
  assert.match(release, /releases\/download\/v1\.9\.0\/notchfolk-1\.9\.0-1\.x86_64\.rpm/);
  assert.match(release, /releases\/download\/v1\.9\.0\/notchfolk-1\.9\.0-x86_64-linux\.tar\.gz/);
  assert.match(release, /INSTALL_COMMAND\s*=\s*'curl -fsSL https:\/\/raw\.githubusercontent\.com\/galyarderlabs\/notchfolk\/main\/get\.sh \| bash'/);
  assert.doesNotMatch(release, /windows/i);
});

test('header keeps the observed order, real links, and accessible names', () => {
  const header = read('components/landing/SiteHeader.tsx');
  assert.match(header, /<header[\s>]/);
  assert.match(header, /<nav[\s>]/);
  for (const href of ['/notchfolk/', '#new', '#features', '#assistant', '#pages', '#install', '/notchfolk/changelog/']) {
    assert.ok(header.includes(`'${href}'`) || header.includes(`"${href}"`), href);
  }
  for (const label of ['Look', 'Features', 'Assistant', 'Pages', 'Install', 'Changelog']) {
    assert.match(header, new RegExp(`\\b${label}\\b`), label);
  }
  assert.match(header, /aria-label="[^"]*coffee/i);
  assert.match(header, /aria-label="[^"]*github/i);
  assert.doesNotMatch(header, /windows/i);
});

test('metadata is factual Linux/GNOME 1.9.0 with the canonical banner', () => {
  const layout = read('app/layout.tsx');
  assert.match(layout, /metadataBase/);
  assert.match(layout, /https:\/\/galyarderlabs\.github\.io\/notchfolk\//);
  assert.match(layout, /canonical/);
  assert.match(layout, /images\/banner\.png/);
  assert.match(layout, /2240/);
  assert.match(layout, /1120/);
  assert.match(layout, /Linux/);
  assert.match(layout, /GNOME/);
  assert.match(layout, /1\.9\.0|RELEASE\.version/);
  assert.doesNotMatch(layout, /windows/i);
  assert.doesNotMatch(layout, /og\.jpg/);
});

test('page composition carries SoftwareApplication JSON-LD from the release source', () => {
  const page = read('app/page.tsx');
  assert.match(page, /SoftwareApplication/);
  assert.match(page, /operatingSystem:\s*'Linux \(GNOME Shell 46/);
  assert.match(page, /softwareVersion:\s*RELEASE\.version/);
  assert.match(page, /downloadUrl:\s*RELEASE\.url/);
  assert.match(page, /images\/banner\.png/);
});

test('landing asset manifest entries exist on disk and exclude references', () => {
  const names = new Set(assetManifest.map((entry) => entry.name));
  for (const name of [
    'images/banner.png', 'images/footer.png', 'images/notch.png', 'images/music.png',
    'shots/desktop-assistant.webp', 'shots/desktop-charging.webp', 'shots/desktop-devices.webp',
    'shots/desktop-lyrics.webp', 'shots/desktop-rest.webp',
    'shots/page-devices.webp', 'shots/page-lyrics.webp', 'shots/page-music.webp',
    'shots/pill-charging.webp', 'shots/pill-message.webp', 'shots/pill-song.webp',
    'covers/sunset.webp', 'covers/tide.webp',
    'icons/notchfolk-gemini.svg', 'icons/notchfolk-openai.svg',
    'icons/notchfolk-sparkle-symbolic.svg',
  ]) {
    assert.ok(names.has(name), name);
  }
  for (const entry of assetManifest) {
    assert.ok(!entry.source.startsWith('refs/'), entry.source);
    assert.ok(!entry.name.startsWith('/'), entry.name);
    assert.ok(!entry.name.includes('..'), entry.name);
    assert.ok(existsSync(path.join(repoRoot, entry.source)), entry.source);
  }
});

test('section heading is semantic eyebrow plus title markup', () => {
  const heading = read('components/landing/SectionHeading.tsx');
  assert.match(heading, /eyebrow/);
  assert.match(heading, /title/);
  assert.match(heading, /<h2[\s>]/);
});
