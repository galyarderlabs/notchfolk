'use client';

import {useEffect, useState, type CSSProperties} from 'react';
import {useNotchfolk} from '../store';

const POINTS = 40;
/** Where each value starts, what it drifts around, how far, and its graph's colour on black. */
const CARDS = [
  {name: 'CPU', middle: 0.16, sway: 0.1, line: '#0a85ff'},
  {name: 'Memory', middle: 0.67, sway: 0.012, line: '#30d158'},
  {name: 'GPU', middle: 0.31, sway: 0.09, line: '#bf59f2'},
  {name: 'Network', middle: 0.34, sway: 0.26, line: '#ff9e0a'},
] as const;

const clamp = (v: number) => Math.max(0.02, Math.min(0.98, v));
/** The next value: pulled back to the middle, and nudged. */
const drift = (v: number, {middle, sway}: {middle: number; sway: number}) => clamp(v + (middle - v) * 0.3 + (Math.random() - 0.5) * 2 * sway * 0.75);

/** The figure and the line under it for a card's newest value. */
function reading(name: string, v: number): [string, string] {
  switch (name) {
  case 'CPU':
    return [`${Math.round(v * 100)}%`, `8 cores · ${Math.round(48 + v * 30)} °C`];
  case 'Memory':
    return [`${Math.round(v * 100)}%`, `${(v * 15.5).toFixed(1)} of 15.5 GB`];
  case 'GPU':
    return [`${Math.round(v * 100)}%`, ''];
  default:
    return [`↓ ${(v * 6).toFixed(1)} MB/s`, `↑ ${Math.round(v * 420 + 40)} KB/s`];
  }
}

export function SystemPage() {
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const [lines, setLines] = useState(() => CARDS.map(card => {
    const values: number[] = [card.middle];
    while (values.length < POINTS)
      values.push(drift(values[values.length - 1], card));
    return values;
  }));
  useEffect(() => {
    const timer = setInterval(() => setLines(all => all.map((values, i) => [...values.slice(1), drift(values[POINTS - 1], CARDS[i])])), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <ul style={narrow ? {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, height: '100%'} : {display: 'flex', gap: 8, height: 144}} onClick={e => e.stopPropagation()}>
      {CARDS.map((card, i) => {
        const [value, detail] = reading(card.name, lines[i][POINTS - 1]);
        return (
          <li key={card.name} className="notchfolk-tile notchfolk-system-card" style={{'--line': card.line} as CSSProperties}>
            <span className="notchfolk-system-name">{card.name}</span>
            <span className="notchfolk-system-value tnum">{value}</span>
            <span className="notchfolk-system-detail tnum">{detail}</span>
            <Graph values={lines[i]} />
          </li>
        );
      })}
    </ul>
  );
}

function Graph({values}: {values: number[]}) {
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (POINTS - 1)) * 100).toFixed(2)} ${(97 - v * 94).toFixed(2)}`).join('');
  return (
    <svg className="notchfolk-system-graph" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      <path d={`${path}V98.5H0Z`} fill="currentColor" fillOpacity="0.16" />
      <path d={path} fill="none" stroke="currentColor" strokeOpacity="0.95" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
