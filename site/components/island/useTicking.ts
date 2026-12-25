'use client';

import {useEffect, useRef} from 'react';
import {useNotchfolkApi} from './store';

/** A ticked reminder waits this long before it goes, so a second tap undoes it. */
const LINGER = 900;

/** Ticking and deleting reminders, for their page and Home's card. */
export function useTicking() {
  const api = useNotchfolkApi();
  const leaving = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const drop = (id: number) => api.getState().set(s => ({reminders: s.reminders.filter(r => r.id !== id)}));
  // Left before one ticked had gone: it goes now.
  useEffect(() => {
    const timers = leaving.current;
    return () => timers.forEach((timer, id) => {
      clearTimeout(timer);
      api.getState().set(s => ({reminders: s.reminders.filter(r => r.id !== id)}));
    });
  }, [api]);

  const tick = (id: number, done: boolean) => {
    api.getState().set(s => ({reminders: s.reminders.map(r => (r.id === id ? {...r, done} : r))}));
    clearTimeout(leaving.current.get(id));
    leaving.current.delete(id);
    if (done)
      leaving.current.set(id, setTimeout(() => {
        leaving.current.delete(id);
        drop(id);
      }, LINGER));
  };
  return {tick, drop};
}
