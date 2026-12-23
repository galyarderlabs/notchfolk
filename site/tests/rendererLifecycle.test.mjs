// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {PAGES, mount} from '../../docs/island/real.js';
import {resolveAssetReferences} from '../../docs/island/demo/assets.js';
import {MARKUP_ACTIONS, actionFromElement, assertControlMarkup, bindActions} from '../../docs/island/demo/actions.js';
import {createDemoContext} from '../../docs/island/demo/runtime.js';

function context() {
  const listeners = new Set();
  let state = {value: 0};
  return {
    getState: () => state,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    dispatch() { state = {value: state.value + 1}; for (const listener of listeners) listener(); },
    assetUrl: name => `/notchfolk/_next/static/media/${name}`,
    connectClock: () => () => {},
    guardControls: true,
  };
}

const element = () => {
  const listeners = new Map();
  return {
    innerHTML: '', textContent: '', listeners,
    querySelectorAll: () => [], querySelector: () => null, contains: () => true,
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(listener);
    },
    removeEventListener(type, listener) { listeners.get(type)?.delete(listener); },
    replaceChildren() { this.innerHTML = ''; },
  };
};

const flush = () => new Promise(resolve => setImmediate(resolve));

test('mount runs after once per render and cleanup is idempotent', (t) => {
  const originalFrame = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = callback => { callback(); return 1; };
  t.after(() => {
    if (originalFrame === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = originalFrame;
    delete PAGES.lifecycleTest;
  });
  let after = 0;
  let cleaned = 0;
  PAGES.lifecycleTest = {w: 100, h: 100, page: () => ({
    html: '<button data-action="island/open" aria-label="Open">Open</button>',
    after: () => { after += 1; return () => { cleaned += 1; }; },
  })};
  const ctx = context();
  const el = element();
  const cleanup = mount(el, 'lifecycleTest', ctx);
  assert.equal(typeof cleanup, 'function');
  assert.equal(after, 1);
  ctx.dispatch();
  assert.equal(after, 2);
  assert.equal(cleaned, 1);
  cleanup();
  cleanup();
  assert.equal(cleaned, 2);
  assert.equal(el.innerHTML, '');
  assert.ok([...el.listeners.values()].every(listeners => listeners.size === 0));
});

test('a tick uses targeted update instead of replacing focused markup', (t) => {
  t.after(() => { delete PAGES.updateTest; });
  let after = 0;
  let updates = 0;
  PAGES.updateTest = {
    w: 100, h: 100, layout: () => 'same',
    page: () => ({
      html: '<label>Value<input data-action="island/open" aria-label="Value"></label>',
      after: () => { after += 1; return () => {}; },
      update: (el, state) => { updates += 1; el.updatedValue = state.value; },
    }),
  };
  const ctx = context();
  const el = element();
  const cleanup = mount(el, 'updateTest', ctx);
  const markup = el.innerHTML;
  ctx.dispatch();
  assert.equal(updates, 1);
  assert.equal(el.updatedValue, 1);
  assert.equal(el.innerHTML, markup);
  assert.equal(after, 1);
  cleanup();
});

test('structural renders restore explicit focus and unknown pages are disposable', (t) => {
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => {
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else delete globalThis.document;
    delete PAGES.focusTest;
  });
  const focusCalls = [];
  const focusTarget = {dataset: {focusKey: 'save'}, focus: options => focusCalls.push(options)};
  const el = element();
  el.querySelectorAll = selector => selector === '[data-focus-key]' ? [focusTarget] : [];
  el.querySelector = () => null;
  Object.defineProperty(globalThis, 'document', {
    value: {activeElement: {dataset: {focusKey: 'save'}}}, configurable: true, writable: true,
  });
  PAGES.focusTest = {
    w: 100, h: 100,
    page: () => ({html: '<button data-action="island/open" aria-label="Save">Save</button>'}),
  };
  const ctx = context();
  const cleanup = mount(el, 'focusTest', ctx);
  ctx.dispatch();
  assert.deepEqual(focusCalls, [{preventScroll: true}]);
  cleanup();
  const missing = element();
  const cleanupMissing = mount(missing, 'missingPage', ctx);
  assert.equal(missing.textContent, 'no page: missingPage');
  assert.doesNotThrow(cleanupMissing);
});

test('asset resolution is per context and does not rewrite absolute URLs', () => {
  const html = '<img src="icons/notchfolk-music.svg"><img src="covers/bleachers.png"><img src="https://example.com/x.png">';
  assert.equal(resolveAssetReferences(html, name => `/assets/${name}`),
    '<img src="/assets/icons/notchfolk-music.svg"><img src="/assets/covers/bleachers.png"><img src="https://example.com/x.png">');
  assert.equal(resolveAssetReferences(html, name => name), html);
});

