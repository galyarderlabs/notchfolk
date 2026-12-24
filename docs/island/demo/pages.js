// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {DEFAULT_ORDER} from '../../../gnome-extension/src/pageOrder.js';

export const RENDERER_FOR_PAGE = Object.freeze({
  home: 'home', music: 'music', notifications: 'notifications', focus: 'timer',
  reminders: 'tasks', shelf: 'shelf', terminal: 'terminal', calendar: 'calendar',
  calories: 'calories', water: 'water', prayer: 'prayer', weather: 'weather',
  usage: 'usage', router: 'router', apps: 'apps', phone: 'phone', devices: 'devices',
  vitals: 'vitals', camera: 'camera', call: 'call',
});

export function rendererForPage(page) {
  return RENDERER_FOR_PAGE[page] ?? null;
}

export function canonicalPage(renderer) {
  if (renderer === 'lyrics') return 'music';
  if (renderer === 'clips' || renderer === 'files') return 'shelf';
  return Object.keys(RENDERER_FOR_PAGE).find(page => RENDERER_FOR_PAGE[page] === renderer) ?? 'music';
}

export function availablePages(state) {
  const pages = DEFAULT_ORDER.filter(page => rendererForPage(page) && !(page === 'music' && state.media.dismissed));
  return state.call.active ? ['call', ...pages] : pages;
}
