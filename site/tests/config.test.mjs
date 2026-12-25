// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(path.join(siteRoot, name), 'utf8');
const nextConfig = (await import('../next.config.mjs')).default;

test('package pins the approved stack and commands', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.packageManager, 'npm@10.9.9');
  assert.equal(pkg.dependencies.next, '16.5.3');
  assert.equal(pkg.dependencies.react, '19.3.1');
  assert.equal(pkg.dependencies['react-dom'], '19.3.1');
  assert.equal(pkg.devDependencies.typescript, '5.9.3');
  assert.equal(pkg.devDependencies.tailwindcss, '4.3.5');
  assert.equal(pkg.devDependencies['@tailwindcss/postcss'], '4.3.5');
  assert.equal(pkg.devDependencies.postcss, '8.5.35');
  assert.equal(pkg.devDependencies.eslint, '10.17.0');
  assert.equal(pkg.devDependencies['eslint-config-next'], '16.5.3');
  assert.equal(pkg.devDependencies['@types/node'], '22.20.8');
  assert.equal(pkg.devDependencies['@types/react'], '19.3.4');
  assert.equal(pkg.devDependencies['@types/react-dom'], '19.3.0');
  assert.equal(pkg.scripts.dev, 'node scripts/export.mjs --prepare-dev && next dev');
  assert.equal(pkg.scripts.build, 'node scripts/export.mjs --clean-dev && next build && node scripts/export.mjs --assets');
  assert.equal(pkg.scripts.predev, undefined);
  assert.equal(pkg.scripts.prebuild, undefined);
  assert.equal(pkg.scripts.lint, 'eslint .');
  assert.equal(pkg.scripts.typecheck, 'next typegen && tsc --noEmit');
  assert.equal(pkg.scripts.test, 'node --experimental-default-type=module --test tests/*.test.mjs');
  assert.equal(pkg.scripts.export, 'node scripts/export.mjs --clean && npm run build && node scripts/export.mjs --export');
});

test('Next config uses the documented static export settings', () => {
  assert.equal(nextConfig.output, 'export');
  assert.equal(nextConfig.basePath, '/notchfolk');
  assert.equal(nextConfig.trailingSlash, true);
  assert.equal(nextConfig.images.unoptimized, true);
  assert.equal(nextConfig.turbopack.root, path.resolve(siteRoot, '..'));
});

test('tool configuration keeps scripts blocked and uses official defaults', () => {
  assert.match(read('.npmrc'), /^ignore-scripts=true$/m);
  assert.match(read('.gitignore'), /^node_modules\/$/m);
  assert.match(read('.gitignore'), /^\.next\/$/m);
  assert.match(read('.gitignore'), /^out\/$/m);
  assert.match(read('.gitignore'), /^public\/_next\/static\/media\/$/m);
  assert.match(read('postcss.config.mjs'), /@tailwindcss\/postcss/);
  assert.match(read('eslint.config.mjs'), /core-web-vitals/);
  assert.match(read('eslint.config.mjs'), /eslint-config-next\/typescript/);
  assert.match(read('tsconfig.json'), /"strict": true/);
});

test('React integration adds no dependency or browser runtime fallback', () => {
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  const expected = ['next', 'react', 'react-dom'];
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), expected);
  assert.deepEqual(Object.keys(lock.packages[''].dependencies).sort(), expected);
  for (const name of ['VanillaPage.tsx', 'IslandFrame.tsx', 'IslandDemo.tsx']) {
    const source = read(`components/island/${name}`);
    assert.doesNotMatch(source, /refs\/isle|chromiumSandbox|playwright|localStorage|fetch\(/);
  }
});
