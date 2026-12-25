// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {LENGTHS, PRESETS, SWITCHES, canStep, heldNow, presetOf, stepped, typedMinutes} from '../../../gnome-extension/src/timerRules.js';

const MINUTE_MS = 60_000;
const PHASES = new Set(['idle', 'focus', 'short_break', 'long_break']);

export const DEFAULT_TIMER_CONFIG = {
  focus_minutes: 25,
  short_break_minutes: 5,
  long_break_minutes: 15,
  sessions_before_long_break: 4,
  auto_start_breaks: true,
  auto_start_focus: true,
  auto_focus_settled: true,
};

function settledConfig(config = DEFAULT_TIMER_CONFIG) {
  const settled = {...DEFAULT_TIMER_CONFIG, ...config};
  if (!settled.auto_focus_settled) {
    settled.auto_start_focus = true;
    settled.auto_focus_settled = true;
  }
  return settled;
}

function phaseDuration(config, phase) {
  const key = {
    focus: 'focus_minutes',
    short_break: 'short_break_minutes',
    long_break: 'long_break_minutes',
  }[phase];
  return key ? Math.max(1, Number(config[key]) || 0) * MINUTE_MS : 0;
}

function running(timer) {
  return timer.running === true && Number.isFinite(timer.ends_at_ms);
}

function enter(timer, phase, nowMs, shouldRun) {
  const durationMs = phaseDuration(timer.config, phase);
  return {
    ...timer,
    phase,
    running: shouldRun,
    ends_at_ms: shouldRun ? nowMs + durationMs : null,
    started_at_ms: shouldRun ? nowMs : null,
    remaining_ms: durationMs,
    duration_ms: durationMs,
    more: timer.phase === 'focus' && phase !== 'focus' ? false : timer.more,
  };
}

function advance(timer, nowMs, completed) {
  const finished = timer.phase;
  let completedSessions = timer.completed_sessions;
  let next;
  let autoStart;
  if (finished === 'focus') {
    if (completed) completedSessions += 1;
    const every = Math.max(1, timer.config.sessions_before_long_break);
    const long = completed && completedSessions % every === 0;
    next = long ? 'long_break' : 'short_break';
    autoStart = timer.config.auto_start_breaks;
  } else if (finished === 'long_break') {
    completedSessions = 0;
    next = 'focus';
    autoStart = timer.config.auto_start_focus;
  } else {
    next = 'focus';
    autoStart = timer.config.auto_start_focus;
  }
  return {
    timer: {...enter(timer, next, nowMs, autoStart), completed_sessions: completedSessions},
    transition: {finished, next},
  };
}

export function createTimer(config = DEFAULT_TIMER_CONFIG) {
  const settled = settledConfig(config);
  const durationMs = phaseDuration(settled, 'focus');
  return {
    phase: 'idle',
    running: false,
    ends_at_ms: null,
    started_at_ms: null,
    remaining_ms: durationMs,
    duration_ms: durationMs,
    completed_sessions: 0,
    config: settled,
    more: false,
  };
}

export function restoreTimer(config, state = {}) {
  const settled = settledConfig(config);
  if (!PHASES.has(state.phase) || state.phase === 'idle') {
    return {...createTimer(settled), more: state.more === true};
  }
  const durationMs = state.duration_ms > 0 ? state.duration_ms : phaseDuration(settled, state.phase);
  const isRunning = state.running === true && Number.isFinite(state.ends_at_ms);
  const remaining = Number.isFinite(state.remaining_ms) ? state.remaining_ms : 0;
  return {
    phase: state.phase,
    running: isRunning,
    ends_at_ms: isRunning ? state.ends_at_ms : null,
    started_at_ms: Number.isFinite(state.started_at_ms) ? state.started_at_ms : null,
    remaining_ms: Math.min(durationMs, Math.max(0, remaining)),
    duration_ms: durationMs,
    completed_sessions: Math.max(0, Math.floor(state.completed_sessions || 0)),
    config: settled,
    more: state.more === true,
  };
}

