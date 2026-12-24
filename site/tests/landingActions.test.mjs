// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => {
  const file = path.join(siteRoot, name);
  assert.ok(existsSync(file), `missing ${name}`);
  return readFileSync(file, 'utf8');
};

test('shared disclosure wires a unique expanded/controls relationship', () => {
  const disclosure = read('components/landing/Disclosure.tsx');
  assert.match(disclosure, /'use client'/);
  assert.match(disclosure, /useId/);
  assert.match(disclosure, /aria-expanded=\{open\}/);
  assert.match(disclosure, /aria-controls=\{panel\}/);
  assert.match(disclosure, /data-landing-id=\{landingId\}/);
  assert.match(disclosure, /hidden=\{!open\}/);
  assert.match(disclosure, /type="button"/);
});

test('clipboard copy runs only from a gesture with success and failure text', () => {
  const actions = read('components/landing/InstallActions.tsx');
  assert.match(actions, /'use client'/);
  assert.match(actions, /navigator\.clipboard\.writeText\(INSTALL_COMMAND\)/);
  assert.match(actions, /onClick/);
  assert.match(actions, /copied/i);
  assert.match(actions, /fail|couldn.t|unable|not available/i);
  // The command stays selectable when the Clipboard API is unavailable.
  assert.match(actions, /INSTALL_COMMAND/);
  assert.doesNotMatch(actions, /clipboard\.read/);
  // No copy attempt outside the click handler: exactly one writeText call.
  assert.equal((actions.match(/writeText\(INSTALL_COMMAND\)/g) ?? []).length, 1);
});

test('faq list reuses the shared disclosure in document flow', () => {
  const list = read('components/landing/FaqList.tsx');
  assert.match(list, /from '\.\/Disclosure'/);
  assert.match(list, /landingId=\{item\.id\}/);
  assert.doesNotMatch(list, /absolute|fixed/);
});

test('landing css contains responsive, focus, and reduced-motion foundations', () => {
  const css = read('components/landing/landing.css');
  assert.match(css, /\.landing-main\s*\{[^}]*max-width:\s*none/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  const globals = read('app/globals.css');
  const page = read('app/page.tsx');
  assert.ok(globals.includes('landing.css') || page.includes('landing.css'),
    'landing.css is imported by globals.css or page.tsx');
});

test('header is width-capped responsively with no uninventoried menu button', () => {
  const header = read('components/landing/SiteHeader.tsx');
  const css = existsSync(path.join(siteRoot, 'components/landing/landing.css'))
    ? read('components/landing/landing.css') : '';
  assert.match(header + css, /min\(720px|max-w-\[720px\]|max-width:\s*720px/);
  assert.doesNotMatch(header, /aria-label="[^"]*menu/i);
});

test('export verifier strips scripts and compares against the manifest', () => {
  const verifier = read('scripts/verify-landing-export.mjs');
  assert.match(verifier, /out.*index\.html|index\.html/);
  assert.match(verifier, /<script/);
  assert.match(verifier, /data-landing-id/);
  assert.match(verifier, /LANDING_RECORDS/);
  assert.match(verifier, /REMOVED_LANDING_IDS/);
  assert.match(verifier, /duplicate/);
  assert.match(verifier, /process\.exit\(1\)/);
});