test('actions use data attributes and preserve explicit input strings', () => {
  const action = actionFromElement({dataset: {action: 'timer/step', key: 'focus_minutes', direction: '-1'}}, {nowMs: 10});
  assert.deepEqual(action, {type: 'timer/step', key: 'focus_minutes', direction: -1, nowMs: 10, reducedMotion: false});
  const draft = actionFromElement({dataset: {action: 'island/page', field: 'title', value: '42'}},
    {nowMs: 11, reducedMotion: true, inputValue: 'Dinner'});
  assert.deepEqual(draft, {type: 'island/page', field: 'title', value: 'Dinner', nowMs: 11, reducedMotion: true});
  assert.equal(actionFromElement({dataset: {}}, {nowMs: 10}), null);
});

test('control guards fail closed but allow links, labels, and dimmed disabled controls', () => {
  assert.throws(() => assertControlMarkup('<button>Dead</button>'), /Unwired control/);
  assert.throws(() => assertControlMarkup('<button data-action="runtime/tick">Tick</button>'), /Unwired control/);
  assert.throws(() => assertControlMarkup('<button data-action="island/open"></button>'), /accessible name/);
  assert.throws(() => assertControlMarkup('<a data-action="island/open">Open</a>'), /href/);
  assert.throws(() => assertControlMarkup('<button disabled aria-disabled="true">Open call</button>'), /dimmed/);
  assert.equal(MARKUP_ACTIONS.has('runtime/tick'), false);
  assert.doesNotThrow(() => assertControlMarkup('<button data-action="island/open">Open</button>'));
  assert.doesNotThrow(() => assertControlMarkup('<button data-action="island/open" aria-label="Open"></button>'));
  assert.doesNotThrow(() => assertControlMarkup('<a href="/notchfolk/">Home</a>'));
  assert.doesNotThrow(() => assertControlMarkup('<label for="value">Value</label><input id="value" data-action="island/open">'));
  assert.doesNotThrow(() => assertControlMarkup('<label>Value<input data-action="island/open"></label>'));
  assert.doesNotThrow(() => assertControlMarkup('<button disabled aria-disabled="true" style="opacity:.45">Open call requires GNOME</button>'));
});

test('root action binding filters events, reads reduced motion, and cleans up', (t) => {
  const originalMatchMedia = Object.getOwnPropertyDescriptor(globalThis, 'matchMedia');
  Object.defineProperty(globalThis, 'matchMedia', {
    value: () => ({matches: true}), configurable: true, writable: true,
  });
  t.after(() => {
    if (originalMatchMedia) Object.defineProperty(globalThis, 'matchMedia', originalMatchMedia);
    else delete globalThis.matchMedia;
  });
  const root = element();
  const actions = [];
  const ctx = {dispatch: action => actions.push(action)};
  const cleanup = bindActions(root, ctx);
  assert.deepEqual([...root.listeners.keys()], ['click', 'input', 'change', 'submit']);
  const button = {
    dataset: {action: 'island/page', page: 'focus'}, tagName: 'BUTTON', disabled: false,
    closest: () => button,
    getAttribute: name => name === 'aria-disabled' ? 'false' : null,
  };
  const fire = (type, target) => {
    let prevented = 0;
    for (const listener of root.listeners.get(type) ?? []) {
      listener({type, target, preventDefault: () => { prevented += 1; }});
    }
    return prevented;
  };
  assert.equal(fire('click', button), 1);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].type, 'island/page');
  assert.equal(actions[0].page, 'focus');
  assert.equal(actions[0].reducedMotion, true);
  assert.equal(fire('input', button), 0);
  assert.equal(actions.length, 1);
  const input = {
    dataset: {action: 'island/open'}, tagName: 'INPUT', type: 'text', value: 'Dinner', disabled: false,
    closest: () => input,
    getAttribute: () => null,
  };
  assert.equal(fire('input', input), 1);
  assert.equal(actions[1].value, 'Dinner');
  button.disabled = true;
  assert.equal(fire('click', button), 0);
  assert.equal(actions.length, 2);
  cleanup();
  cleanup();
  assert.ok([...root.listeners.values()].every(listeners => listeners.size === 0));
});

