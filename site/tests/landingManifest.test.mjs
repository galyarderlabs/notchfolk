// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANDING_RECORDS, REMOVED_LANDING_IDS } from '../components/landing/landingManifest.mjs';

const id = (number) => `L${String(number).padStart(3, '0')}`;
const expectedRemoved = [
  42, 69, 70, ...Array.from({ length: 32 }, (_, index) => 91 + index), 124, 164,
].map(id);

test('the landing manifest covers every audited record exactly once', () => {
  assert.equal(LANDING_RECORDS.length, 164);
  assert.equal(new Set(LANDING_RECORDS.map((record) => record.id)).size, 164);
  for (let number = 1; number <= 164; number += 1) {
    assert.ok(LANDING_RECORDS.some((record) => record.id === id(number)), id(number));
  }
  assert.deepEqual([...REMOVED_LANDING_IDS].sort(), [...expectedRemoved].sort());
  assert.equal(REMOVED_LANDING_IDS.length, 37);
  assert.equal(LANDING_RECORDS.filter((record) => record.disposition !== 'remove').length, 127);
});

test('every record has an owning component, dispositions, actions, and browser states', () => {
  const dispositions = new Set(['web', 'local', 'source-fixture', 'disabled-gnome', 'static', 'remove']);
  const actions = new Set(['href', 'fragment', 'none', 'remove', 'island/page', 'island/open',
    'island/close', 'media/mode', 'media/restore', 'media/previous', 'media/next',
    'media/play-pause', 'call/set-active', 'calendar/select-day', 'local/select',
    'local/disclosure', 'clipboard/write', 'open-and-scroll']);
  const states = new Set(['initial', 'hover', 'open', 'lyrics', 'more', 'faq', 'compact']);
  for (const record of LANDING_RECORDS) {
    assert.ok(dispositions.has(record.disposition), record.id);
    assert.match(record.component, /^components\/landing\/.+\.tsx$/, record.id);
    assert.ok(record.states.length > 0, record.id);
    assert.ok(record.actions.length > 0, record.id);
    for (const action of record.actions) assert.ok(actions.has(action), `${record.id}: ${action}`);
    for (const state of record.states) {
      assert.ok(states.has(state) || /^[a-z][a-z-]*$/.test(state), `${record.id}: ${state}`);
    }
    if (record.disposition === 'remove') {
      assert.deepEqual(record.actions, ['remove'], record.id);
    } else {
      assert.ok(!record.actions.includes('remove'), record.id);
    }
  }
});

test('removed records are exactly the shape picker, Windows, Record screen, and Credits set', () => {
  const removed = new Set(REMOVED_LANDING_IDS);
  // L042 Record screen, L069-L070 Agents/Assistant tabs, L091-L122 shape and
  // face buttons, L124 Windows tab, L164 Credits.
  for (const number of [42, 69, 70, 124, 164]) assert.ok(removed.has(id(number)), id(number));
  for (let number = 91; number <= 122; number += 1) assert.ok(removed.has(id(number)), id(number));
  for (const kept of [41, 43, 68, 71, 90, 123, 125, 163]) {
    assert.ok(!removed.has(id(kept)), id(kept));
  }
});

test('every implemented ID has an existing owner and complete source coverage', () => {
  const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const implemented = LANDING_RECORDS.filter((record) => record.disposition !== 'remove');
  const literals = new Set();
  for (const record of implemented) {
    const file = path.join(siteRoot, record.component);
    assert.ok(existsSync(file), `${record.id}: ${record.component}`);
    const source = readFileSync(file, 'utf8');
    const ownLiteral = new RegExp(`["']${record.id}["']`);
    assert.match(source, ownLiteral, `${record.id}: missing literal in ${record.component}`);
    for (const match of source.matchAll(/["'](L\d{3})["']/g)) literals.add(match[1]);
  }
  assert.equal(literals.size, 127);
  for (const record of implemented) assert.ok(literals.has(record.id), record.id);
  for (const removed of REMOVED_LANDING_IDS) assert.ok(!literals.has(removed), removed);
});
