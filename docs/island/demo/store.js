// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {createInitialState} from './fixtures.js';
import {reduceMedia} from './media.js';
import {availablePages} from './pages.js';
import {reduceTimer} from './timer.js';

export function reduceIsland(state, action) {
  const time = Number.isFinite(action?.nowMs) ? {nowMs: action.nowMs} : {};
  const timedAction = action?.type === 'runtime/tick'
    || (typeof action?.type === 'string' && (action.type.startsWith('media/') || action.type.startsWith('timer/')));
  if (timedAction) {
    const media = reduceMedia(state.media, action);
    const timer = reduceTimer(state.timer, {...action, nowMs: action.nowMs ?? state.nowMs});
    const page = action.type === 'media/restore' && action.openPage === true ? 'music'
      : media !== state.media && action.type === 'media/dismiss' && media.dismissed && state.page === 'music'
        ? 'home'
        : state.page;
    if (media === state.media && timer === state.timer && page === state.page) {
      if (action.type === 'runtime/tick' && Number.isFinite(action.nowMs) && state.nowMs !== action.nowMs) {
        return {...state, nowMs: action.nowMs};
      }
      return state;
    }
    return {...state, media, timer, page, ...time};
  }
  if (action?.type === 'island/open' || action?.type === 'island/close') {
    const open = action.type === 'island/open';
    if (state.open === open && (!Number.isFinite(action.nowMs) || state.nowMs === action.nowMs)) return state;
    return {...state, open, ...time};
  }
  if (action?.type !== 'island/page' || !availablePages(state).includes(action.page)) return state;
  const timer = state.page === 'focus' && action.page !== 'focus' && state.timer.more
    ? {...state.timer, more: false}
    : state.timer;
  if (state.open && state.page === action.page && timer === state.timer
    && (!Number.isFinite(action.nowMs) || state.nowMs === action.nowMs)) return state;
  return {...state, open: true, page: action.page, timer, ...time};
}

export function createIslandStore(overrides = {}) {
  let state = createInitialState(overrides);
  const listeners = new Set();
  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispatch(action) {
      const next = reduceIsland(state, action);
      if (next === state) return state;
      state = next;
      for (const listener of [...listeners]) listener();
      return state;
    },
  };
}
