// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_ORDER} from '../../gnome-extension/src/pageOrder.js';
import {serviceOf} from '../../gnome-extension/src/callServices.js';
import {availablePages, canonicalPage, rendererForPage} from '../../docs/island/demo/pages.js';
import {createIslandStore} from '../../docs/island/demo/store.js';
import {FIXTURE_NOW_MS, createInitialState} from '../../docs/island/demo/fixtures.js';
import {createDemoContext} from '../../docs/island/demo/runtime.js';
import {connectClock, nextClockDelay} from '../../docs/island/demo/clock.js';

test('every canonical page has a renderer and Call is conditional', () => {
  for (const page of DEFAULT_ORDER) assert.equal(typeof rendererForPage(page), 'string', page);
  assert.equal(rendererForPage('call'), 'call');
  assert.equal(rendererForPage('agents'), null);
  const store = createIslandStore();
  assert.equal(availablePages(store.getState()).includes('call'), false);
});

test('renderer aliases resolve to canonical pages', () => {
  assert.equal(canonicalPage('timer'), 'focus');
  assert.equal(canonicalPage('tasks'), 'reminders');
  assert.equal(canonicalPage('lyrics'), 'music');
  assert.equal(canonicalPage('clips'), 'shelf');
  assert.equal(canonicalPage('files'), 'shelf');
  assert.equal(canonicalPage('music'), 'music');
  assert.equal(canonicalPage('unknown'), 'music');
});

test('two islands do not share navigation and reload creates fresh fixtures', () => {
  const first = createIslandStore();
  const second = createIslandStore();
  first.dispatch({type: 'island/page', page: 'focus', nowMs: FIXTURE_NOW_MS});
  assert.equal(first.getState().page, 'focus');
  assert.equal(second.getState().page, 'music');
  const reloaded = createIslandStore();
  assert.deepEqual(reloaded.getState(), second.getState());
  assert.notEqual(reloaded.getState(), second.getState());
  assert.notEqual(reloaded.getState().media, second.getState().media);
  assert.notEqual(reloaded.getState().media.tracks, second.getState().media.tracks);
  assert.notEqual(reloaded.getState().media.tracks[0], second.getState().media.tracks[0]);
  assert.notEqual(reloaded.getState().timer.config, second.getState().timer.config);
  assert.notEqual(reloaded.getState().notifications.items, second.getState().notifications.items);
  assert.notEqual(reloaded.getState().calendar.events, second.getState().calendar.events);
});

test('unknown pages and actions are rejected without notifying subscribers', () => {
  const store = createIslandStore();
  const before = store.getState();
  let calls = 0;
  const unsubscribe = store.subscribe(() => { calls += 1; });
  store.dispatch({type: 'island/page', page: 'agents', nowMs: FIXTURE_NOW_MS + 1000});
  store.dispatch({type: 'unknown/action', nowMs: FIXTURE_NOW_MS + 1000});
  assert.equal(store.getState(), before);
  assert.equal(calls, 0);
  unsubscribe();
  unsubscribe();
});

test('open, close, and page actions are immutable and update finite time once', () => {
  const store = createIslandStore({open: false, page: 'focus', timer: {more: true}});
  const before = store.getState();
  let calls = 0;
  store.subscribe(() => { calls += 1; });
  const opened = store.dispatch({type: 'island/open', nowMs: FIXTURE_NOW_MS + 1000});
  assert.notEqual(opened, before);
  assert.equal(opened.open, true);
  assert.equal(opened.nowMs, FIXTURE_NOW_MS + 1000);
  assert.equal(before.open, false);
  assert.equal(before.nowMs, FIXTURE_NOW_MS);
  assert.equal(calls, 1);
  assert.equal(store.dispatch({type: 'island/open', nowMs: FIXTURE_NOW_MS + 1000}), opened);
  assert.equal(calls, 1);
  const left = store.dispatch({type: 'island/page', page: 'music', nowMs: FIXTURE_NOW_MS + 2000});
  assert.equal(left.page, 'music');
  assert.equal(left.timer.more, false);
  assert.equal(opened.timer.more, true);
  assert.equal(calls, 2);
  const closed = store.dispatch({type: 'island/close', nowMs: FIXTURE_NOW_MS + 3000});
  assert.equal(closed.open, false);
  assert.equal(closed.nowMs, FIXTURE_NOW_MS + 3000);
  assert.equal(calls, 3);
});

