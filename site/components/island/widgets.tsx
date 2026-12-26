'use client';

// Small pieces shared by the island's views, after gnome-extension/src/widgets.js.

import {useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode} from 'react';
import {asset} from '@/lib/asset';

/** `label`: what the icon stands for, when nothing beside it says so; without one it is decoration. */
export function Icon({name, size = 16, style, className, label}: {name: string; size?: number; style?: CSSProperties; className?: string; label?: string}) {
  if (name === 'notchfolk-claude' || name === 'notchfolk-openai' || name === 'notchfolk-agy' || name === 'notchfolk-mistral' || name === 'notchfolk-hermes')
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={asset(`/icons/${name}.${name === 'notchfolk-hermes' ? 'png' : 'svg'}`)} width={size} height={size} alt={label ?? ''} style={{display: 'block', objectFit: 'contain', ...style}} className={className} />;
  const url = `url(${asset(`/icons/${name}.svg`)})`;
  return (
    <span
      {...(label ? {role: 'img', 'aria-label': label} : {'aria-hidden': true})}
      className={className}
      style={{
        display: 'inline-block', flex: 'none', width: size, height: size, backgroundColor: 'currentColor',
        WebkitMaskImage: url, maskImage: url, WebkitMaskSize: 'contain', maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center', ...style,
      }}
    />
  );
}

const REST = [0.45, 1, 0.7, 0.35];

/** Four bars that dance while music plays and rest in a silhouette when it is paused. */
export function MusicBars({playing, height = 14, color = '#fff'}: {playing: boolean; height?: number; color?: string}) {
  const refs = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    refs.current.forEach((bar, i) => {
      if (!bar)
        return;
      if (!playing) {
        bar.style.transition = 'transform 200ms ease-out, opacity 200ms';
        bar.style.transform = `scaleY(${REST[i]})`;
        bar.style.opacity = String(110 / 255);
        return;
      }
      bar.style.opacity = '1';
      const step = () => {
        const ms = 180 + Math.random() * 220;
        bar.style.transition = `transform ${ms}ms cubic-bezier(0.37, 0, 0.63, 1)`;
        bar.style.transform = `scaleY(${0.25 + Math.random() * 0.75})`;
        timers[i] = setTimeout(step, ms);
      };
      step();
    });
    return () => timers.forEach(clearTimeout);
  }, [playing]);
  return (
    <span style={{display: 'inline-flex', gap: 2, height, alignItems: 'center', flex: 'none'}}>
      {REST.map((r, i) => (
        <span key={i} ref={el => { refs.current[i] = el; }}
          style={{width: 3, height, borderRadius: 2, background: color, transform: `scaleY(${r})`, display: 'block'}} />
      ))}
    </span>
  );
}

/** A progress ring that starts at 12 o'clock and runs clockwise with round caps. */
export function Ring({size, value, width = 3, color = '#fff', track = 0.18, children, sweep = false}: {
  size: number; value: number; width?: number; color?: string; track?: number; children?: ReactNode; sweep?: boolean;
}) {
  const [shown, setShown] = useState(sweep ? 0 : value);
  useEffect(() => {
    if (!sweep) {
      setShown(value);
      return;
    }
    const t = setTimeout(() => setShown(value), 350);
    return () => clearTimeout(t);
  }, [value, sweep]);
  const r = (size - width) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span style={{position: 'relative', width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none'}}>
      <svg width={size} height={size} style={{position: 'absolute', inset: 0, transform: 'rotate(-90deg)'}}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={width} strokeOpacity={track} style={{stroke: color}} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={width} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, shown)))}
          // Its round ends would still draw a dot at nothing.
          opacity={shown > 0 ? 1 : 0}
          style={{stroke: color, transition: sweep ? 'stroke-dashoffset 1000ms cubic-bezier(0.33, 1, 0.68, 1)' : 'stroke-dashoffset 300ms ease-out, stroke 200ms'}} />
      </svg>
      {children}
    </span>
  );
}

