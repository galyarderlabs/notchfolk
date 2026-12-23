// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assetManifest } from '../asset-manifest.mjs';

const GENERATED_TARGETS = new Set(['docs/index.html', 'docs/changelog', 'docs/_next']);
const scriptPath = fileURLToPath(import.meta.url);
const siteRoot = path.resolve(path.dirname(scriptPath), '..');
const repoRoot = path.resolve(siteRoot, '..');

export function validateRelativeTarget(relative) {
  if (!GENERATED_TARGETS.has(relative)) {
    throw new Error(`Refusing generated target: ${relative}`);
  }
  return relative;
}

export function mediaDestination(outDir, name) {
  const mediaRoot = path.join(outDir, '_next', 'static', 'media');
  const destination = path.resolve(mediaRoot, name);
  const relative = path.relative(mediaRoot, destination);
  if (path.isAbsolute(name) || !relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Refusing media path: ${name}`);
  }
  return destination;
}

function isInside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative && !relative.startsWith('..') && !path.isAbsolute(relative);
}

function assertOwnedTarget(relative) {
  validateRelativeTarget(relative);
  const docsRoot = realpathSync(path.join(repoRoot, 'docs'));
  const target = path.resolve(repoRoot, relative);
  const resolved = existsSync(target) ? realpathSync(target) : realpathSync(path.dirname(target));
  if (!isInside(docsRoot, resolved)) {
    throw new Error(`Refusing target outside docs: ${relative}`);
  }
  const tracked = execFileSync('git', ['ls-files', '--', relative], {
    cwd: repoRoot,
    encoding: 'utf8',
  }).trim();
  if (!tracked) {
    throw new Error(`Refusing untracked generated target: ${relative}`);
  }
  return target;
}

export function copyManifestAssets(outDir) {
  const manifest = assetManifest.map((entry) => {
    const candidate = path.resolve(repoRoot, entry.source);
    if (!isInside(repoRoot, candidate) || !existsSync(candidate)) {
      throw new Error(`Missing canonical asset: ${entry.source}`);
    }
    const source = realpathSync(candidate);
    if (!isInside(repoRoot, source)) {
      throw new Error(`Refusing asset outside repository: ${entry.source}`);
    }
    const destination = mediaDestination(outDir, entry.name);
    mkdirSync(path.dirname(destination), { recursive: true });
    copyFileSync(source, destination);
    return { name: entry.name, source: entry.source };
  });
  writeFileSync(
    mediaDestination(outDir, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
}

export function prepareAssets(outDir) {
  const root = path.resolve(outDir);
  const mediaRoot = path.join(root, '_next', 'static', 'media');
  const relative = path.relative(root, mediaRoot);
  if (relative !== path.join('_next', 'static', 'media')) {
    throw new Error(`Refusing asset output: ${mediaRoot}`);
  }
  if (existsSync(mediaRoot)) {
    rmSync(mediaRoot, { recursive: true, force: false });
  }
  copyManifestAssets(root);
}

export function cleanDevelopmentAssets(outDir) {
  const root = path.resolve(outDir);
  const generatedRoot = path.join(root, '_next');
  const relative = path.relative(root, generatedRoot);
  if (relative !== '_next') {
    throw new Error(`Refusing development output: ${generatedRoot}`);
  }
  if (existsSync(generatedRoot)) {
    rmSync(generatedRoot, { recursive: true, force: false });
  }
}

export function cleanOutput() {
  const pkg = JSON.parse(readFileSync(path.join(siteRoot, 'package.json'), 'utf8'));
  if (pkg.name !== 'notchfolk-site') {
    throw new Error('Refusing to clean an unowned output directory');
  }
  const outDir = path.join(siteRoot, 'out');
  const resolvedSite = realpathSync(siteRoot);
  const resolvedOut = existsSync(outDir) ? realpathSync(outDir) : path.join(resolvedSite, 'out');
  if (path.dirname(resolvedOut) !== resolvedSite || path.basename(resolvedOut) !== 'out') {
    throw new Error(`Refusing output path: ${resolvedOut}`);
  }
  if (existsSync(resolvedOut)) {
    rmSync(resolvedOut, { recursive: true, force: false });
  }
}

export function exportSite() {
  const outDir = path.join(siteRoot, 'out');
  for (const required of ['index.html', 'changelog/index.html', '_next']) {
    if (!existsSync(path.join(outDir, required))) {
      throw new Error(`Missing build output: ${required}`);
    }
  }

  copyManifestAssets(outDir);

  const targets = [
    { relative: 'docs/index.html', source: path.join(outDir, 'index.html'), directory: false },
    { relative: 'docs/changelog', source: path.join(outDir, 'changelog'), directory: true },
    { relative: 'docs/_next', source: path.join(outDir, '_next'), directory: true },
  ];

  for (const target of targets) {
    assertOwnedTarget(target.relative);
  }

  for (const target of targets) {
    const destination = assertOwnedTarget(target.relative);
    if (target.directory) {
      rmSync(destination, { recursive: true, force: false });
      cpSync(target.source, destination, { recursive: true });
    } else {
      copyFileSync(target.source, destination);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  const command = process.argv[2];
  if (command === '--clean') {
    cleanOutput();
  } else if (command === '--clean-dev') {
    cleanDevelopmentAssets(path.join(siteRoot, 'public'));
  } else if (command === '--prepare-dev') {
    prepareAssets(path.join(siteRoot, 'public'));
  } else if (command === '--assets') {
    copyManifestAssets(path.join(siteRoot, 'out'));
  } else if (command === '--export') {
    exportSite();
  } else {
    throw new Error('Expected --clean, --clean-dev, --prepare-dev, --assets, or --export');
  }
}
