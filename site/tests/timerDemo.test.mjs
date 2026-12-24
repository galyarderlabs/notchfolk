// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LENGTHS, PRESETS, SWITCHES, stepped, typedMinutes} from '../../gnome-extension/src/timerRules.js';
import {
  createTimer, restoreTimer, timerView, startTimer, pauseTimer, stopTimer,
  skipTimer, tickTimer, setTimerConfig,
} from '../../docs/island/demo/timer.js';
import {createIslandStore} from '../../docs/island/demo/store.js';
import {nextClockDelay} from '../../docs/island/demo/clock.js';
import {FIXTURE_NOW_MS, createInitialState} from '../../docs/island/demo/fixtures.js';
import {PAGES, mount} from '../../docs/island/real.js';
import {createDemoContext} from '../../docs/island/demo/runtime.js';
import {MARKUP_ACTIONS, actionFromElement, assertControlMarkup} from '../../docs/island/demo/actions.js';
import {resolveAssetReferences} from '../../docs/island/demo/assets.js';

const MINUTE = 60_000;
const quick = {
  focus_minutes: 2,
  short_break_minutes: 1,
  long_break_minutes: 3,
  sessions_before_long_break: 2,
  auto_start_breaks: true,
  auto_start_focus: true,
  auto_focus_settled: true,
};
const context = {assetUrl: name => `/assets/${name}`, guardControls: true};

function node(dataset = {}) {
  const classes = new Set();
  return {
    dataset, style: {}, attributes: {}, value: '', disabled: false, hidden: false,
    innerHTML: '', textContent: '', classes,
    classList: {toggle: (name, force) => force ? classes.add(name) : classes.delete(name)},
    setAttribute(name, value) { this.attributes[name] = String(value); },
    removeAttribute(name) { delete this.attributes[name]; },
    getAttribute(name) { return this.attributes[name] ?? null; },
    focus() { this.focused = true; },
  };
}

function root(selectors = {}, lists = {}) {
  return {
    innerHTML: 'unchanged',
    querySelector: selector => selectors[selector] ?? null,
    querySelectorAll: selector => lists[selector] ?? [],
  };
}

test('the Rust quick-config sequence is identical', () => {
  let timer = startTimer(createTimer(quick), 0);
  const phases = [];
  for (const at of [2 * MINUTE, 3 * MINUTE, 5 * MINUTE, 8 * MINUTE]) {
    timer = tickTimer(timer, at).timer;
    phases.push(timer.phase);
  }
  assert.deepEqual(phases, ['short_break', 'focus', 'long_break', 'focus']);
  assert.equal(timer.completed_sessions, 0);
});

test('pause, deadline, fixed duration, skip, and auto-start-off match Rust', () => {
  let timer = startTimer(createTimer(quick), 0);
  assert.equal(tickTimer(timer, 119_999).transition, null);
  timer = pauseTimer(timer, 30_000);
  assert.equal(timerView(timer, 30_000).remaining_ms, 90_000);
  assert.equal(tickTimer(timer, 119_999).transition, null);
  timer = startTimer(timer, 120_000);
  timer = setTimerConfig(timer, {...quick, focus_minutes: 99});
  assert.equal(timer.duration_ms, 120_000);
  const skipped = skipTimer(timer, 130_000);
  assert.equal(skipped.timer.completed_sessions, 0);
  assert.equal(skipped.timer.phase, 'short_break');

  let manual = startTimer(createTimer({...quick, auto_start_breaks: false}), 0);
  manual = tickTimer(manual, 120_000).timer;
  assert.equal(manual.phase, 'short_break');
  assert.equal(manual.running, false);
  assert.equal(manual.remaining_ms, MINUTE);
  assert.equal(manual.ends_at_ms, null);
});

test('running restore preserves its end and canonical limits remain in force', () => {
  const running = startTimer(createTimer(quick), 100);
  const restored = restoreTimer(quick, running);
  assert.equal(restored.ends_at_ms, running.ends_at_ms);
  assert.equal(stepped(LENGTHS[0], 180, 1), 180);
  assert.equal(stepped(LENGTHS[1], 1, -1), 1);
  assert.equal(typedMinutes('4m', 1, 180), null);
  assert.deepEqual(PRESETS.map(preset => [preset.focus_minutes, preset.short_break_minutes]),
    [[25, 5], [50, 10], [90, 15]]);
});

