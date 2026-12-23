// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {createInitialState} from './fixtures.js';
import {reduceCall} from './call.js';
import {reduceCalendar} from './calendar.js';
import {reduceMedia} from './media.js';
import {reduceNotifications} from './notifications.js';
import {availablePages} from './pages.js';
import {reduceTimer} from './timer.js';

export function reduceIsland(state, action) {
  const time = Number.isFinite(action?.nowMs) ? {nowMs: action.nowMs} : {};
  const timedAction = action?.type === 'runtime/tick'
    || (typeof action?.type === 'string' && (action.type.startsWith('media/') || action.type.startsWith('timer/')
      || action.type.startsWith('call/') || action.type.startsWith('notifications/')
      || action.type.startsWith('calendar/')));
  if (timedAction) {
    const media = reduceMedia(state.media, action);
    const timer = reduceTimer(state.timer, {...action, nowMs: action.nowMs ?? state.nowMs});
    const call = reduceCall(state.call, action);
    const notifications = reduceNotifications(state.notifications, action);
    const calendar = reduceCalendar(state.calendar, action);
    let page = state.page;
    if (action.type === 'media/restore' && action.openPage === true) page = 'music';
    else if (media !== state.media && action.type === 'media/dismiss' && media.dismissed && page === 'music') page = 'home';
    if (action.type === 'call/set-active' && action.active === true && call.active && action.openPage === true) {
      page = 'call';
    } else if (action.type === 'call/set-active' && action.active === false && !call.active && page === 'call') {
      page = 'home';
    }
    if (media === state.media && timer === state.timer && call === state.call
      && notifications === state.notifications && calendar === state.calendar && page === state.page) {
      if (action.type === 'runtime/tick' && Number.isFinite(action.nowMs) && state.nowMs !== action.nowMs) {
        return {...state, nowMs: action.nowMs};
      }
      return state;
    }
    return {...state, media, timer, call, notifications, calendar, page, ...time};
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
  const calendar = state.page === 'calendar' && action.page !== 'calendar' && state.calendar.draft
    ? {...state.calendar, draft: null}
    : state.calendar;
  if (state.open && state.page === action.page && timer === state.timer && calendar === state.calendar
    && (!Number.isFinite(action.nowMs) || state.nowMs === action.nowMs)) return state;
  return {...state, open: true, page: action.page, timer, calendar, ...time};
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
