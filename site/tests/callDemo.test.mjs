// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {createIslandStore} from '../../docs/island/demo/store.js';
import {availablePages} from '../../docs/island/demo/pages.js';
import {callView} from '../../docs/island/demo/call.js';
import {nextClockDelay} from '../../docs/island/demo/clock.js';
import {FIXTURE_NOW_MS, createInitialState} from '../../docs/island/demo/fixtures.js';
import {PAGES, mount} from '../../docs/island/real.js';
import {createDemoContext} from '../../docs/island/demo/runtime.js';
import {MARKUP_ACTIONS, assertControlMarkup} from '../../docs/island/demo/actions.js';
import {resolveAssetReferences} from '../../docs/island/demo/assets.js';
import {assetManifest} from '../asset-manifest.mjs';

const context = {assetUrl: name => `/assets/${name}`, guardControls: true};

function node(dataset = {}) {
  const classes = new Set();
  return {
    dataset, style: {}, attributes: {}, disabled: false, innerHTML: '', textContent: '', classes,
    classList: {toggle: (name, force) => force ? classes.add(name) : classes.delete(name)},
    setAttribute(name, value) { this.attributes[name] = String(value); },
    removeAttribute(name) { delete this.attributes[name]; },
    getAttribute(name) { return this.attributes[name] ?? null; },
  };
}

function root(selectors = {}) {
  return {
    innerHTML: 'unchanged',
    querySelector: selector => selectors[selector] ?? null,
    querySelectorAll: () => [],
  };
}