test('restore clamps paused time and an overdue tick advances only one phase', () => {
  const paused = restoreTimer(quick, {
    phase: 'focus', running: false, ends_at_ms: 999, started_at_ms: 10,
    remaining_ms: 999_999, duration_ms: 120_000, completed_sessions: 1,
  });
  assert.equal(paused.remaining_ms, 120_000);
  assert.equal(paused.ends_at_ms, null);
  assert.equal(paused.running, false);
  const running = startTimer(createTimer(quick), 0);
  const overdue = tickTimer(running, 10 * MINUTE);
  assert.deepEqual(overdue.transition, {finished: 'focus', next: 'short_break'});
  assert.equal(overdue.timer.phase, 'short_break');
  assert.equal(overdue.timer.ends_at_ms, 11 * MINUTE);
  assert.equal(overdue.timer.completed_sessions, 1);
  assert.equal(tickTimer(overdue.timer, 20 * MINUTE).timer.phase, 'focus');
});

test('waiting phases have no start time and legacy config is settled like Rust', () => {
  const legacy = {...quick, auto_start_focus: false, auto_focus_settled: false};
  let timer = createTimer(legacy);
  assert.equal(timer.config.auto_start_focus, true);
  assert.equal(timer.config.auto_focus_settled, true);
  timer = setTimerConfig(timer, {...quick, auto_start_focus: false});
  timer = startTimer(timer, 0);
  timer = skipTimer(timer, 0).timer;
  timer = tickTimer(timer, MINUTE).timer;
  assert.equal(timer.phase, 'focus');
  assert.equal(timer.running, false);
  assert.equal(timer.started_at_ms, null);
  timer = startTimer(timer, 70_000);
  timer = pauseTimer(timer, 80_000);
  timer = startTimer(timer, 90_000);
  assert.equal(restoreTimer(timer.config, timer).started_at_ms, 70_000);
  const stopped = stopTimer(timer);
  assert.equal(stopped.phase, 'idle');
  assert.deepEqual(stopped.config, timer.config);
});

