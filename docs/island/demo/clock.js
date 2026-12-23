// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {lengthMs, lineIndexAt, msUntilLineAt, msUntilSecondTurnsAt, positionMsAt} from '../../../gnome-extension/src/playbackRules.js';
import {callView} from './call.js';
import {mediaSample} from './media.js';
import {timerView} from './timer.js';

export function nextClockDelay(state, page, nowMs) {
  if (page === 'calendar') {
    if (!state.calendar.showWorldClocks || !Number.isFinite(nowMs)) return null;
    return 60_000 - (nowMs % 60_000) + 50;
  }
  if (page === 'notifications') {
    const deadlines = state.notifications.items.map(item => item.removeAtMs).filter(Number.isFinite);
    return deadlines.length ? Math.max(0, Math.min(...deadlines) - nowMs) : null;
  }
  if (page === 'call') {
    if (!state.call.active) return null;
    const elapsedMs = callView(state.call, nowMs).durationMs;
    return 1000 - (elapsedMs % 1000) + 10;
  }
  if (page === 'focus') {
    if (!state.timer.running) return null;
    const remaining = timerView(state.timer, nowMs).remaining_ms;
    if (remaining <= 0) return 0;
    return Math.max(0, Math.min(remaining, remaining % 1000 + 15));
  }
  if (page === 'music') {
    const media = state.media;
    if (media.status !== 'Playing' || media.dismissed) return null;
    const sample = mediaSample(state, nowMs);
    if (!sample.available) return null;
    const position = positionMsAt(sample, nowMs);
    const length = lengthMs(sample);
    if (length > 0 && position >= length) return null;
    const second = msUntilSecondTurnsAt(sample, nowMs);
    if (second === null) return null;
    if (second <= 0) return 0;
    let delay = Math.min(250, Math.ceil(second) + 2);
    if (media.mode === 'lyrics') {
      const lines = sample.lyrics ?? [];
      const index = lineIndexAt(lines, position);
      const line = msUntilLineAt(sample, lines, index, nowMs);
      if (line !== null) {
        if (line <= 0) return 0;
        delay = Math.min(delay, Math.ceil(line) + 30);
      }
    }
    return Math.max(0, delay);
  }
  return null;
}

export function connectClock({getState, subscribe, dispatch, now = Date.now}, element, page, delayFor = nextClockDelay) {
  const documentRef = typeof document === 'undefined' ? null : document;
  let disposed = false;
  let intersecting = true;
  let timeout = null;
  let observer = null;

  const clearTimer = () => {
    if (timeout === null) return;
    clearTimeout(timeout);
    timeout = null;
  };
  const readDelay = () => {
    const state = getState();
    if (!state.open || !intersecting || documentRef?.hidden) return null;
    const delay = delayFor(state, page, now());
    return Number.isFinite(delay) ? Math.max(0, delay) : null;
  };
  const schedule = () => {
    clearTimer();
    if (disposed) return;
    const delay = readDelay();
    if (delay === null) return;
    timeout = setTimeout(() => {
      timeout = null;
      if (disposed || readDelay() === null) return;
      dispatch({type: 'runtime/tick'});
      schedule();
    }, delay);
  };
  const catchUpAndSchedule = () => {
    if (disposed) return;
    if (readDelay() !== null) dispatch({type: 'runtime/tick'});
    schedule();
  };
  const onVisibility = () => {
    if (documentRef?.hidden) {
      clearTimer();
      return;
    }
    catchUpAndSchedule();
  };
  const unsubscribe = subscribe(schedule);
  documentRef?.addEventListener('visibilitychange', onVisibility);
  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(entries => {
      const wasIntersecting = intersecting;
      intersecting = entries.at(-1)?.isIntersecting ?? false;
      if (intersecting && !wasIntersecting) catchUpAndSchedule();
      else schedule();
    });
    observer.observe(element);
  }
  schedule();

  return () => {
    if (disposed) return;
    disposed = true;
    clearTimer();
    unsubscribe();
    observer?.disconnect();
    documentRef?.removeEventListener('visibilitychange', onVisibility);
  };
}
