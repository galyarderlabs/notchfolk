// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {nextWholeHour, suggestedTimes, durationText, agendaMarks} from '../../gnome-extension/src/calendarRules.js';
import {createIslandStore} from '../../docs/island/demo/store.js';
import {reduceCalendar} from '../../docs/island/demo/calendar.js';
import {nextClockDelay} from '../../docs/island/demo/clock.js';
import {FIXTURE_NOW_MS, createInitialState} from '../../docs/island/demo/fixtures.js';
import {PAGES, mount} from '../../docs/island/real.js';
import {createDemoContext} from '../../docs/island/demo/runtime.js';
import {MARKUP_ACTIONS, assertControlMarkup} from '../../docs/island/demo/actions.js';
import {resolveAssetReferences} from '../../docs/island/demo/assets.js';
import {assetManifest} from '../asset-manifest.mjs';

const context = {assetUrl: name => `/assets/${name}`, guardControls: true};

test('month, Today, day selection, and World Clocks are local transitions', () => {
  const store = createIslandStore();
  const month = store.getState().calendar.monthMs;
  store.dispatch({type: 'calendar/month', direction: 1, nowMs: FIXTURE_NOW_MS});
  assert.ok(store.getState().calendar.monthMs > month);
  store.dispatch({type: 'calendar/today', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.monthMs, month);
  store.dispatch({type: 'calendar/select-day', day: '2026-12-24', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.selectedDay, '2026-12-24');
  store.dispatch({type: 'calendar/toggle-world', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.showWorldClocks, true);
  const expected = 60_000 - (FIXTURE_NOW_MS % 60_000) + 50;
  assert.equal(nextClockDelay(store.getState(), 'calendar', FIXTURE_NOW_MS), expected);
  assert.equal(nextClockDelay(store.getState(), 'calendar', FIXTURE_NOW_MS + 1000), expected - 1000);
  store.dispatch({type: 'calendar/toggle-world', nowMs: FIXTURE_NOW_MS});
  assert.equal(nextClockDelay(store.getState(), 'calendar', FIXTURE_NOW_MS), null);
  store.dispatch({type: 'calendar/toggle-world', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/today', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.showWorldClocks, false);
  assert.equal(store.getState().calendar.selectedDay, '2026-12-23');
  assert.equal(nextClockDelay(store.getState(), 'calendar', FIXTURE_NOW_MS), null);
});

test('only editable own events can be added, changed, and removed', () => {
  const store = createIslandStore();
  store.dispatch({type: 'calendar/start-add', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.draft.start, suggestedTimes(new Date(FIXTURE_NOW_MS)).start);
  store.dispatch({type: 'calendar/change-draft', field: 'title', value: 'Dinner', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'start', value: '18:00', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'end', value: '19:00', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/save', nowMs: FIXTURE_NOW_MS});
  const added = store.getState().calendar.events.find(event => event.title === 'Dinner');
  assert.equal(added.own, true);
  assert.equal(added.id, 3);
  assert.equal(added.calendar, 'Personal');
  assert.equal(added.allDay, false);
  assert.equal(store.getState().calendar.nextEventId, 4);
  assert.equal(store.getState().calendar.draft, null);
  store.dispatch({type: 'calendar/start-edit', id: added.id, nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'title', value: 'Dinner updated', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/save', nowMs: FIXTURE_NOW_MS});
  assert.ok(store.getState().calendar.events.some(event => event.id === added.id && event.title === 'Dinner updated'));
  store.dispatch({type: 'calendar/remove', id: added.id, nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.events.some(event => event.id === added.id), false);
  const desktop = store.getState().calendar.events.find(event => !event.own);
  const beforeDesktopRemove = store.getState();
  store.dispatch({type: 'calendar/remove', id: desktop.id, nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState(), beforeDesktopRemove);
  assert.ok(store.getState().calendar.events.some(event => event.id === desktop.id));
});

test('canonical time helpers and invalid form behavior stay explicit', () => {
  assert.equal(nextWholeHour(23 * 60 + 59), null);
  assert.equal(durationText(new Date(0), new Date(90 * 60_000)), '1 h 30 min');
  assert.equal(agendaMarks([], new Date(0)).line, null);
  const store = createIslandStore();
  const count = store.getState().calendar.events.length;
  store.dispatch({type: 'calendar/start-add', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'title', value: 'Invalid', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'start', value: '19:00', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'end', value: '18:00', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/save', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.draft.error, 'End must be after start');
  assert.equal(store.getState().calendar.draft.mode, 'add');
  assert.equal(store.getState().calendar.events.length, count);
});

test('empty titles and invalid fixture date or calendar never create events', () => {
  const store = createIslandStore();
  store.dispatch({type: 'calendar/start-add', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/save', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.draft.error, 'Title is required');
  store.dispatch({type: 'calendar/change-draft', field: 'title', value: 'Dinner', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'date', value: '2026-12-24', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/save', nowMs: FIXTURE_NOW_MS});
  assert.ok(store.getState().calendar.draft.error);
  store.dispatch({type: 'calendar/change-draft', field: 'date', value: '2026-12-23', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'calendar', value: 'Desktop', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/save', nowMs: FIXTURE_NOW_MS});
  assert.ok(store.getState().calendar.draft.error);
  assert.equal(store.getState().calendar.events.length, 2);
});

test('invalid Calendar actions return identical state without notifying', () => {
  const store = createIslandStore();
  const before = store.getState();
  let calls = 0;
  store.subscribe(() => { calls += 1; });
  for (const action of [
    {type: 'calendar/month', direction: 0, nowMs: FIXTURE_NOW_MS},
    {type: 'calendar/today'},
    {type: 'calendar/select-day', day: 'not-a-day', nowMs: FIXTURE_NOW_MS},
    {type: 'calendar/start-add'},
    {type: 'calendar/start-edit', id: 2, nowMs: FIXTURE_NOW_MS},
    {type: 'calendar/change-draft', field: 'title', value: 'No draft', nowMs: FIXTURE_NOW_MS},
    {type: 'calendar/save', nowMs: FIXTURE_NOW_MS},
    {type: 'calendar/remove', id: 2, nowMs: FIXTURE_NOW_MS},
    {type: 'calendar/join', nowMs: FIXTURE_NOW_MS},
  ]) {
    store.dispatch(action);
  }
  assert.equal(store.getState(), before);
  assert.equal(calls, 0);
  assert.equal(reduceCalendar(before.calendar, {type: 'unknown'}), before.calendar);
});

test('draft edits clear stale errors and cancel or page leave closes the form', () => {
  const store = createIslandStore();
  store.dispatch({type: 'calendar/start-add', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/save', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.draft.error, 'Title is required');
  store.dispatch({type: 'calendar/change-draft', field: 'title', value: 'Dinner', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.draft.error, '');
  assert.equal(store.getState().calendar.draft.mode, 'add');
  store.dispatch({type: 'calendar/cancel-form', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().calendar.draft, null);
  const cancelled = store.getState();
  store.dispatch({type: 'calendar/cancel-form', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState(), cancelled);
  store.dispatch({type: 'island/page', page: 'calendar', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/start-add', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'island/page', page: 'music', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().page, 'music');
  assert.equal(store.getState().calendar.draft, null);
});

test('Calendar markup renders the canonical month, agenda, and own-only controls', () => {
  const state = createInitialState({page: 'calendar'});
  const view = PAGES.calendar.page(state, context);
  assert.equal(PAGES.calendar.layout(state), ['none', 'false', state.calendar.monthMs, '2026-12-23'].join(':'));
  assert.match(view.html, /December/i);
  assert.match(view.html, /2026/);
  assert.match(view.html, /aria-label="Previous month"/);
  assert.match(view.html, /aria-label="Next month"/);
  assert.match(view.html, /data-day="2026-12-23"[^>]*aria-pressed="true"/);
  assert.match(view.html, /data-day="2026-12-23"[^>]*data-today="true"/);
  assert.match(view.html, /data-day="2026-12-23"[^>]*data-busy="true"/);
  assert.ok(view.html.indexOf('Desktop design sync') < view.html.indexOf('Demo focus review'));
  assert.match(view.html, /30 min/);
  assert.match(view.html, /in 30 min/);
  assert.equal((view.html.match(/data-action="calendar\/start-edit"/g) ?? []).length, 1);
  assert.equal((view.html.match(/data-action="calendar\/remove"/g) ?? []).length, 1);
  assert.match(view.html, /data-action="calendar\/start-edit" data-id="1"/);
  assert.doesNotMatch(view.html, /data-action="calendar\/(?:start-edit|remove)" data-id="2"/);
  assert.match(view.html, /data-action="calendar\/start-add"/);
  assert.doesNotMatch(view.html, />Done<|>Join</);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(view.html, context.assetUrl)));
  for (const action of ['month', 'today', 'select-day', 'toggle-world', 'start-add', 'start-edit',
    'change-draft', 'save', 'cancel-form', 'remove']) {
    assert.equal(MARKUP_ACTIONS.has(`calendar/${action}`), true, action);
  }
  assert.equal(MARKUP_ACTIONS.has('calendar/join'), false);
  for (const icon of ['notchfolk-globe.svg', 'notchfolk-sunset-symbolic.svg']) {
    assert.ok(assetManifest.some(entry => entry.name === `icons/${icon}`), icon);
  }
});

test('World Clocks and native form layouts expose their visible state', () => {
  const world = createInitialState({page: 'calendar', calendar: {showWorldClocks: true}});
  const worldView = PAGES.calendar.page(world, context);
  assert.equal(PAGES.calendar.layout(world), ['none', 'true', world.calendar.monthMs, '2026-12-23'].join(':'));
  assert.match(worldView.html, /World Clocks/);
  assert.match(worldView.html, /Jakarta/);
  assert.match(worldView.html, /London/);
  assert.match(worldView.html, /data-world-time="Asia\/Jakarta"/);
  assert.match(worldView.html, /data-world-time="Europe\/London"/);
  assert.match(worldView.html, /data-calendar-world[^>]*aria-pressed="true"/);
  assert.doesNotMatch(worldView.html, /Desktop design sync/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(worldView.html, context.assetUrl)));

  const store = createIslandStore({page: 'calendar'});
  store.dispatch({type: 'calendar/start-add', nowMs: FIXTURE_NOW_MS});
  const add = store.getState();
  const addView = PAGES.calendar.page(add, context);
  assert.equal(PAGES.calendar.layout(add), ['add', 'false', add.calendar.monthMs, '2026-12-23'].join(':'));
  for (const label of ['Title', 'Date', 'Start', 'End', 'Calendar']) {
    assert.match(addView.html, new RegExp(`<label[^>]*>${label}`));
  }
  assert.match(addView.html, /<form[^>]*data-action="calendar\/save"/);
  assert.match(addView.html, /type="submit"[^>]*data-action="calendar\/save"[^>]*data-event="submit"/);
  assert.match(addView.html, /data-action="calendar\/cancel-form"/);
  assert.match(addView.html, /required/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(addView.html, context.assetUrl)));

  store.dispatch({type: 'calendar/change-draft', field: 'title', value: 'Invalid', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'start', value: '19:00', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'end', value: '18:00', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/save', nowMs: FIXTURE_NOW_MS});
  const invalidView = PAGES.calendar.page(store.getState(), context);
  assert.match(invalidView.html, /data-calendar-error[^>]*>End must be after start</);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(invalidView.html, context.assetUrl)));
});

test('Calendar layout changes fully render only for month, day, World, and form mode', () => {
  const state = createInitialState();
  const layout = PAGES.calendar.layout;
  const base = layout(state);
  assert.notEqual(layout(createInitialState({calendar: {showWorldClocks: true}})), base);
  assert.notEqual(layout(createInitialState({calendar: {monthMs: state.calendar.monthMs + 1}})), base);
  assert.notEqual(layout(createInitialState({calendar: {selectedDay: '2026-12-24'}})), base);
  const draft = {mode: 'add', id: null, title: 'Dinner', date: '2026-12-23', start: '18:00', end: '19:00', calendar: 'Personal', error: ''};
  const editing = createInitialState({calendar: {draft}});
  assert.notEqual(layout(editing), base);
  const changed = createInitialState({calendar: {draft: {...draft, title: 'Dinner updated', error: 'End must be after start'}}});
  assert.equal(layout(changed), layout(editing));
});

test('targeted Calendar updates preserve focused inputs and change only error and World time text', () => {
  const store = createIslandStore({page: 'calendar'});
  store.dispatch({type: 'calendar/start-add', nowMs: FIXTURE_NOW_MS});
  const view = PAGES.calendar.page(store.getState(), context);
  const input = {value: 'Dinner', selectionStart: 2, selectionEnd: 4};
  const error = {textContent: ''};
  const root = {
    innerHTML: 'unchanged',
    querySelector: selector => selector === '[data-calendar-error]' ? error : selector === '[data-field="title"]' ? input : null,
    querySelectorAll: () => [],
  };
  store.dispatch({type: 'calendar/change-draft', field: 'title', value: 'Dinner', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'start', value: '19:00', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/change-draft', field: 'end', value: '18:00', nowMs: FIXTURE_NOW_MS});
  store.dispatch({type: 'calendar/save', nowMs: FIXTURE_NOW_MS});
  view.update(root, store.getState(), context);
  assert.equal(root.innerHTML, 'unchanged');
  assert.equal(input.value, 'Dinner');
  assert.equal(input.selectionStart, 2);
  assert.equal(input.selectionEnd, 4);
  assert.equal(error.textContent, 'End must be after start');

  const world = createInitialState({calendar: {showWorldClocks: true}});
  const worldView = PAGES.calendar.page(world, context);
  const jakarta = {textContent: ''};
  const london = {textContent: ''};
  const worldRoot = {
    innerHTML: 'unchanged',
    querySelector: () => null,
    querySelectorAll: selector => selector === '[data-world-time]' ? [jakarta, london] : [],
  };
  jakarta.dataset = {worldTime: 'Asia/Jakarta'};
  london.dataset = {worldTime: 'Europe/London'};
  const at = FIXTURE_NOW_MS + 60_000;
  worldView.update(worldRoot, createInitialState({nowMs: at, calendar: {showWorldClocks: true}}), context);
  const time = timezone => new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(at);
  assert.equal(jakarta.textContent, time('Asia/Jakarta'));
  assert.equal(london.textContent, time('Europe/London'));
  assert.equal(worldRoot.innerHTML, 'unchanged');
});

test('Calendar mount fully renders form mode changes but not draft edits', () => {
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
    initialState: {page: 'calendar'}, assetUrl: context.assetUrl, guardControls: true, now: () => FIXTURE_NOW_MS,
  });
  const cleanup = mount(el, 'calendar', ctx);
  assert.match(el.innerHTML, /Desktop design sync/);
  ctx.dispatch({type: 'calendar/start-add'});
  assert.match(el.innerHTML, /<form/);
  const formMarkup = el.innerHTML;
  ctx.dispatch({type: 'calendar/change-draft', field: 'title', value: 'Dinner'});
  assert.equal(el.innerHTML, formMarkup);
  ctx.dispatch({type: 'calendar/cancel-form'});
  assert.doesNotMatch(el.innerHTML, /<form/);
  assert.match(el.innerHTML, /Desktop design sync/);
  const agendaMarkup = el.innerHTML;
  ctx.dispatch({type: 'calendar/remove', id: 1});
  assert.notEqual(el.innerHTML, agendaMarkup);
  assert.doesNotMatch(el.innerHTML, /Demo focus review/);
  assert.match(el.innerHTML, /Desktop design sync/);
  cleanup();
  assert.equal(el.innerHTML, '');
});
