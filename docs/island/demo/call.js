// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {serviceOf} from '../../../gnome-extension/src/callServices.js';

export function reduceCall(call, action) {
  switch (action?.type) {
    case 'call/set-active': {
      if (typeof action.active !== 'boolean' || action.active === call.active) return call;
      if (action.active && !Number.isFinite(action.nowMs)) return call;
      return {
        ...call,
        active: action.active,
        startedAtMs: action.active ? action.nowMs - 252_000 : call.startedAtMs,
      };
    }
    case 'call/toggle-mute':
      return call.active ? {...call, muted: !call.muted} : call;
    default:
      return call;
  }
}

export function callView(call, nowMs) {
  const elapsedMs = Number.isFinite(nowMs) && Number.isFinite(call.startedAtMs)
    ? nowMs - call.startedAtMs
    : 0;
  return {
    ...call,
    active: call.active === true,
    video: call.video === true,
    service: serviceOf(call.title) ?? null,
    durationMs: Math.max(0, elapsedMs),
  };
}
