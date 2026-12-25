// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {connectClock as connectContextClock} from './clock.js';
import {createIslandStore} from './store.js';

export function createDemoContext({
  initialState = {},
  assetUrl = name => name,
  now,
  guardControls = true,
} = {}) {
  const store = createIslandStore(initialState);
  // Demo clock: anchored at the fixture time (state.nowMs, normally
  // FIXTURE_NOW_MS) and advancing with real elapsed time since this
  // context was created. Using wall-clock Date.now() directly made
  // playback materialize days past the fixture sample, so pausing
  // jumped the position to the end of the track. Callers may still
  // inject `now` (tests pin it to FIXTURE_NOW_MS).
  const anchorMs = store.getState().nowMs;
  const startedAtMs = Date.now();
  const clock = now ?? (() => anchorMs + (Date.now() - startedAtMs));
  const dispatch = action => store.dispatch({...action, nowMs: action?.nowMs ?? clock()});
  const context = {getState: store.getState, subscribe: store.subscribe, dispatch, now: clock};
  return {
    getState: store.getState,
    subscribe: store.subscribe,
    dispatch,
    now: clock,
    assetUrl,
    connectClock: (element, page) => connectContextClock(context, element, page),
    guardControls,
  };
}
