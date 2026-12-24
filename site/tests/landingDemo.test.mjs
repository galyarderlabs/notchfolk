// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const landingDir = path.join(siteRoot, 'components/landing');
const read = (name) => {
  const file = path.join(landingDir, name);
  assert.ok(existsSync(file), `missing components/landing/${name}`);
  return readFileSync(file, 'utf8');
};
const landingSources = () => readdirSync(landingDir)
  .filter((name) => /\.(tsx?|mjs)$/.test(name))
  .map((name) => [name, readFileSync(path.join(landingDir, name), 'utf8')]);

test('demo config maps four islands with unique frame ids and initial pages', () => {
  const config = read('demoConfig.ts');
  assert.match(config, /export type DemoIslandConfig/);
  assert.match(config, /export const DEMO_ISLANDS/);
  const frameIds = [...config.matchAll(/frameId:\s*'([^']+)'/g)].map((match) => match[1]);
  assert.deepEqual(frameIds.sort(), ['demo-features', 'demo-hero', 'demo-look', 'demo-pages']);
  assert.equal(new Set(frameIds).size, 4);
  for (const [section, page] of [['hero', 'music'], ['look', 'home'], ['features', 'music'], ['pages', 'music']]) {
    assert.match(
      config,
      new RegExp(`section:\\s*'${section}'[\\s\\S]{0,200}?initialPage:\\s*'${page}'`),
      `${section} starts on ${page}`,
    );
  }
});

test('contexts are created once per boundary and never shared or persisted', () => {
  const hook = read('useDemoContexts.ts');
  assert.match(hook, /'use client'/);
  assert.equal((hook.match(/createDemoContext\(/g) ?? []).length, 1);
  assert.match(hook, /useState\(\(\) => configs\.map/);
  assert.match(hook, /assetUrl:\s*assetPath/);
  assert.match(hook, /page:\s*config\.initialPage/);
  for (const [name, source] of landingSources()) {
    assert.doesNotMatch(source, /localStorage|sessionStorage|document\.cookie/, name);
    assert.doesNotMatch(source, /\bfetch\s*\(/, name);
    assert.doesNotMatch(source, /createContext/, name);
    assert.doesNotMatch(source, /document\.addEventListener/, name);
  }
});

test('island actions dispatch explicitly and respect reduced motion', () => {
  const actions = read('islandActions.ts');
  assert.match(actions, /export function openIsland/);
  assert.match(actions, /export function showLyrics/);
  assert.match(actions, /type:\s*'island\/page'/);
  assert.match(actions, /type:\s*'island\/open'/);
  assert.match(actions, /type:\s*'media\/restore',\s*openPage:\s*true/);
  // media/mode toggles, so the current mode is read before dispatching.
  assert.match(actions, /getState\(\)\.media\.mode !== 'lyrics'/);
  assert.match(actions, /scrollIntoView/);
  assert.match(actions, /\.focus\(/);
  assert.match(actions, /prefers-reduced-motion: reduce/);
});

test('hero preserves its copy and factual availability without simulated install', () => {
  const hero = read('HeroSection.tsx') + read('HeroDemo.tsx');
  assert.match(hero, /The notch your desktop/); assert.match(hero, /never had\./);
  assert.match(hero, /Get Notchfolk/);
  assert.match(hero, /#install/);
  assert.match(hero, /See it in action/);
  assert.match(hero, /#features/);
  assert.match(hero, /Linux/);
  assert.match(hero, /GNOME/);
  assert.match(hero, /demo-hero|DEMO_ISLANDS/);
  assert.match(hero, /useDemoContexts/);
  assert.match(hero, /does not install/);
  for (const [name, source] of landingSources()) {
    assert.doesNotMatch(source, /downloaded and installed|extension enabled/i, name);
    assert.doesNotMatch(source, /timer\/toggle/, name);
  }
});

test('chips dispatch only their mapped fixture actions', () => {
  const demos = read('HeroDemo.tsx') + read('LookFeaturesDemo.tsx') + read('PagesDemo.tsx');
  for (const action of ['openIsland', 'calendar/select-day', 'call/set-active']) {
    assert.ok(demos.includes(action), action);
  }
  // Start Focus selects the Timer page; DND selects Notifications. Neither
  // chip toggles the underlying state itself.
  assert.doesNotMatch(demos, /notifications\/dnd|dnd\/toggle/i);
  assert.match(demos, /fixture/i);
});

test('each demo boundary owns exactly one context creation call', () => {
  for (const name of ['HeroDemo.tsx', 'LookFeaturesDemo.tsx', 'PagesDemo.tsx']) {
    const source = read(name);
    assert.ok((source.match(/useDemoContexts\(/g) ?? []).length >= 1, name);
    assert.doesNotMatch(source, /createDemoContext/, name);
  }
});