export function timerView(timer, nowMs) {
  const idle = timer.phase === 'idle';
  const isRunning = running(timer);
  const durationMs = idle ? phaseDuration(timer.config, 'focus') : timer.duration_ms;
  const remainingMs = isRunning
    ? Math.max(0, timer.ends_at_ms - nowMs)
    : idle ? phaseDuration(timer.config, 'focus') : timer.remaining_ms;
  return {
    ...timer,
    running: isRunning,
    remaining_ms: remainingMs,
    duration_ms: durationMs,
    sessions_before_long_break: timer.config.sessions_before_long_break,
  };
}

export function startTimer(timer, nowMs) {
  if (running(timer)) return timer;
  if (timer.phase === 'idle') return enter(timer, 'focus', nowMs, true);
  return {
    ...timer,
    running: true,
    ends_at_ms: nowMs + timer.remaining_ms,
    started_at_ms: timer.started_at_ms ?? nowMs,
  };
}

export function pauseTimer(timer, nowMs) {
  if (!running(timer)) return timer;
  return {
    ...timer,
    running: false,
    ends_at_ms: null,
    remaining_ms: Math.max(0, timer.ends_at_ms - nowMs),
  };
}

export function stopTimer(timer) {
  return createTimer(timer.config);
}

export function skipTimer(timer, nowMs) {
  if (timer.phase === 'idle') return {timer, transition: null};
  return advance(timer, nowMs, false);
}

export function tickTimer(timer, nowMs) {
  if (!running(timer) || nowMs < timer.ends_at_ms) return {timer, transition: null};
  return advance(timer, nowMs, true);
}

export function setTimerConfig(timer, config) {
  const settled = settledConfig(config);
  const unchanged = Object.keys(DEFAULT_TIMER_CONFIG).every(key => timer.config[key] === settled[key]);
  if (unchanged) return timer;
  if (timer.phase === 'idle') {
    const durationMs = phaseDuration(settled, 'focus');
    return {...timer, config: settled, remaining_ms: durationMs, duration_ms: durationMs};
  }
  return {...timer, config: settled};
}

function switchValue(value) {
  if (value === true || value === 1 || value === '1') return true;
  if (value === false || value === 0 || value === '0') return false;
  return null;
}

export function reduceTimer(timer, action) {
  const nowMs = action?.nowMs;
  switch (action?.type) {
    case 'runtime/tick':
      return Number.isFinite(nowMs) ? tickTimer(timer, nowMs).timer : timer;
    case 'timer/toggle':
      if (!Number.isFinite(nowMs)) return timer;
      return running(timer) ? pauseTimer(timer, nowMs) : startTimer(timer, nowMs);
    case 'timer/reset':
      return timer.phase === 'idle' ? timer : stopTimer(timer);
    case 'timer/more': {
      const more = switchValue(action.value);
      if (more === null || more === timer.more) return timer;
      return {...timer, more};
    }
    case 'timer/step': {
      const length = LENGTHS.find(item => item.key === action.key);
      if (!length || ![-1, 1].includes(action.direction) || heldNow(length, timer.phase)
        || !canStep(length, timer.config[length.key], action.direction)) return timer;
      return setTimerConfig(timer, {
        ...timer.config,
        [length.key]: stepped(length, timer.config[length.key], action.direction),
      });
    }
    case 'timer/preset': {
      if (action.preset === -1) return timer;
      if (timer.phase !== 'idle' || !Number.isInteger(action.preset) || !PRESETS[action.preset]
        || presetOf(timer.config) === action.preset) return timer;
      return setTimerConfig(timer, {...timer.config, ...PRESETS[action.preset]});
    }
    case 'timer/set-length': {
      const length = LENGTHS.find(item => item.key === action.key);
      if (!length || heldNow(length, timer.phase)) return timer;
      const value = typedMinutes(String(action.value ?? ''), length.min, length.max);
      if (value === null || value === timer.config[length.key]) return timer;
      return setTimerConfig(timer, {...timer.config, [length.key]: value});
    }
    case 'timer/set-switch': {
      if (!SWITCHES.some(item => item.key === action.key)) return timer;
      const value = switchValue(action.value);
      if (value === null || value === timer.config[action.key]) return timer;
      return setTimerConfig(timer, {...timer.config, [action.key]: value});
    }
    default:
      return timer;
  }
}
