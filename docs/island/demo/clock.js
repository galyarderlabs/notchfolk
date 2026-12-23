// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

export function nextClockDelay(state, page, nowMs) {
  void state;
  void page;
  void nowMs;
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
