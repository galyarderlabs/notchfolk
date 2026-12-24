// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// Post-build SSR verification for the landing page, with no new
// dependencies. Reads site/out/index.html, strips <script> payloads (the
// RSC stream repeats markup and must not count as rendered DOM), collects
// the actual data-landing-id attributes, and checks them against the
// manifest: no duplicates in the initial state, no removed ID, and the
// initial set equals the manifest records verified in the `initial`
// state. Full union coverage across conditional states (open, lyrics,
// faq, ...) is a browser assertion, not this script's job.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANDING_RECORDS, REMOVED_LANDING_IDS } from '../components/landing/landingManifest.mjs';

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const exportPath = path.join(siteRoot, 'out', 'index.html');

let html;
try {
  html = readFileSync(exportPath, 'utf8');
} catch {
  console.error(`verify-landing-export: cannot read ${exportPath}; run the site build first`);
  process.exit(1);
}

const ssr = html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
const found = [...ssr.matchAll(/data-landing-id="(L\d{3})"/g)].map((match) => match[1]);

const failures = [];

const counts = new Map();
for (const id of found) counts.set(id, (counts.get(id) ?? 0) + 1);
for (const [id, count] of counts) {
  if (count > 1) failures.push(`duplicate data-landing-id ${id} (${count} times) in initial SSR HTML`);
}

const removed = new Set(REMOVED_LANDING_IDS);
for (const id of counts.keys()) {
  if (removed.has(id)) failures.push(`removed landing ID ${id} present in initial SSR HTML`);
}

const expectedInitial = new Set(
  LANDING_RECORDS
    .filter((record) => record.disposition !== 'remove' && record.states.includes('initial'))
    .map((record) => record.id),
);
for (const id of expectedInitial) {
  if (!counts.has(id)) failures.push(`missing initial landing ID ${id} in SSR HTML`);
}
for (const id of counts.keys()) {
  if (!expectedInitial.has(id) && !removed.has(id)) {
    failures.push(`unexpected landing ID ${id} in initial SSR HTML (not an initial manifest record)`);
  }
}

if (failures.length > 0) {
  console.error(`verify-landing-export: ${failures.length} failure(s)`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(
  `verify-landing-export: ${found.length} initial landing IDs, ` +
  `${expectedInitial.size} expected, 0 duplicates, 0 removed`,
);
