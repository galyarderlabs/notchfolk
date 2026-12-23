// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {connectClock as connectContextClock} from './clock.js';
import {createIslandStore} from './store.js';

export function createDemoContext({
  initialState = {},
  assetUrl = name => name,
  now = Date.now,
  guardControls = false,
} = {}) {
  const store = createIslandStore(initialState);
  const dispatch = action => store.dispatch({...action, nowMs: action?.nowMs ?? now()});
  const context = {getState: store.getState, subscribe: store.subscribe, dispatch, now};
  return {
    getState: store.getState,
    subscribe: store.subscribe,
    dispatch,
    assetUrl,
    connectClock: (element, page) => connectContextClock(context, element, page),
    guardControls,
  };
}