test('legacy renders reject stale mounts and suspend removed or offscreen roots', async () => {
  const source = readFileSync(new URL('../../docs/island/island.js', import.meta.url), 'utf8');
  let resolveReal;
  const realPromise = new Promise(resolve => { resolveReal = resolve; });
  const mounts = [];
  const cleanups = [];
  let contextCount = 0;
  const realModule = {
    canonicalPage: name => ({timer: 'focus', lyrics: 'music'}[name] ?? name),
    createDemoContext: options => { contextCount += 1; return createDemoContext(options); },
    mount(el, name, ctx) {
      mounts.push({el, name, ctx});
      return () => cleanups.push(name);
    },
  };

  let currentReal = null;
  const root = {
    dataset: {open: '1', page: 'music', cycle: '1'}, style: {}, offsetWidth: 500, isConnected: true,
    parentElement: null,
    querySelectorAll: () => [],
    querySelector(selector) {
      if (selector === '.nfk-page .nfk-real') return currentReal;
      if (selector === '.nfk-compact') return {addEventListener() {}};
      return null;
    },
  };
  Object.defineProperty(root, 'innerHTML', {
    get() { return this._innerHTML ?? ''; },
    set(value) {
      this._innerHTML = value;
      if (!value.includes('nfk-real')) { currentReal = null; return; }
      if (currentReal) currentReal.isConnected = false;
      currentReal = {dataset: {real: root.dataset.page === 'focus' ? 'timer' : root.dataset.page}, isConnected: true};
    },
  });
  const slot = {
    dataset: {fitWidth: '100%'}, style: {}, parentElement: null,
    classList: {contains: name => name === 'nfk-slot'},
    querySelector: selector => selector === '.nfk-i' ? root : null,
    getBoundingClientRect: () => ({width: 500}),
  };
  root.parentElement = slot;
  const document = {
    readyState: 'loading',
    addEventListener() {},
    getElementById: () => null,
    querySelectorAll: selector => selector === '.nfk-i' ? [root] : [],
    querySelector: () => null,
  };
  const intersectionObservers = [];
  const resizeObservers = [];
  class ObserverFake {
    constructor(callback) { this.callback = callback; this.disconnected = false; }
    observe(element) { this.element = element; this.disconnected = false; }
    disconnect() { this.disconnected = true; }
  }
  class IntersectionObserverFake extends ObserverFake {
    constructor(callback) { super(callback); intersectionObservers.push(this); }
  }
  class ResizeObserverFake extends ObserverFake {
    constructor(callback) { super(callback); resizeObservers.push(this); }
  }
  const window = {
    IntersectionObserver: IntersectionObserverFake,
    ResizeObserver: ResizeObserverFake,
    innerHeight: 800,
    NFK_REAL: realPromise,
  };
  const intervals = new Map();
  const clearedIntervals = [];
  let nextInterval = 1;
  const sandbox = {
    window, document, console, Promise,
    IntersectionObserver: IntersectionObserverFake,
    ResizeObserver: ResizeObserverFake,
    requestAnimationFrame: callback => { callback(); return 1; },
    getComputedStyle: () => ({getPropertyValue: () => '500'}),
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: callback => {
      const id = nextInterval++;
      intervals.set(id, callback);
      return id;
    },
    clearInterval: id => { clearedIntervals.push(id); intervals.delete(id); },
  };
  vm.runInNewContext(source, sandbox);

  window.NotchfolkIsland.mountAll();
  window.NotchfolkIsland.apply(root, {page: 'focus', open: true});
  resolveReal(realModule);
  await flush();
  assert.equal(mounts.length, 1);
  assert.equal(mounts[0].el, currentReal);
  assert.equal(mounts[0].name, 'timer');
  assert.equal(contextCount, 1);

  window.NotchfolkIsland.apply(root, {page: 'music', open: true});
  await flush();
  assert.equal(cleanups.length, 1);
  assert.equal(mounts.length, 2);
  assert.equal(contextCount, 1);
  assert.equal(mounts[0].ctx, mounts[1].ctx);
  assert.equal(intersectionObservers.length, 1);
  assert.equal(resizeObservers.length, 1);

  const activeInterval = [...intervals.keys()][0];
  intersectionObservers[0].callback([{target: root, isIntersecting: false}]);
  assert.equal(cleanups.length, 2);
  assert.ok(clearedIntervals.includes(activeInterval));
  assert.equal(resizeObservers[0].disconnected, true);

  intersectionObservers[0].callback([{target: root, isIntersecting: true}]);
  await flush();
  assert.equal(resizeObservers[0].disconnected, false);
  root.isConnected = false;
  intersectionObservers[0].callback([{target: root, isIntersecting: false}]);
  assert.equal(intersectionObservers[0].disconnected, true);
  const mountCount = mounts.length;
  const intervalCount = intervals.size;
  window.NotchfolkIsland.apply(root, {page: 'music', open: true});
  await flush();
  assert.equal(mounts.length, mountCount);
  assert.equal(intervals.size, intervalCount);
  window.NotchfolkIsland.mountAll();
  assert.equal(intersectionObservers.length, 1);
});
