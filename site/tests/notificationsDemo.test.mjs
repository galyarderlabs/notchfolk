// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {listOrder, shownText} from '../../gnome-extension/src/notificationRules.js';
import {createIslandStore} from '../../docs/island/demo/store.js';
import {
  EMPTY_FADE_MS, LEAVE_MS, MAX_ACTIONS, STAGGER_MAX_MS, STAGGER_MS,
  SWIPE_BACK_MS, SWIPE_CLICK_BLOCK_MS, SWIPE_DISMISS_PX, SWIPE_DISMISS_SHARE,
  SWIPE_FADE, SWIPE_START_PX, reduceNotifications, swipeDisposition,
} from '../../docs/island/demo/notifications.js';
import {nextClockDelay} from '../../docs/island/demo/clock.js';
import {FIXTURE_NOW_MS, createInitialState} from '../../docs/island/demo/fixtures.js';
import {PAGES} from '../../docs/island/real.js';
import {createDemoContext} from '../../docs/island/demo/runtime.js';
import {MARKUP_ACTIONS, assertControlMarkup} from '../../docs/island/demo/actions.js';
import {resolveAssetReferences} from '../../docs/island/demo/assets.js';
import {assetManifest} from '../asset-manifest.mjs';

const context = {assetUrl: name => `/assets/${name}`, guardControls: true};

test('urgency ordering is stable and text truncation is surrogate safe', () => {
  const rows = [{id: 'low', urgency: 0}, {id: 'normal', urgency: 1}, {id: 'critical', urgency: 3}];
  assert.deepEqual(listOrder(rows).map(row => row.id), ['critical', 'normal', 'low']);
  const text = 'a'.repeat(499) + '😀' + 'tail';
  assert.equal(shownText(text).endsWith('\ud83d'), false);
  assert.ok(shownText(text).length <= 500);
});

test('Clear uses source stagger and reduced motion removes immediately', () => {
  const store = createIslandStore();
  store.dispatch({type: 'notifications/clear', nowMs: FIXTURE_NOW_MS, reducedMotion: false});
  const removals = store.getState().notifications.items.map(item => item.removeAtMs - FIXTURE_NOW_MS);
  assert.deepEqual(removals, [240, 264, 288]);
  assert.ok(nextClockDelay(store.getState(), 'notifications', FIXTURE_NOW_MS) <= 240);
  const many = createIslandStore({notifications: {items: Array.from({length: 8}, (_, id) => ({id}))}});
  many.dispatch({type: 'notifications/clear', nowMs: FIXTURE_NOW_MS, reducedMotion: false});
  assert.equal(many.getState().notifications.items.at(-1).removeAtMs - FIXTURE_NOW_MS, 384);
  const reduced = createIslandStore();
  reduced.dispatch({type: 'notifications/clear', nowMs: FIXTURE_NOW_MS, reducedMotion: true});
  assert.equal(reduced.getState().notifications.items.length, 0);
  reduced.dispatch({type: 'runtime/tick', nowMs: FIXTURE_NOW_MS});
  assert.equal(reduced.getState().notifications.items.length, 0);
});

test('pointer and touch thresholds are distinct and vertical motion is ignored', () => {
  assert.equal(swipeDisposition({pointerType: 'mouse', dx: 9, dy: 0, width: 200}), 'ignore');
  assert.equal(swipeDisposition({pointerType: 'mouse', dx: 99, dy: 0, width: 200}), 'return');
  assert.equal(swipeDisposition({pointerType: 'mouse', dx: 100, dy: 0, width: 200}), 'dismiss');
  assert.equal(swipeDisposition({pointerType: 'pen', dx: 100, dy: 0, width: 200}), 'dismiss');
  assert.equal(swipeDisposition({pointerType: 'touch', dx: 71, dy: 0, width: 200}), 'return');
  assert.equal(swipeDisposition({pointerType: 'touch', dx: 72, dy: 0, width: 200}), 'dismiss');
  assert.equal(swipeDisposition({pointerType: 'touch', dx: 100, dy: 101, width: 200}), 'ignore');
  assert.equal(swipeDisposition({pointerType: 'mouse', dx: -100, dy: 0, width: 200}), 'ignore');
});