/** Notchfolk's slider: a 4 px track, a white fill and a knob that shows on hover. The arrow keys move it by a twentieth. */
export function Slider({value, onChange, label}: {value: number; onChange: (v: number) => void; label: string}) {
  const ref = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(false);
  const pick = (clientX: number) => {
    const box = ref.current!.getBoundingClientRect();
    onChange(Math.max(0, Math.min(1, (clientX - box.left) / box.width)));
  };
  const at = Math.round(value * 100);
  return (
    <div ref={ref} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={at}
      className={`notchfolk-slider ${drag ? 'drag' : ''}`}
      onClick={e => e.stopPropagation()}
      onKeyDown={e => {
        const by = {ArrowLeft: -0.05, ArrowRight: 0.05}[e.key];
        if (!by)
          return;
        e.preventDefault();
        onChange(Math.max(0, Math.min(1, value + by)));
      }}
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag(true);
        pick(e.clientX);
      }}
      onPointerMove={e => drag && pick(e.clientX)}
      onPointerUp={() => setDrag(false)}
      onPointerCancel={() => setDrag(false)}>
      <span className="notchfolk-slider-fill" style={{width: `${value * 100}%`}} />
      <span className="notchfolk-slider-knob" style={{left: `${value * 100}%`}} />
    </div>
  );
}

export const fmt = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const clock = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** The product's own mix: Indonesian day and month names inside English labels ("Rab 23 Des 08:48"). */
export const DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const dateID = (d: Date) => `${DAYS_ID[d.getDay()]} ${d.getDate()} ${MONTHS_ID[d.getMonth()]}`;

/** What the page is built with before it knows the time: the island's clock reads 9:41 until it loads. */
export const BUILD_TIME = new Date(2026, 9, 23, 9, 41, 0).getTime();

type Clock = {now: number; listeners: Set<() => void>; timer?: ReturnType<typeof setInterval>; subscribe: (l: () => void) => () => void; read: () => number};
const clocks = new Map<number, Clock>();

/** One shared ticker per interval; its subscribe and read stay the same across renders. */
function clockFor(ms: number): Clock {
  let c = clocks.get(ms);
  if (c)
    return c;
  const clock: Clock = {
    now: Date.now(),
    listeners: new Set(),
    read: () => clock.now,
    subscribe: listener => {
      clock.listeners.add(listener);
      if (!clock.timer) {
        const tick = () => {
          clock.now = Date.now();
          clock.listeners.forEach(l => l());
        };
        clock.timer = setInterval(tick, ms);
        // Right after hydration, not inside it: the real time replaces BUILD_TIME at once.
        setTimeout(tick, 0);
      }
      return () => {
        clock.listeners.delete(listener);
        if (!clock.listeners.size) {
          clearInterval(clock.timer);
          clock.timer = undefined;
        }
      };
    },
  };
  clocks.set(ms, clock);
  return clock;
}

const serverTime = () => BUILD_TIME;

/**
 * The time, re-read every `ms`, for clocks and progress. The static page and the first render in the
 * browser both use BUILD_TIME, so they agree; the real time follows straight after.
 */
export function useNow(ms = 1000) {
  const c = clockFor(ms);
  return useSyncExternalStore(c.subscribe, c.read, serverTime);
}

/** Round flat button, as `.notchfolk-button`. */
export function IconButton({icon, size = 16, onClick, label, pad = 6, round = false, style, active}: {
  icon: string; size?: number; onClick?: () => void; label: string; pad?: number; round?: boolean; style?: CSSProperties; active?: boolean;
}) {
  return (
    <button type="button" aria-label={label} title={label} onClick={e => { e.stopPropagation(); onClick?.(); }}
      className={`notchfolk-btn ${round ? 'notchfolk-btn-round' : ''} ${active ? 'notchfolk-btn-on' : ''}`} style={{padding: pad, ...style}}>
      <Icon name={icon} size={size} />
    </button>
  );
}