test('Call is first only while active and dismissed Music is unavailable', () => {
  const active = createIslandStore({call: {active: true}});
  assert.equal(availablePages(active.getState())[0], 'call');
  assert.equal(availablePages(active.getState()).length, DEFAULT_ORDER.length + 1);
  const dismissed = createIslandStore({media: {dismissed: true}});
  assert.equal(availablePages(dismissed.getState()).includes('music'), false);
});

test('fixtures contain complete local domains and canonical defaults', () => {
  const state = createInitialState();
  assert.equal(state.nowMs, FIXTURE_NOW_MS);
  assert.equal(state.open, true);
  assert.equal(state.page, 'music');
  assert.equal(state.media.status, 'Playing');
  assert.equal(state.media.tracks.length, 2);
  assert.ok(state.media.tracks.every(track => track.lengthMs > 0));
  assert.deepEqual([...new Set(state.media.tracks.map(track => track.cover))], ['covers/bleachers.png']);
  assert.ok(state.media.tracks[0].lyrics.length > 0);
  for (const track of state.media.tracks) {
    for (let index = 1; index < track.lyrics.length; index += 1) {
      assert.ok(track.lyrics[index - 1].time_ms <= track.lyrics[index].time_ms);
    }
  }
  assert.deepEqual(state.timer.config, {
    focus_minutes: 25,
    short_break_minutes: 5,
    long_break_minutes: 15,
    sessions_before_long_break: 4,
    auto_start_breaks: true,
    auto_start_focus: true,
    auto_focus_settled: true,
  });
  assert.equal(state.timer.phase, 'idle');
  assert.equal(state.timer.running, false);
  assert.equal(state.timer.remaining_ms, 25 * 60_000);
  assert.equal(state.timer.duration_ms, 25 * 60_000);
  assert.equal(state.call.active, false);
  assert.equal(state.call.startedAtMs, FIXTURE_NOW_MS - 252_000);
  assert.equal(state.call.service, 'WhatsApp');
  assert.equal(state.call.service, serviceOf(state.call.title));
  assert.equal(state.notifications.items.length, 3);
  assert.equal(new Set(state.notifications.items.map(item => item.urgency)).size, 3);
  assert.ok(state.notifications.items.every(item => item.removeAtMs === null));
  assert.equal(state.calendar.monthMs, new Date(2026, 11, 1).getTime());
  assert.equal(state.calendar.selectedDay, '2026-12-23');
  assert.equal(state.calendar.showWorldClocks, false);
  assert.equal(state.calendar.cities.length, 2);
  for (const city of state.calendar.cities) {
    assert.doesNotThrow(() => new Intl.DateTimeFormat('en-US', {timeZone: city.timezone}).format(FIXTURE_NOW_MS));
  }
  assert.ok(state.calendar.nextEventId > 0);
  assert.ok(state.calendar.events.some(event => event.own));
  assert.ok(state.calendar.events.some(event => !event.own));
  assert.equal(state.calendar.draft, null);
});

test('domain overrides merge one level without dropping sibling fields', () => {
  const items = [{id: 'custom', urgency: 1, removeAtMs: null}];
  const state = createInitialState({
    page: 'focus',
    media: {status: 'Playing'},
    call: {active: true},
    notifications: {items},
  });
  assert.equal(state.page, 'focus');
  assert.equal(state.media.status, 'Playing');
  assert.equal(state.media.tracks.length, 2);
  assert.equal(state.call.active, true);
  assert.equal(state.call.startedAtMs, FIXTURE_NOW_MS - 252_000);
  assert.equal(state.notifications.items, items);
  assert.equal(state.notifications.dnd, false);
});

test('runtime dispatches injected time and keeps contexts memory-only', () => {
  let now = FIXTURE_NOW_MS + 5000;
  const first = createDemoContext({
    now: () => now,
    assetUrl: name => `/assets/${name}`,
    guardControls: true,
  });
  const second = createDemoContext({now: () => now});
  assert.equal(first.assetUrl('icons/notchfolk-music.svg'), '/assets/icons/notchfolk-music.svg');
  assert.equal(first.guardControls, true);
  assert.equal(second.guardControls, false);
  assert.equal(typeof first.connectClock, 'function');
  let calls = 0;
  first.subscribe(() => { calls += 1; });
  first.dispatch({type: 'island/page', page: 'focus'});
  assert.equal(first.getState().nowMs, now);
  assert.equal(first.getState().page, 'focus');
  assert.equal(second.getState().page, 'music');
  assert.equal(second.getState().nowMs, FIXTURE_NOW_MS);
  assert.equal(calls, 1);
  now += 1000;
  first.dispatch({type: 'island/close', nowMs: FIXTURE_NOW_MS + 9000});
  assert.equal(first.getState().nowMs, FIXTURE_NOW_MS + 9000);
  const reloaded = createDemoContext({now: () => now});
  assert.equal(reloaded.getState().open, true);
  assert.equal(reloaded.getState().page, 'music');
  assert.equal(reloaded.getState().nowMs, FIXTURE_NOW_MS);
});

