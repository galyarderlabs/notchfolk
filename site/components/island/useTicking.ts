'use client';

import {useEffect, useRef, useState} from 'react';
import {useNotchfolkApi} from './store';

/** A ticked reminder stays in Active briefly so a second tap can undo it. */
const LINGER = 900;

export function useTicking() {
  const api = useNotchfolkApi();
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const [lingering, setLingering] = useState<ReadonlySet<number>>(new Set());

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(timer => clearTimeout(timer));
      pending.clear();
    };
  }, []);

  const stop = (id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setLingering(new Set(timers.current.keys()));
  };

  const drop = (id: number) => {
    stop(id);
    api.getState().set(s => ({reminders: s.reminders.filter(r => r.id !== id)}));
  };

  const tick = (id: number, done: boolean) => {
    stop(id);
    if (done) {
      timers.current.set(id, setTimeout(() => stop(id), LINGER));
      setLingering(new Set(timers.current.keys()));
    }
    api.getState().set(s => ({reminders: s.reminders.map(r => (r.id === id ? {...r, done} : r))}));
  };
  return {tick, drop, lingering};
}