test('store composes Timer controls and rejects invalid actions without notifying', () => {
  const store = createIslandStore({page: 'focus'});
  store.dispatch({type: 'timer/more', value: 1, nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().timer.more, true);
  store.dispatch({type: 'timer/preset', preset: 1, nowMs: FIXTURE_NOW_MS + 1});
  assert.equal(store.getState().timer.config.focus_minutes, 50);
  assert.equal(store.getState().timer.config.short_break_minutes, 10);
  assert.equal(timerView(store.getState().timer, FIXTURE_NOW_MS + 1).duration_ms, 50 * MINUTE);
  store.dispatch({type: 'timer/set-length', key: 'focus_minutes', value: '60', nowMs: FIXTURE_NOW_MS + 2});
  store.dispatch({type: 'timer/step', key: 'short_break_minutes', direction: 1, nowMs: FIXTURE_NOW_MS + 3});
  assert.equal(store.getState().timer.config.focus_minutes, 60);
  assert.equal(store.getState().timer.config.short_break_minutes, 11);
  store.dispatch({type: 'timer/set-switch', key: 'auto_start_breaks', value: 0, nowMs: FIXTURE_NOW_MS + 4});
  assert.equal(store.getState().timer.config.auto_start_breaks, false);
  store.dispatch({type: 'timer/toggle', nowMs: FIXTURE_NOW_MS + 5});
  assert.equal(store.getState().timer.phase, 'focus');
  assert.equal(store.getState().timer.running, true);

  let calls = 0;
  store.subscribe(() => { calls += 1; });
  for (const action of [
    {type: 'timer/preset', preset: 0},
    {type: 'timer/step', key: 'focus_minutes', direction: 1},
    {type: 'timer/set-length', key: 'focus_minutes', value: '70'},
    {type: 'timer/step', key: 'missing', direction: 1},
    {type: 'timer/set-length', key: 'short_break_minutes', value: '4m'},
    {type: 'timer/set-switch', key: 'missing', value: 1},
    {type: 'timer/more', value: 7},
    {type: 'timer/unknown'},
  ]) {
    const before = store.getState();
    store.dispatch({...action, nowMs: FIXTURE_NOW_MS + 10});
    assert.equal(store.getState(), before, action.type);
  }
  assert.equal(calls, 0);
  store.dispatch({type: 'timer/set-length', key: 'sessions_before_long_break', value: '3', nowMs: FIXTURE_NOW_MS + 11});
  assert.equal(store.getState().timer.config.sessions_before_long_break, 3);
  assert.equal(calls, 1);
  store.dispatch({type: 'timer/reset', nowMs: FIXTURE_NOW_MS + 12});
  assert.equal(store.getState().timer.phase, 'idle');
  assert.equal(store.getState().timer.more, false);
  assert.equal(store.getState().timer.config.focus_minutes, 60);
});

test('runtime ticks advance Timer once and leaving Focus closes More', () => {
  const running = startTimer(createTimer(quick), FIXTURE_NOW_MS);
  const store = createIslandStore({page: 'focus', timer: {...running, more: true}});
  store.dispatch({type: 'runtime/tick', nowMs: FIXTURE_NOW_MS + 2 * MINUTE});
  assert.equal(store.getState().timer.phase, 'short_break');
  assert.equal(store.getState().timer.completed_sessions, 1);
  assert.equal(store.getState().timer.more, false);
  assert.equal(store.getState().nowMs, FIXTURE_NOW_MS + 2 * MINUTE);
  const before = store.getState();
  store.dispatch({type: 'runtime/tick', nowMs: before.nowMs});
  assert.equal(store.getState(), before);
});

test('reduced motion does not change Timer state-machine timing', () => {
  const first = createIslandStore({timer: createTimer(quick)});
  const second = createIslandStore({timer: createTimer(quick)});
  first.dispatch({type: 'timer/toggle', nowMs: 0, reducedMotion: false});
  second.dispatch({type: 'timer/toggle', nowMs: 0, reducedMotion: true});
  first.dispatch({type: 'runtime/tick', nowMs: 2 * MINUTE, reducedMotion: false});
  second.dispatch({type: 'runtime/tick', nowMs: 2 * MINUTE, reducedMotion: true});
  assert.deepEqual(second.getState().timer, first.getState().timer);
});

test('focus clock uses the source second boundary, caps at remaining, and stops when paused', () => {
  const running = startTimer(createTimer(quick), 0);
  const state = createInitialState({timer: running});
  assert.equal(nextClockDelay(state, 'focus', 0), 15);
  assert.equal(nextClockDelay(state, 'focus', 119_999), 1);
  assert.equal(nextClockDelay(state, 'focus', 120_000), 0);
  assert.equal(nextClockDelay(state, 'timer', 0), null);
  assert.equal(nextClockDelay(state, 'music', 0) === null, false);
  const paused = pauseTimer(running, 30_000);
  assert.equal(nextClockDelay(createInitialState({timer: paused}), 'focus', 30_000), null);
  assert.equal(nextClockDelay(createInitialState(), 'focus', FIXTURE_NOW_MS), null);
});

test('Timer front uses canonical round, controls, colours, and guarded actions', () => {
  const state = createInitialState({page: 'focus'});
  const view = PAGES.timer.page(state, context);
  assert.equal(PAGES.timer.layout(state), 'false');
  assert.match(view.html, /25:00/);
  assert.match(view.html, /Round 1 of 4/);
  assert.match(view.html, /25 min focus · 5 min break/);
  assert.match(view.html, /data-action="timer\/reset"[^>]*disabled/);
  assert.match(view.html, /data-action="timer\/toggle"/);
  assert.match(view.html, /data-action="timer\/more"/);
  assert.match(view.html, /rgb\(255, 159, 10\)/);
  assert.doesNotMatch(view.html, /data-act=|data-step=|setInterval/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(view.html, context.assetUrl)));

  const breakTimer = skipTimer(startTimer(createTimer(quick), 0), 0).timer;
  const breakState = createInitialState({timer: breakTimer});
  const breakView = PAGES.timer.page(breakState, context);
  assert.match(breakView.html, /rgb\(48, 209, 88\)/);
  assert.match(breakView.html, /Break/);
});

test('Timer More contains every canonical setting and locks held lengths in place', () => {
  const idle = createInitialState({timer: {more: true}});
  const idleView = PAGES.timer.page(idle, context);
  assert.equal(PAGES.timer.layout(idle), 'true');
  for (const text of ['Back', 'Done', '25 / 5', '50 / 10', '90 / 15', 'Custom', 'Work', 'Break', 'Long break', 'Sessions',
    'Auto-start breaks', 'Auto-start focus']) {
    assert.match(idleView.html, new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.equal((idleView.html.match(/data-action="timer\/set-length"/g) ?? []).length, LENGTHS.length);
  assert.equal((idleView.html.match(/data-action="timer\/set-switch"/g) ?? []).length, SWITCHES.length);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(idleView.html, context.assetUrl)));

  const focus = createInitialState({timer: {...startTimer(createTimer(quick), 0), more: true}});
  const focusView = PAGES.timer.page(focus, context);
  assert.match(focusView.html, /data-timer-length="focus_minutes"[^>]*disabled/);
  assert.match(focusView.html, /data-timer-length="short_break_minutes"[^>]*disabled/);
  assert.doesNotMatch(focusView.html, /data-timer-length="sessions_before_long_break"[^>]*disabled/);
  assert.match(focusView.html, /data-timer-preset="0"[^>]*disabled/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(focusView.html, context.assetUrl)));
});