test('Call exists first only during the active fixture', () => {
  const store = createIslandStore();
  assert.equal(availablePages(store.getState()).includes('call'), false);
  store.dispatch({type: 'call/set-active', active: true, openPage: true, nowMs: FIXTURE_NOW_MS});
  assert.equal(availablePages(store.getState())[0], 'call');
  assert.equal(store.getState().page, 'call');
  assert.equal(callView(store.getState().call, FIXTURE_NOW_MS).durationMs, 252_000);
  store.dispatch({type: 'call/toggle-mute', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().call.muted, true);
  store.dispatch({type: 'call/set-active', active: false, nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().page, 'home');
});

test('Call uses its own visible second boundary', () => {
  const store = createIslandStore({call: {active: true, startedAtMs: FIXTURE_NOW_MS - 252_000}});
  assert.equal(nextClockDelay(store.getState(), 'call', FIXTURE_NOW_MS), 1010);
  assert.equal(nextClockDelay(store.getState(), 'call', FIXTURE_NOW_MS + 1), 1009);
  store.dispatch({type: 'call/set-active', active: false, nowMs: FIXTURE_NOW_MS});
  assert.equal(nextClockDelay(store.getState(), 'call', FIXTURE_NOW_MS), null);
});

test('activation resets the published fixture start and openPage is explicit', () => {
  const store = createIslandStore();
  store.dispatch({type: 'call/set-active', active: true, openPage: false, nowMs: FIXTURE_NOW_MS + 1000});
  assert.equal(store.getState().call.active, true);
  assert.equal(store.getState().call.startedAtMs, FIXTURE_NOW_MS + 1000 - 252_000);
  assert.equal(store.getState().page, 'music');
  store.dispatch({type: 'island/page', page: 'call', nowMs: FIXTURE_NOW_MS + 2000});
  assert.equal(store.getState().page, 'call');
  store.dispatch({type: 'call/set-active', active: false, nowMs: FIXTURE_NOW_MS + 3000});
  assert.equal(store.getState().page, 'home');
  store.dispatch({type: 'call/set-active', active: true, openPage: false, nowMs: FIXTURE_NOW_MS + 4000});
  assert.equal(store.getState().call.startedAtMs, FIXTURE_NOW_MS + 4000 - 252_000);
  assert.equal(store.getState().page, 'home');
});

test('invalid and inactive Call actions return identical state without notifying', () => {
  const store = createIslandStore();
  let calls = 0;
  store.subscribe(() => { calls += 1; });
  for (const action of [
    {type: 'call/toggle-mute'},
    {type: 'call/set-active', active: 'true', openPage: true},
    {type: 'call/set-active', active: true},
    {type: 'call/open'},
    {type: 'call/unknown'},
  ]) {
    const before = store.getState();
    store.dispatch({...action, nowMs: action.active === true ? undefined : FIXTURE_NOW_MS + 1000});
    assert.equal(store.getState(), before, action.type);
  }
  assert.equal(calls, 0);
});

test('callView clamps future starts and derives the canonical service from the title', () => {
  const view = callView({
    active: true,
    muted: false,
    name: 'Demo Contact',
    title: 'Demo Contact — Zoom',
    service: 'WhatsApp',
    startedAtMs: FIXTURE_NOW_MS + 5000,
  }, FIXTURE_NOW_MS);
  assert.equal(view.durationMs, 0);
  assert.equal(view.service, 'Zoom');
  assert.equal(callView(createInitialState().call, FIXTURE_NOW_MS + 252_000).durationMs, 504_000);
});

test('active Call markup has only honest source controls and a non-interactive preview', () => {
  const state = createInitialState({page: 'call', call: {active: true}});
  const view = PAGES.call.page(state, context);
  assert.equal(PAGES.call.layout(state), 'true');
  assert.match(view.html, /Demo Contact/);
  assert.match(view.html, /Demo call/);
  assert.match(view.html, /4:12/);
  assert.match(view.html, /Voice call · WhatsApp/);
  assert.match(view.html, /data-action="call\/toggle-mute"/);
  assert.match(view.html, /notchfolk-mic-symbolic\.svg/);
  assert.match(view.html, /Open call requires GNOME/);
  assert.match(view.html, /disabled aria-disabled="true" style="opacity:\.45;/);
  assert.doesNotMatch(view.html, />Speaker<|>Camera<|>End<|Rani Kusuma|Video off/);
  const preview = /<div[^>]*data-call-preview[^>]*>/.exec(view.html)?.[0];
  assert.ok(preview);
  assert.doesNotMatch(preview, /data-action|role="button"|tabindex|notchfolk-call-preview-button/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(view.html, context.assetUrl)));
  assert.equal(MARKUP_ACTIONS.has('call/toggle-mute'), true);
  assert.equal(MARKUP_ACTIONS.has('call/set-active'), false);
  assert.equal(MARKUP_ACTIONS.has('call/open'), false);
  for (const icon of ['notchfolk-mic-symbolic.svg', 'notchfolk-mic-off-symbolic.svg', 'notchfolk-open-symbolic.svg']) {
    assert.ok(assetManifest.some(entry => entry.name === `icons/${icon}`), icon);
  }
});

test('inactive Call renders no simulated call controls', () => {
  const state = createInitialState();
  const view = PAGES.call.page(state, context);
  assert.equal(PAGES.call.layout(state), 'false');
  assert.match(view.html, /No active call/);
  assert.doesNotMatch(view.html, /data-action="call|Open call requires GNOME|Demo Contact/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(view.html, context.assetUrl)));
});

test('Call targeted updates preserve controls across duration ticks and change mute state explicitly', () => {
  const duration = node();
  const mute = node();
  mute.innerHTML = 'original mute markup';
  const el = root({'[data-call-duration]': duration, '[data-call-mute]': mute});
  const initial = createInitialState({call: {active: true}});
  const view = PAGES.call.page(initial, context);
  const ticked = createInitialState({nowMs: FIXTURE_NOW_MS + 1000, call: {active: true}});
  view.update(el, ticked, context);
  assert.equal(el.innerHTML, 'unchanged');
  assert.equal(duration.textContent, '4:13');
  assert.equal(mute.innerHTML, 'original mute markup');
  const muted = createInitialState({nowMs: FIXTURE_NOW_MS + 1000, call: {active: true, muted: true}});
  view.update(el, muted, context);
  assert.equal(el.innerHTML, 'unchanged');
  assert.match(mute.innerHTML, /notchfolk-mic-off-symbolic\.svg/);
  assert.match(mute.innerHTML, /Muted/);
  assert.equal(mute.attributes['aria-label'], 'Unmute the microphone');
  assert.equal(mute.attributes['aria-pressed'], 'true');
  assert.equal(mute.classes.has('checked'), true);
});

test('Call mount fully renders availability changes and cleans up its clock', () => {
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
  let now = FIXTURE_NOW_MS;
  const ctx = createDemoContext({
    initialState: {page: 'call'}, assetUrl: context.assetUrl, guardControls: true, now: () => now,
  });
  const cleanup = mount(el, 'call', ctx);
  assert.match(el.innerHTML, /No active call/);
  ctx.dispatch({type: 'call/set-active', active: true, openPage: true});
  assert.equal(ctx.getState().page, 'call');
  assert.match(el.innerHTML, /Demo Contact/);
  const activeMarkup = el.innerHTML;
  now += 1000;
  ctx.dispatch({type: 'runtime/tick'});
  assert.equal(el.innerHTML, activeMarkup);
  ctx.dispatch({type: 'call/set-active', active: false});
  assert.equal(ctx.getState().page, 'home');
  assert.match(el.innerHTML, /No active call/);
  cleanup();
  cleanup();
  assert.equal(el.innerHTML, '');
  assert.ok([...listeners.values()].every(items => items.size === 0));
});
