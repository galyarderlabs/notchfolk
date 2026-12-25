// Notchfolk's star count on GitHub, asked once per visit and kept for the rest of it. Imported by client components only.

import {useEffect, useState} from 'react';
import {STARS} from './site';

const KEY = 'notchfolk-stars';
const FRESH = 60 * 60 * 1000;
let asking: Promise<number | null> | null = null;

async function ask(): Promise<number | null> {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as {n: number; at: number} | null;
    if (kept && Date.now() - kept.at < FRESH)
      return kept.n;
  } catch {}
  try {
    const res = await fetch('https://api.github.com/repos/galyarderlabs/notchfolk', {headers: {Accept: 'application/vnd.github+json'}});
    if (!res.ok)
      return null;
    const n = (await res.json()).stargazers_count;
    if (typeof n !== 'number')
      return null;
    try {
      sessionStorage.setItem(KEY, JSON.stringify({n, at: Date.now()}));
    } catch {}
    return n;
  } catch {
    return null;
  }
}

/** The count: as it was when the site was built, until GitHub has answered. */
export function useStars() {
  const [stars, setStars] = useState(STARS);
  useEffect(() => {
    let on = true;
    (asking ??= ask()).then(n => on && n !== null && setStars(n));
    return () => {
      on = false;
    };
  }, []);
  return stars;
}

/** 221, 1.2k, 12k. */
export function formatStars(n: number) {
  if (n < 1000)
    return String(n);
  return `${(n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, '')}k`;
}