test('Timer targeted updates preserve root markup and refresh time, ring, round, and controls', () => {
  const arc = node({'r': '10', 'stroke-dasharray': String(2 * Math.PI * 10)});
  const ringNode = node();
  ringNode.querySelector = selector => selector === 'circle:last-of-type' ? arc : null;
  const time = node();
  const phase = node();
  const round = node();
  const note = node();
  const dots = node();
  const reset = node();
  const toggle = node();
  const toggleLabel = node();
  const work = node({key: 'focus_minutes'});
  const sessions = node({key: 'sessions_before_long_break'});
  const step = node({key: 'focus_minutes', direction: '1'});
  const preset = node({preset: '0'});
  const autoBreak = node({key: 'auto_start_breaks'});
  const el = root({
    '[data-timer-ring]': ringNode,
    '[data-timer-time]': time,
    '[data-timer-phase]': phase,
    '[data-timer-round]': round,
    '[data-timer-note]': note,
    '[data-timer-dots]': dots,
    '[data-timer-reset]': reset,
    '[data-timer-toggle]': toggle,
    '[data-timer-toggle-label]': toggleLabel,
    '[data-timer-length="focus_minutes"]': work,
    '[data-timer-length="sessions_before_long_break"]': sessions,
  }, {
    '[data-timer-step]': [step],
    '[data-timer-preset]': [preset],
    '[data-timer-switch]': [autoBreak],
  });
  const initial = createInitialState();
  const view = PAGES.timer.page(initial, context);
  const running = startTimer(createTimer(quick), FIXTURE_NOW_MS);
  const next = createInitialState({nowMs: FIXTURE_NOW_MS + 30_000, timer: running});
  view.update(el, next, context);
  assert.equal(el.innerHTML, 'unchanged');
  assert.equal(time.textContent, '1:30');
  assert.equal(phase.textContent, 'Focus');
  assert.equal(round.textContent, 'Round 1 of 2');
  assert.match(note.textContent, /1 min break next · ends /);
  assert.equal(reset.disabled, false);
  assert.equal(toggleLabel.textContent, 'Pause');
  assert.match(toggle.innerHTML, /notchfolk-pause-symbolic\.svg/);
  assert.equal(work.disabled, true);
  assert.equal(sessions.disabled, false);
  assert.equal(step.disabled, true);
  assert.equal(preset.disabled, true);
  assert.equal(autoBreak.attributes['aria-pressed'], 'true');
  assert.notEqual(arc.attributes['stroke-dashoffset'], undefined);
});

test('Timer mount fully renders Front and More layout changes', () => {
  const listeners = new Map();
  const el = {
    innerHTML: '', textContent: '',
    querySelectorAll: () => [], querySelector: () => null, contains: () => false,
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(listener);
    },
    removeEventListener(type, listener) { listeners.get(type)?.delete(listener); },
    replaceChildren() { this.innerHTML = ''; },
  };
  const ctx = createDemoContext({
    initialState: {page: 'focus'}, assetUrl: context.assetUrl, guardControls: true,
    now: () => FIXTURE_NOW_MS,
  });
  const cleanup = mount(el, 'timer', ctx);
  assert.match(el.innerHTML, /Round 1 of 4/);
  ctx.dispatch({type: 'timer/more', value: 1});
  assert.match(el.innerHTML, /notchfolk-timer-more-side/);
  assert.match(el.innerHTML, /Custom/);
  ctx.dispatch({type: 'timer/more', value: 0});
  assert.match(el.innerHTML, /Round 1 of 4/);
  cleanup();
  assert.equal(el.innerHTML, '');
});

test('Timer markup actions are explicit and Custom can focus the Work field', () => {
  for (const action of ['toggle', 'reset', 'more', 'step', 'preset', 'set-length', 'set-switch']) {
    assert.equal(MARKUP_ACTIONS.has(`timer/${action}`), true, action);
  }
  const action = actionFromElement({dataset: {
    action: 'timer/preset', preset: '-1', focusTarget: 'length:focus_minutes',
  }}, {nowMs: 10});
  assert.deepEqual(action, {
    type: 'timer/preset', preset: -1, focusTarget: 'length:focus_minutes', nowMs: 10, reducedMotion: false,
  });
  assert.doesNotMatch(readFileSync(new URL('../../docs/island/real.js', import.meta.url), 'utf8'), /setInterval/);
});
