// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {PAGES} from '../../docs/island/real.js';
import {createDemoContext} from '../../docs/island/demo/runtime.js';
import {assertControlMarkup} from '../../docs/island/demo/actions.js';
import {resolveAssetReferences} from '../../docs/island/demo/assets.js';
import {createInitialState, FIXTURE_NOW_MS} from '../../docs/island/demo/fixtures.js';
import {CARD_PAGES, DEFAULT_HOME_CARDS} from '../../gnome-extension/src/homeRules.js';
import {assetManifest} from '../asset-manifest.mjs';

const variants = [
  {},
  {page: 'call', call: {active: true}},
  {page: 'focus', timer: {more: true}},
  {page: 'focus', timer: {phase: 'focus', running: true, more: true}},
  {page: 'music', media: {mode: 'lyrics'}},
  {page: 'music', media: {mode: 'audio', status: 'Paused'}},
  {page: 'notifications', notifications: {items: []}},
  {page: 'notifications', notifications: {dnd: true}},
  {page: 'calendar', calendar: {showWorldClocks: true}},
  {page: 'calendar', calendar: {draft: {
    mode: 'add', id: null, title: 'Dinner', date: '2026-12-23', start: '18:00', end: '19:00',
    calendar: 'Personal', error: 'End must be after start',
  }}},
];

const dynamicPages = new Set(['home', 'timer', 'notifications', 'calendar', 'music', 'lyrics', 'call']);

function render(name, override) {
  const context = createDemoContext({
    initialState: override,
    assetUrl: asset => `/assets/${asset}`,
    guardControls: true,
  });
  const view = PAGES[name].page(context.getState(), context);
  return {context, view, html: resolveAssetReferences(view.html, context.assetUrl)};
}

test('every renderer page and variant has only wired, named, or honestly disabled controls', () => {
  const failures = [];
  for (const [name, page] of Object.entries(PAGES)) {
    assert.equal(typeof page.page, 'function', name);
    for (const override of variants) {
      try {
        const {html} = render(name, override);
        assertControlMarkup(html);
        for (const opening of html.matchAll(/<([a-zA-Z][\w:-]*)([^<>]*?)>/g)) {
          const attributes = opening[2];
          const disabled = /(?:^|\s)disabled(?:\s|=|$)/.test(attributes) || /aria-disabled="true"/.test(attributes);
          if (disabled && !/style="[^"]*opacity:\s*\.45(?:;|")/.test(attributes)) {
            throw new Error(`Disabled control is not dimmed to .45: ${opening[0]}`);
          }
        }
      } catch (error) {
        failures.push(`${name} ${JSON.stringify(override)}: ${error.message}`);
      }
    }
  }
  assert.equal(failures.length, 0, failures.slice(0, 24).join('\n'));
});

test('every rendered icon and cover resolves to a manifest entry', () => {
  const names = new Set(assetManifest.map(entry => entry.name));
  const missing = new Set();
  for (const name of Object.keys(PAGES)) {
    for (const override of variants) {
      const {view} = render(name, override);
      for (const match of view.html.matchAll(/src="((?:icons|covers)\/[^"]+)"/g)) {
        if (!names.has(match[1])) missing.add(`${name}: ${match[1]}`);
      }
    }
  }
  assert.deepEqual([...missing].sort(), []);
});

test('Home has four canonical card buttons and targeted fixture summaries', () => {
  assert.ok(PAGES.home, 'Home renderer is absent');
  assert.equal(PAGES.home.w, 983);
  assert.equal(PAGES.home.h, 184);
  assert.deepEqual(DEFAULT_HOME_CARDS, ['notifications', 'focus', 'reminders', 'calendar']);
  for (const card of DEFAULT_HOME_CARDS) assert.ok(CARD_PAGES.includes(card), card);
  const state = createInitialState({page: 'home'});
  const context = createDemoContext({initialState: {page: 'home'}, guardControls: true});
  const view = PAGES.home.page(state, context);
  const buttons = [...view.html.matchAll(/<button\b([^>]*)>/g)];
  assert.equal(buttons.length, 4);
  for (const card of DEFAULT_HOME_CARDS) {
    assert.match(view.html, new RegExp(`data-action="island/page" data-page="${card}"`));
  }
  assert.match(view.html, /data-home-summary="notifications"[^>]*>3 · Test suite ready</);
  assert.match(view.html, /data-home-summary="focus"[^>]*>25:00</);
  assert.match(view.html, /data-home-summary="reminders"[^>]*>4 open · Ship the shelf scroll fix</);
  assert.match(view.html, /data-home-summary="calendar"[^>]*>DECEMBER 2026 · 2 events</);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(view.html, context.assetUrl)));

  const nodes = Object.fromEntries(['notifications', 'focus', 'reminders', 'calendar'].map(name => [name, {textContent: ''}]));
  const root = {
    innerHTML: 'unchanged',
    querySelector: selector => {
      const match = /^\[data-home-summary="([^"]+)"\]$/.exec(selector);
      return match ? nodes[match[1]] ?? null : null;
    },
  };
  const next = createInitialState({
    page: 'home',
    nowMs: FIXTURE_NOW_MS + 1000,
    notifications: {items: state.notifications.items.slice(1)},
    timer: {...state.timer, phase: 'focus', remaining_ms: 10 * 60_000},
  });
  view.update(root, next, context);
  assert.equal(root.innerHTML, 'unchanged');
  assert.equal(nodes.notifications.textContent, '2 · Test suite ready');
  assert.equal(nodes.focus.textContent, '10:00');
  assert.equal(nodes.reminders.textContent, '4 open · Ship the shelf scroll fix');
  assert.equal(nodes.calendar.textContent, 'DECEMBER 2026 · 2 events');
});

