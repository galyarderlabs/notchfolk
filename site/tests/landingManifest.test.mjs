// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {LANDING_RECORDS, REMOVED_LANDING_IDS} from '../components/landing/landingManifest.mjs';

const id = (number) => `L${String(number).padStart(3, '0')}`;
const expectedRemoved = [
  42, 69, 70, ...Array.from({length: 32}, (_, index) => 91 + index), 124, 164,
].map(id);

test('the landing manifest covers every audited record exactly once', () => {
  assert.equal(LANDING_RECORDS.length, 164);
  assert.equal(new Set(LANDING_RECORDS.map(record => record.id)).size, 164);
  for (let number = 1; number <= 164; number += 1) {
    assert.ok(LANDING_RECORDS.some(record => record.id === id(number)), id(number));
  }
  assert.deepEqual([...REMOVED_LANDING_IDS].sort(), expectedRemoved.sort());
  assert.equal(LANDING_RECORDS.filter(record => record.disposition !== 'remove').length, 127);
});

test('every record has an owning component, dispositions, actions, and browser states', () => {
  const dispositions = new Set(['web', 'local', 'source-fixture', 'disabled-gnome', 'static', 'remove']);
  const actions = new Set(['href', 'fragment', 'none', 'remove', 'island/page', 'island/open',
    'island/close', 'media/mode', 'media/restore', 'media/previous', 'media/next',
    'media/play-pause', 'call/set-active', 'calendar/select-day', 'local/select',
    'local/disclosure', 'clipboard/write', 'open-and-scroll']);
  for (const record of LANDING_RECORDS) {
    assert.ok(dispositions.has(record.disposition), record.id);
    assert.match(record.component, /^components\/landing\/.+\.tsx$/, record.id);
    assert.ok(record.states.length > 0, record.id);
    assert.ok(record.actions.length > 0, record.id);
    for (const action of record.actions) assert.ok(actions.has(action), `${record.id}: ${action}`);
    if (record.disposition === 'remove') {
      assert.deepEqual(record.actions, ['remove'], record.id);
    } else {
      assert.ok(!record.actions.includes('remove'), record.id);
    }
  }
});
