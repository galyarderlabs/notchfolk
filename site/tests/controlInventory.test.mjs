// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (relative) => readFileSync(new URL(relative, import.meta.url), 'utf8');
const dispositions = 'web|local|source-fixture|disabled-gnome|static|remove';

function landingRows(inventory) {
  const pattern = new RegExp(`^\\| ((?:L\\d{3}(?:–L?\\d{3})?)(?:, L\\d{3}(?:–L?\\d{3})?)*) \\| ([^|]+?) \\| (${dispositions}) \\| ([^|]+?) \\|$`, 'gm');
  return [...inventory.matchAll(pattern)].map((row) => ({
    ids: row[1],
    control: row[2].trim(),
    disposition: row[3],
    acceptance: row[4].trim(),
  }));
}

function rendererRows(inventory) {
  const pattern = new RegExp(`^\\| (R-[a-z-]+) \\| ([^|]+?) \\| (${dispositions}) \\| ([^|]+?) \\|$`, 'gm');
  return [...inventory.matchAll(pattern)].map((row) => ({
    id: row[1],
    control: row[2].trim(),
    disposition: row[3],
    acceptance: row[4].trim(),
  }));
}

test('every audited landing record has exactly one explicit disposition', () => {
  const covered = new Set();
  for (const row of landingRows(read('../../docs/island/demo/control-inventory.md'))) {
    assert.ok(row.control, row.ids);
    assert.ok(row.acceptance, row.ids);
    for (const item of row.ids.split(',')) {
      const match = item.trim().match(/L(\d{3})(?:–L?(\d{3}))?/);
      assert.ok(match, item);
      const start = Number(match[1]);
      const end = Number(match[2] ?? match[1]);
      for (let id = start; id <= end; id += 1) {
        assert.equal(covered.has(id), false, `duplicate L${id}`);
        covered.add(id);
      }
    }
  }
  assert.equal(covered.size, 164);
  for (let id = 1; id <= 164; id += 1) assert.ok(covered.has(id), `missing L${id}`);
});

test('every renderer control has its reviewed disposition and acceptance', () => {
  const expected = [
    ['R-home', 'Four default cards', 'source-fixture'],
    ['R-water', 'Drink/Settings', 'remove'],
    ['R-timer', 'Reset/Start/More/steppers/presets/switches', 'source-fixture'],
    ['R-phone', 'QR/Ring/Send clipboard', 'remove'],
    ['R-devices', 'Ring/Send clipboard', 'remove'],
    ['R-notifications', 'DND/Clear/dismiss/drag/swipe', 'source-fixture'],
    ['R-notifications-activation', 'Row/app/action activation', 'disabled-gnome'],
    ['R-tasks', 'Add/Edit/Remove/toggle', 'remove'],
    ['R-calendar', 'Month/day/Today/World/own-event form', 'source-fixture'],
    ['R-music', 'Transport/modes/seek/choose/dismiss/output', 'source-fixture'],
    ['R-lyrics', 'Transport/seek/line/output', 'source-fixture'],
    ['R-usage', 'Provider dots', 'static'],
    ['R-call', 'Mute', 'source-fixture'],
    ['R-call', 'Open call', 'disabled-gnome'],
    ['R-call', 'Speaker/Camera/End', 'remove'],
    ['R-shelf', 'Tabs/search/filter/send', 'remove'],
    ['R-terminal', 'Open terminal', 'disabled-gnome'],
    ['R-calories', 'Remove/Add/form', 'remove'],
    ['R-camera', 'Thumb/shutter/record/timer', 'remove'],
    ['R-agents', 'New chat/History/Ask/Run/Deny', 'remove'],
  ];
  const actual = rendererRows(read('../../docs/island/demo/control-inventory.md'));
  assert.equal(actual.length, expected.length);
  const matched = new Set();
  for (const [id, control, disposition] of expected) {
    const index = actual.findIndex((row, candidate) => !matched.has(candidate)
      && row.id === id && row.control === control && row.disposition === disposition);
    assert.notEqual(index, -1, `${id} ${control} ${disposition}`);
    matched.add(index);
    assert.ok(actual[index].acceptance, `${id} ${control}`);
  }
});

test('site tests load repository ES modules without adding a dependency', () => {
  const pkg = JSON.parse(read('../package.json'));
  assert.equal(pkg.scripts.test, 'node --experimental-default-type=module --test tests/*.test.mjs');
});
