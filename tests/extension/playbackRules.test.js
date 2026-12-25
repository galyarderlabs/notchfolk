// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {lengthMs, lineIndexAt, msUntilLineAt, msUntilSecondTurnsAt, positionMsAt} from '../../gnome-extension/src/playbackRules.js';

test('playback position is rate aware, clamped, unavailable, and explicit about time', () => {
  const sample = {available: true, status: 'Playing', position_us: 10_000_000,
    length_us: 20_000_000, sampled_at_ms: 1000, rate: 2};
  assert.equal(positionMsAt(sample, 3000), 14_000);
  assert.equal(positionMsAt({...sample, position_us: 19_000_000}, 3000), 20_000);
  assert.equal(positionMsAt({...sample, status: 'Paused'}, 3000), 10_000);
  assert.equal(positionMsAt({...sample, available: false}, 3000), 0);
  assert.equal(positionMsAt({...sample, position_us: -1000}, 1000), 0);
});

test('lyric search and deadlines use the same sample, including before the first line', () => {
  const lines = [{time_ms: 0}, {time_ms: 1000}, {time_ms: 5000}];
  assert.equal(lineIndexAt(lines, 1000), 1);
  assert.equal(lineIndexAt(lines, -1), -1);
  const sample = {available: true, status: 'Playing', position_us: 0,
    length_us: 10_000_000, sampled_at_ms: 0, rate: 1};
  assert.equal(msUntilLineAt(sample, lines, 0, 0), 1000);
  assert.equal(msUntilLineAt(sample, lines, -1, 0), 0);
  assert.equal(msUntilSecondTurnsAt(sample, 0), 1000);
  assert.equal(msUntilLineAt(sample, lines, 2, 0), null);
});

test('zero and negative rates stall deadlines without changing the sample contract', () => {
  const sample = {available: true, status: 'Playing', position_us: 10_000_000,
    length_us: 20_000_000, sampled_at_ms: 1000, rate: 0};
  const lines = [{time_ms: 0}, {time_ms: 15_000}];
  assert.equal(positionMsAt(sample, 3000), 10_000);
  assert.equal(msUntilLineAt(sample, lines, 0, 3000), null);
  assert.equal(msUntilSecondTurnsAt(sample, 3000), null);
  const negative = {...sample, rate: -2};
  assert.equal(positionMsAt(negative, 3000), 6000);
  assert.equal(msUntilLineAt(negative, lines, 0, 3000), null);
  assert.equal(msUntilSecondTurnsAt(negative, 3000), null);
});

test('unknown length and paused samples keep their existing meaning', () => {
  assert.equal(lengthMs({length_us: 0}), 0);
  assert.equal(lengthMs({}), 0);
  const paused = {available: true, status: 'Paused', position_us: 10_000_000,
    length_us: 0, sampled_at_ms: 1000, rate: 1};
  assert.equal(positionMsAt(paused, 9000), 10_000);
  assert.equal(positionMsAt({...paused, position_us: -5000}, 9000), 0);
});