test('pages without an active timed domain have no clock deadline', () => {
  const state = createInitialState();
  for (const page of ['home', 'focus', 'notifications', 'calendar', 'call', 'weather']) {
    assert.equal(nextClockDelay(state, page, FIXTURE_NOW_MS), null, page);
  }
});

test('clock schedules, catches up, and cleans up every subscription', (t) => {
  const originals = new Map(['document', 'IntersectionObserver', 'setTimeout', 'clearTimeout']
    .map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  t.after(() => {
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });

  const visibilityListeners = new Set();
  const documentFake = {
    hidden: false,
    addEventListener(type, listener) {
      if (type === 'visibilitychange') visibilityListeners.add(listener);
    },
    removeEventListener(type, listener) {
      if (type === 'visibilitychange') visibilityListeners.delete(listener);
    },
  };
  let observerCallback;
  let observedElement;
  let disconnected = false;
  class IntersectionObserverFake {
    constructor(callback) { observerCallback = callback; }
    observe(element) { observedElement = element; }
    disconnect() { disconnected = true; }
  }
  const timers = new Map();
  let nextTimer = 1;
  Object.defineProperty(globalThis, 'document', {value: documentFake, configurable: true, writable: true});
  Object.defineProperty(globalThis, 'IntersectionObserver', {value: IntersectionObserverFake, configurable: true, writable: true});
  Object.defineProperty(globalThis, 'setTimeout', {value: (callback, delay) => {
    const id = nextTimer++;
    timers.set(id, {callback, delay});
    return id;
  }, configurable: true, writable: true});
  Object.defineProperty(globalThis, 'clearTimeout', {value: id => { timers.delete(id); }, configurable: true, writable: true});

  const store = createIslandStore();
  const actions = [];
  let now = FIXTURE_NOW_MS;
  const context = {
    getState: store.getState,
    subscribe: store.subscribe,
    dispatch(action) {
      actions.push(action);
      return store.dispatch({...action, nowMs: action.nowMs ?? now});
    },
    now: () => now,
  };
  const element = {};
  const cleanup = connectClock(context, element, 'music', () => 25);
  assert.equal(timers.size, 1);
  assert.equal([...timers.values()][0].delay, 25);
  assert.equal(observedElement, element);
  assert.equal(visibilityListeners.size, 1);

  const fireTimer = () => {
    const next = timers.entries().next().value;
    assert.ok(next);
    const [id, timer] = next;
    timers.delete(id);
    timer.callback();
  };
  fireTimer();
  assert.equal(actions.at(-1).type, 'runtime/tick');
  assert.equal(timers.size, 1);

  store.dispatch({type: 'island/close', nowMs: now});
  assert.equal(timers.size, 0);
  store.dispatch({type: 'island/open', nowMs: now});
  assert.equal(timers.size, 1);
  observerCallback([{isIntersecting: false}]);
  assert.equal(timers.size, 0);
  observerCallback([{isIntersecting: true}]);
  assert.equal(timers.size, 1);

  documentFake.hidden = true;
  for (const listener of visibilityListeners) listener();
  assert.equal(timers.size, 0);
  now += 5000;
  documentFake.hidden = false;
  const beforeVisibility = actions.length;
  for (const listener of visibilityListeners) listener();
  assert.equal(actions.length, beforeVisibility + 1);
  assert.equal(actions.at(-1).type, 'runtime/tick');
  assert.equal(timers.size, 1);

  cleanup();
  cleanup();
  assert.equal(timers.size, 0);
  assert.equal(disconnected, true);
  assert.equal(visibilityListeners.size, 0);
  context.dispatch({type: 'island/close'});
  context.dispatch({type: 'island/open'});
  assert.equal(timers.size, 0);
});