test('single dismiss, due removal, and DND are immutable local transitions', () => {
  const store = createIslandStore();
  const before = store.getState();
  store.dispatch({type: 'notifications/toggle-dnd', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().notifications.dnd, true);
  assert.equal(before.notifications.dnd, false);
  const at = FIXTURE_NOW_MS + 1000;
  store.dispatch({type: 'notifications/dismiss', id: 'fixture-calendar', nowMs: at, reducedMotion: false});
  const leaving = store.getState().notifications.items.find(item => item.id === 'fixture-calendar');
  assert.equal(leaving.removeAtMs, at + 240);
  store.dispatch({type: 'runtime/tick', nowMs: at + 239});
  assert.ok(store.getState().notifications.items.some(item => item.id === 'fixture-calendar'));
  store.dispatch({type: 'runtime/tick', nowMs: at + 240});
  assert.equal(store.getState().notifications.items.some(item => item.id === 'fixture-calendar'), false);
  const reduced = createIslandStore();
  reduced.dispatch({type: 'notifications/dismiss', id: 'fixture-tests', nowMs: at, reducedMotion: true});
  assert.equal(reduced.getState().notifications.items.some(item => item.id === 'fixture-tests'), false);
});

test('invalid or repeated Notification actions do not notify or postpone removal', () => {
  const store = createIslandStore();
  store.dispatch({type: 'notifications/dismiss', id: 'fixture-calendar', nowMs: FIXTURE_NOW_MS});
  const leaving = store.getState();
  let calls = 0;
  store.subscribe(() => { calls += 1; });
  for (const action of [
    {type: 'notifications/dismiss', id: 'missing', nowMs: FIXTURE_NOW_MS + 1},
    {type: 'notifications/dismiss', id: 'fixture-calendar', nowMs: FIXTURE_NOW_MS + 1},
    {type: 'notifications/dismiss', id: 'fixture-tests'},
    {type: 'notifications/clear'},
    {type: 'runtime/tick'},
    {type: 'notifications/activate', id: 'fixture-tests', nowMs: FIXTURE_NOW_MS + 1},
  ]) {
    store.dispatch(action);
  }
  assert.equal(store.getState(), leaving);
  assert.equal(calls, 0);
  const empty = createIslandStore({notifications: {items: []}});
  const beforeEmpty = empty.getState();
  empty.dispatch({type: 'notifications/clear', nowMs: FIXTURE_NOW_MS});
  assert.equal(empty.getState(), beforeEmpty);
});

test('repeated Clear preserves an existing deadline and clears the remaining fixtures', () => {
  const store = createIslandStore();
  store.dispatch({type: 'notifications/dismiss', id: 'fixture-calendar', nowMs: FIXTURE_NOW_MS});
  const deadline = store.getState().notifications.items[0].removeAtMs;
  store.dispatch({type: 'notifications/clear', nowMs: FIXTURE_NOW_MS + 1, reducedMotion: false});
  const items = store.getState().notifications.items;
  assert.equal(items[0].removeAtMs, deadline);
  assert.equal(items[1].removeAtMs, FIXTURE_NOW_MS + 1 + 264);
  assert.equal(items[2].removeAtMs, FIXTURE_NOW_MS + 1 + 288);
});

test('Notification clock uses the earliest deadline, including an immediate due tick', () => {
  const state = createInitialState({notifications: {items: [
    {id: 'later', removeAtMs: 500},
    {id: 'first', removeAtMs: 300},
    {id: 'middle', removeAtMs: 400},
  ]}});
  assert.equal(nextClockDelay(state, 'notifications', 100), 200);
  assert.equal(nextClockDelay(state, 'notifications', 300), 0);
  assert.equal(nextClockDelay(createInitialState(), 'notifications', FIXTURE_NOW_MS), null);
  assert.equal(nextClockDelay(createInitialState({notifications: {items: []}}), 'notifications', FIXTURE_NOW_MS), null);
});

test('Notification markup uses canonical ordering, captions, and honest local controls', () => {
  const state = createInitialState({page: 'notifications'});
  const view = PAGES.notifications.page(state, context);
  assert.equal(PAGES.notifications.layout(state), 'notifications');
  const ids = [...view.html.matchAll(/data-notification-id="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(ids, ['fixture-tests', 'fixture-calendar', 'fixture-message']);
  assert.match(view.html, /Now/);
  assert.match(view.html, /Earlier/);
  assert.match(view.html, /notchfolk-notification-row critical/);
  assert.match(view.html, /notchfolk-notification-row low/);
  assert.match(view.html, /Test suite ready/);
  assert.match(view.html, /Meeting in 5 min/);
  assert.match(view.html, /Fixture message only/);
  assert.doesNotMatch(view.html, /Claude Code asks|running 10 late/);
  assert.equal((view.html.match(/data-notification-activation/g) ?? []).length, 3);
  assert.equal((view.html.match(/data-action="notifications\/dismiss"/g) ?? []).length, 3);
  assert.match(view.html, /data-action="notifications\/toggle-dnd"/);
  assert.match(view.html, /data-action="notifications\/clear"/);
  assert.match(view.html, /aria-label="Available in GNOME"/);
  assert.match(view.html, /data-notification-activation[^>]*pointer-events:none/);
  assert.doesNotMatch(view.html, /data-action="notifications\/activate/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(view.html, context.assetUrl)));
  for (const action of ['toggle-dnd', 'clear', 'dismiss']) {
    assert.equal(MARKUP_ACTIONS.has(`notifications/${action}`), true, action);
  }
  assert.equal(MARKUP_ACTIONS.has('notifications/activate'), false);
  for (const icon of ['notchfolk-bell.svg', 'notchfolk-bell-off.svg', 'notchfolk-close-symbolic.svg']) {
    assert.ok(assetManifest.some(entry => entry.name === `icons/${icon}`), icon);
  }
});

test('DND, empty Clear, and action limits keep explicit accessible states', () => {
  const dnd = createInitialState({notifications: {dnd: true}});
  const dndView = PAGES.notifications.page(dnd, context);
  assert.match(dndView.html, /Do Not Disturb: new ones wait here; urgent ones still show/);
  assert.match(dndView.html, /notchfolk-bell-off\.svg/);
  assert.match(dndView.html, /data-notifications-dnd[^>]*aria-pressed="true"/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(dndView.html, context.assetUrl)));

  const empty = createInitialState({notifications: {items: []}});
  const emptyView = PAGES.notifications.page(empty, context);
  assert.match(emptyView.html, /No notifications/);
  assert.match(emptyView.html, /You’re all caught up/);
  assert.match(emptyView.html, /data-notifications-clear[^>]*disabled/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(emptyView.html, context.assetUrl)));

  const item = {
    id: 'custom', source: 'Demo', title: 'Custom title', body: 'Custom body', urgency: 2,
    createdAtMs: FIXTURE_NOW_MS, removeAtMs: null,
    actions: [{label: 'One'}, {label: 'Two'}, {label: 'Three'}, {label: 'Four'}],
  };
  const custom = createInitialState({notifications: {items: [item]}});
  const customView = PAGES.notifications.page(custom, context);
  assert.equal((customView.html.match(/data-notification-action/g) ?? []).length, MAX_ACTIONS);
  assert.match(customView.html, /One/);
  assert.match(customView.html, /Two/);
  assert.match(customView.html, /Three/);
  assert.doesNotMatch(customView.html, />Four</);
  assert.match(customView.html, /data-notification-action[^>]*disabled[^>]*aria-label="Available in GNOME"/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(customView.html, context.assetUrl)));
});

test('Notification timing and interaction constants match the canonical page', () => {
  assert.equal(MAX_ACTIONS, 3);
  assert.equal(LEAVE_MS, 240);
  assert.equal(STAGGER_MS, 24);
  assert.equal(STAGGER_MAX_MS, 144);
  assert.equal(EMPTY_FADE_MS, 180);
  assert.equal(SWIPE_START_PX, 10);
  assert.equal(SWIPE_DISMISS_SHARE, 0.5);
  assert.equal(SWIPE_DISMISS_PX, 72);
  assert.equal(SWIPE_FADE, 0.65);
  assert.equal(SWIPE_CLICK_BLOCK_MS, 50);
  assert.equal(SWIPE_BACK_MS, 180);
  const notifications = createInitialState().notifications;
  assert.equal(reduceNotifications(notifications, {type: 'unknown'}), notifications);
});

function fakeNode(dataset = {}) {
  const classes = new Set();
  const node = {
    dataset, style: {}, attributes: {}, children: [], parentNode: null, queries: {},
    hidden: false, disabled: false, innerHTML: '', textContent: '', width: 100, isConnected: true,
    animations: [], captured: null, released: 0,
    classList: {
      toggle(name, force) {
        const enabled = force === undefined ? !classes.has(name) : force;
        if (enabled) classes.add(name); else classes.delete(name);
        return enabled;
      },
      contains: name => classes.has(name),
    },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    getAttribute(name) { return this.attributes[name] ?? null; },
    removeAttribute(name) { delete this.attributes[name]; },
    querySelector(selector) { return this.queries[selector] ?? null; },
    querySelectorAll(selector) { return this.queriesAll?.[selector] ?? []; },
    getBoundingClientRect() { return {width: this.width, height: 40}; },
    animate(frames, options) {
      const animation = {
        frames, options, cancelled: false, finished: new Promise(() => {}),
        cancel() { this.cancelled = true; },
      };
      this.animations.push(animation);
      return animation;
    },
    setPointerCapture(pointerId) { this.captured = pointerId; },
    releasePointerCapture(pointerId) {
      if (this.captured === pointerId) this.captured = null;
      this.released += 1;
    },
    contains(target) { return target === this || this.children.includes(target); },
    remove() {
      const siblings = this.parentNode?.children;
      if (siblings) siblings.splice(siblings.indexOf(this), 1);
      this.parentNode = null;
      this.isConnected = false;
    },
  };
  return node;
}

function notificationHarness(t, overrides = {}, reducedMotion = false) {
  const state = createInitialState(overrides);
  const view = PAGES.notifications.page(state, context);
  const root = fakeNode();
  const list = fakeNode();
  const queries = {
    '[data-notifications-header]': fakeNode(),
    '[data-notifications-dnd]': fakeNode(),
    '[data-notifications-dnd-note]': fakeNode(),
    '[data-notifications-clear]': fakeNode(),
    '[data-notifications-list]': list,
    '[data-notifications-empty]': fakeNode(),
  };
  queries['[data-notifications-dnd-note]'].hidden = !state.notifications.dnd;
  queries['[data-notifications-empty]'].hidden = state.notifications.items.length > 0;
  const rows = new Map();
  for (const item of listOrder(state.notifications.items)) {
    const row = fakeNode({notificationId: String(item.id), leaving: item.removeAtMs == null ? '' : '1'});
    row.queries['[data-notification-caption]'] = fakeNode();
    row.queries['[data-notification-dismiss]'] = fakeNode();
    row.queries['[data-notification-time]'] = fakeNode();
    row.activation = fakeNode();
    row.children.push(row.activation);
    rows.set(String(item.id), row);
    list.children.push(row);
    row.parentNode = list;
  }
  list.insertBefore = function (row, reference) {
    if (row.parentNode) row.remove();
    const index = reference ? this.children.indexOf(reference) : this.children.length;
    this.children.splice(index < 0 ? this.children.length : index, 0, row);
    row.parentNode = this;
    row.isConnected = true;
  };
  root.querySelector = selector => queries[selector] ?? null;
  root.querySelectorAll = selector => selector === '[data-notification-id]' ? list.children : [];
  root.listeners = new Map();
  root.addEventListener = (type, listener, options = {}) => {
    if (!root.listeners.has(type)) root.listeners.set(type, new Set());
    root.listeners.get(type).add({listener, capture: options === true || options.capture === true});
  };
  root.removeEventListener = (type, listener, options = {}) => {
    const capture = options === true || options.capture === true;
    for (const entry of root.listeners.get(type) ?? []) {
      if (entry.listener === listener && entry.capture === capture) root.listeners.get(type).delete(entry);
    }
  };
  root.fire = (type, init = {}) => {
    const event = {
      type, target: root, pointerId: 1, pointerType: 'mouse', button: 0, clientX: 0, clientY: 0,
      defaultPrevented: false, propagationStopped: false,
      preventDefault() { this.defaultPrevented = true; },
      stopPropagation() { this.propagationStopped = true; },
      ...init,
    };
    for (const capture of [true, false]) {
      for (const entry of [...(root.listeners.get(type) ?? [])]) {
        if (entry.capture === capture && !event.propagationStopped) entry.listener(event);
      }
    }
    return event;
  };
  const target = row => ({
    closest(selector) {
      if (selector === '[data-notification-id]') return row;
      if (selector === '[data-notification-activation]') return row.activation;
      if (selector === 'button') return row.activation;
      return null;
    },
  });
  const originals = new Map(['matchMedia', 'IntersectionObserver']
    .map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  let observerDisconnected = false;
  Object.defineProperty(globalThis, 'matchMedia', {
    value: () => ({matches: reducedMotion}), configurable: true, writable: true,
  });
  Object.defineProperty(globalThis, 'IntersectionObserver', {
    value: class {
      constructor(callback) { this.callback = callback; this.disconnected = false; }
      observe(element) { this.element = element; }
      disconnect() { observerDisconnected = true; }
    }, configurable: true, writable: true,
  });
  let now = state.nowMs;
  const ctx = createDemoContext({
    initialState: overrides, assetUrl: context.assetUrl, guardControls: true, now: () => now,
  });
  ctx.now = () => now;
  const unsubscribe = ctx.subscribe(() => view.update(root, ctx.getState(), ctx));
  const dispose = view.after(root, ctx);
  t.after(() => {
    unsubscribe();
    dispose?.();
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  return {
    view, root, list, rows, queries, ctx, target, dispose, unsubscribe,
    get observer() { return {disconnected: observerDisconnected}; },
    now: () => now,
    setNow(value) { now = value; },
  };
}

test('Notification updates preserve the header and an active drag while other rows leave', (t) => {
  const h = notificationHarness(t, {page: 'notifications'});
  const header = h.queries['[data-notifications-header]'];
  header.innerHTML = 'header sentinel';
  const row = h.rows.get('fixture-calendar');
  const removed = h.rows.get('fixture-tests');
  const listenerCounts = () => [...h.root.listeners.values()].map(listeners => listeners.size);
  const installed = listenerCounts();
  h.root.fire('pointerdown', {target: h.target(row), pointerId: 1, clientX: 0, clientY: 0});
  h.root.fire('pointermove', {target: h.target(row), pointerId: 1, clientX: 20, clientY: 0});
  assert.equal(row.captured, 1);
  assert.equal(row.style.transform, 'translateX(20px)');
  assert.equal(row.style.opacity, String(1 - 0.65 * 20 / 100));
  h.ctx.dispatch({type: 'notifications/dismiss', id: 'fixture-tests'});
  assert.equal(removed.animations.at(-1).options.duration, 240);
  h.setNow(h.now() + 240);
  h.ctx.dispatch({type: 'runtime/tick'});
  assert.equal(header.innerHTML, 'header sentinel');
  assert.equal(h.list.children.includes(row), true);
  assert.equal(h.list.children.includes(removed), false);
  assert.equal(row.captured, 1);
  assert.equal(removed.animations.at(-1).cancelled, true);
  assert.deepEqual(listenerCounts(), installed);
  h.root.fire('pointerup', {target: h.target(row), pointerId: 1, clientX: 20, clientY: 0});
  assert.equal(row.captured, null);
  assert.ok(row.released >= 1);
  assert.equal(row.animations.at(-1).options.duration, 180);
  const blocked = h.root.fire('click', {target: h.target(row)});
  assert.equal(blocked.defaultPrevented, true);
  assert.equal(blocked.propagationStopped, true);
  h.setNow(h.now() + 50);
  const allowed = h.root.fire('click', {target: h.target(row)});
  assert.equal(allowed.defaultPrevented, false);
  assert.equal(allowed.propagationStopped, false);
  h.root.fire('pointerdown', {target: h.target(row), pointerId: 2, clientX: 0, clientY: 0});
  h.root.fire('pointermove', {target: h.target(row), pointerId: 2, clientX: 30, clientY: 0});
  assert.equal(row.captured, 2);
  h.dispose();
  h.dispose();
  assert.equal(row.captured, null);
  assert.equal(h.observer.disconnected, true);
  assert.ok([...h.root.listeners.values()].every(listeners => listeners.size === 0));
  assert.ok(row.animations.every(animation => animation.cancelled));
});

test('DND, Clear disabled state, and empty fade use targeted updates', (t) => {
  const h = notificationHarness(t, {page: 'notifications', notifications: {
    items: [createInitialState().notifications.items[1]],
  }});
  const header = h.queries['[data-notifications-header]'];
  const dnd = h.queries['[data-notifications-dnd]'];
  const note = h.queries['[data-notifications-dnd-note]'];
  const clear = h.queries['[data-notifications-clear]'];
  const empty = h.queries['[data-notifications-empty]'];
  header.innerHTML = 'header sentinel';
  h.ctx.dispatch({type: 'notifications/toggle-dnd'});
  assert.match(dnd.innerHTML, /notchfolk-bell-off\.svg/);
  assert.equal(dnd.attributes['aria-pressed'], 'true');
  assert.equal(note.hidden, false);
  assert.equal(header.innerHTML, 'header sentinel');
  h.ctx.dispatch({type: 'notifications/dismiss', id: 'fixture-tests'});
  assert.equal(clear.disabled, true);
  h.setNow(h.now() + 240);
  h.ctx.dispatch({type: 'runtime/tick'});
  assert.equal(h.list.children.length, 0);
  assert.equal(empty.hidden, false);
  assert.equal(empty.animations.at(-1).options.duration, 180);
  assert.equal(clear.disabled, true);
  assert.equal(header.innerHTML, 'header sentinel');
});

test('reduced motion snaps a dragged row back without an animation', (t) => {
  const h = notificationHarness(t, {page: 'notifications'}, true);
  const row = h.rows.get('fixture-calendar');
  h.root.fire('pointerdown', {target: h.target(row), pointerId: 1, clientX: 0, clientY: 0});
  h.root.fire('pointermove', {target: h.target(row), pointerId: 1, clientX: 20, clientY: 0});
  h.root.fire('pointerup', {target: h.target(row), pointerId: 1, clientX: 20, clientY: 0});
  assert.equal(row.style.transform, 'translateX(0px)');
  assert.equal(row.style.opacity, '1');
  assert.equal(row.animations.length, 0);
  assert.equal(row.captured, null);
});