test('static pages select nothing and the control guard is enabled by default', () => {
  for (const [name, page] of Object.entries(PAGES)) {
    if (dynamicPages.has(name)) continue;
    assert.equal(typeof page.select, 'function', `${name} needs an explicit static select`);
    assert.equal(page.select(createInitialState()), null, name);
  }
  assert.equal(createDemoContext().guardControls, true);
  assert.equal(createDemoContext({guardControls: false}).guardControls, false);
});

test('unsupported fixture controls are removed and GNOME-only explanations remain visible', () => {
  const forbidden = {
    water: [/Drink ·/, /Settings/, /<button/],
    devices: [/Ring phone/, /Send clipboard/, /<button/],
    tasks: [/Add task/, /aria-label="Remove"/, /<button/],
    usage: [/<button/],
    calories: [/calorie-remove/, /calorie-form/, />Add</],
    camera: [/camera-shutter/, /camera-record/, /camera-timer/, /camera-thumb/],
    phone: [/<canvas/, /Scan with your phone/, /connected/, /Ring phone/, /Send clipboard/],
    shelf: [/shelf-field/, /shelf-phone/, /notchfolk-segmented-icons/],
    agents: [/New chat/, /History/, /agents-field/],
    weather: [/icons\/notchfolk-alert\.svg/, /icons\/notchfolk-wind\.svg/, /icons\/weather-showers-scattered-symbolic\.svg/],
  };
  const failures = [];
  for (const [name, patterns] of Object.entries(forbidden)) {
    const {html} = render(name, {});
    for (const pattern of patterns) {
      if (pattern.test(html)) failures.push(`${name}: still matches ${pattern}`);
    }
  }
  assert.match(render('terminal', {}).html, /<button[^>]*disabled[^>]*style="opacity:\.45"[^>]*>.*Open terminal requires GNOME/s);
  assert.match(render('camera', {}).html, /Camera controls require GNOME/);
  assert.match(render('phone', {}).html, /Phone pairing requires GNOME/);
  const weather = render('weather', {}).html;
  for (const icon of ['notchfolk-cloud-symbolic.svg', 'notchfolk-moon.svg', 'notchfolk-water.svg', 'notchfolk-sun-symbolic.svg']) {
    assert.ok(weather.includes(`icons/${icon}`), icon);
  }
  assert.ok(render('prayer', {}).html.includes('icons/notchfolk-sun-symbolic.svg'));
  assert.equal(failures.length, 0, failures.join('\n'));
});

test('Camera placeholder stays contained by its preview', () => {
  const {html} = render('camera', {});
  const preview = html.match(/<div class="notchfolk-camera-preview[^>]*>/)?.[0];
  assert.ok(preview, 'Camera preview container is absent');
  assert.match(preview, /style="[^"]*position:relative/);
});

test('Custom timer action targets the Work field focus key', () => {
  const {html} = render('timer', {page: 'focus', timer: {more: true}});
  const custom = html.match(/<button[^>]*data-timer-custom[^>]*>/)?.[0];
  const work = html.match(/<input[^>]*data-key="focus_minutes"[^>]*>/)?.[0];
  const target = custom?.match(/data-focus-target="([^"]+)"/)?.[1];
  const focusKey = work?.match(/data-focus-key="([^"]+)"/)?.[1];
  assert.ok(target, 'Custom focus target is absent');
  assert.ok(focusKey, 'Work focus key is absent');
  assert.equal(target, focusKey);
});

test('markup guard rejects fake button elements and enabled GNOME dispositions', () => {
  assert.throws(() => assertControlMarkup('<div class="st-button">Dead</div>'), /fake/i);
  assert.throws(() => assertControlMarkup('<div data-action="island/open">Dead</div>'), /fake/i);
  assert.throws(() => assertControlMarkup('<div data-disposition="gnome">Open</div>'), /GNOME/);
  assert.doesNotThrow(() => assertControlMarkup('<button disabled aria-disabled="true" style="opacity:.45" data-disposition="gnome">Open call requires GNOME</button>'));
});

test('new runtime modules keep document listeners scoped and avoid legacy wiring', () => {
  const files = ['../../docs/island/real.js', ...readdirSync(new URL('../../docs/island/demo/', import.meta.url))
    .filter(name => name.endsWith('.js'))
    .map(name => `../../docs/island/demo/${name}`)];
  for (const file of files) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /document\.addEventListener\(['"]click/, file);
    assert.doesNotMatch(source, /from ['"][^'"]*(?:wire|shapes)\.js['"]/, file);
    if (!file.endsWith('/clock.js')) assert.doesNotMatch(source, /document(?:Ref)?\.addEventListener/, file);
  }
  const clock = readFileSync(new URL('../../docs/island/demo/clock.js', import.meta.url), 'utf8');
  const listeners = [...clock.matchAll(/documentRef\?\.addEventListener\(['"]([^'"]+)/g)].map(match => match[1]);
  assert.deepEqual(listeners, ['visibilitychange']);
});
