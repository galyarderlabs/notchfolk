// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const exists = path => existsSync(resolve(root, path));

test('NixOS flake and module files stay removed', () => {
  for (const path of ['flake.nix', 'flake.lock', 'nix', 'NIXOS.md'])
    assert.equal(exists(path), false, `${path} should stay removed`);
});

test('current installation docs do not link to NixOS', () => {
  for (const path of ['README.md', 'docs/install.md']) {
    assert.doesNotMatch(read(path), /NIXOS\.md|nixos-rebuild|home-manager|Home Manager|NixOS/);
  }
});

test('CI does not invoke Nix commands', () => {
  const workflows = readdirSync(resolve(root, '.github/workflows'));
  for (const name of workflows) {
    const source = read(`.github/workflows/${name}`);
    assert.doesNotMatch(source, /nix build|nix flake|nixos-rebuild|home-manager/);
  }
});

test('obsolete Nix packaging test is replaced by platform-neutral coverage', () => {
  assert.equal(exists('tests/extension/nixPackaging.test.js'), false,
    'the obsolete Nix packaging test must be renamed');
  assert.equal(exists('tests/extension/mcpScripts.test.js'), true,
    'the platform-independent MCP script test must remain');
});
