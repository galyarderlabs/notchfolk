'use client';

// Timer (pages/timer.js): the ring, the round it is in and its buttons; "More" has the lengths and what starts by itself.

import {useState} from 'react';
import {timerShare, useNotchfolk, useNotchfolkApi, type Timer} from '../store';
import {Icon, Ring, clock, fmt, useNow} from '../widgets';

type Length = {key: 'work' | 'brk' | 'long' | 'rounds'; label: string; min: number; max: number};
const LENGTHS: Length[] = [
  {key: 'work', label: 'Work', min: 1, max: 180}, {key: 'brk', label: 'Break', min: 1, max: 60},
  {key: 'long', label: 'Long break', min: 1, max: 120}, {key: 'rounds', label: 'Sessions', min: 1, max: 12},
];
const SWITCHES = [{key: 'autoBreaks', label: 'Auto-start breaks'}, {key: 'autoFocus', label: 'Auto-start focus'}] as const;
const PRESETS = [{work: 25, brk: 5}, {work: 50, brk: 10}, {work: 90, brk: 15}];

function note(t: Timer, now: number) {
  if (!t.started)
    return `${t.work} min focus · ${t.brk} min break`;
  const long = t.round >= t.rounds;
  const what = t.phase === 'focus' ? `${long ? t.long : t.brk} min break next` : long ? 'Long break' : 'Break';
  return `${what} · ${t.running ? `ends ${clock(new Date(now + t.left * 1000))}` : 'paused'}`;
}

export function TimerPage() {
  const [more, setMore] = useState(false);
  return more ? <More done={() => setMore(false)} /> : <Now more={() => setMore(true)} />;
}

function Now({more}: {more: () => void}) {
  const api = useNotchfolkApi();
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const t = useNotchfolk(s => s.timer);
  const now = useNow(1000);
  const onBreak = t.phase === 'break';
  const color = onBreak ? '#30d158' : '#fff';
  return (
    <div style={{display: 'flex', alignItems: 'center', height: narrow ? '100%' : 144, gap: narrow ? 16 : 0}}>
      <Ring size={narrow ? 92 : 104} width={5} value={timerShare(t)} color={color} track={0.14}>
        <span style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
          <span className="tnum" style={{fontSize: 24, fontWeight: 600, letterSpacing: -0.5, lineHeight: 1.2}}>{fmt(t.left)}</span>
          <span className="notchfolk-dim" style={{fontSize: 12, fontWeight: 500}}>{onBreak ? 'Break' : 'Focus'}</span>
        </span>
      </Ring>
      <div style={{flex: 1, minWidth: 0, paddingLeft: narrow ? 0 : 22}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
          <span className="notchfolk-track-title">Round {t.round} of {t.rounds}</span>
          <span aria-hidden style={{display: 'flex', gap: 5}}>
            {Array.from({length: t.rounds}, (_, i) => (
              <span key={i} className="notchfolk-round" style={i + 1 < t.round || (i + 1 === t.round && onBreak) ? {background: color}
                : i + 1 === t.round ? {background: 'none', boxShadow: `inset 0 0 0 2px ${color}`} : undefined} />
            ))}
          </span>
        </div>
        <div className="notchfolk-dim tnum" style={{fontSize: 12, padding: '2px 0 12px'}}>{note(t, now)}</div>
        <div className="notchfolk-timer-buttons">
          <button type="button" className="notchfolk-timer-button" disabled={!t.started} onClick={e => { e.stopPropagation(); api.getState().resetTimer(); }}>
            <Icon name="notchfolk-reset" size={13} /> Reset
          </button>
          <button type="button" className="notchfolk-timer-button go" style={{background: color, color: '#000'}}
            onClick={e => { e.stopPropagation(); api.getState().startTimer(); }}>
            <Icon name={t.running ? 'notchfolk-pause-symbolic' : 'notchfolk-play-symbolic'} size={13} /> {t.running ? 'Pause' : t.started ? 'Resume' : 'Start'}
          </button>
          <button type="button" className="notchfolk-timer-button" onClick={e => { e.stopPropagation(); more(); }}>More</button>
        </div>
      </div>
    </div>
  );
}

function More({done}: {done: () => void}) {
  const api = useNotchfolkApi();
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const t = useNotchfolk(s => s.timer);
  const set = (patch: Partial<Timer>) => {
    const next = {...t, ...patch};
    api.getState().set({timer: t.started ? {...next, round: Math.min(next.round, next.rounds)} : {...next, left: next.work * 60}});
  };
  const preset = PRESETS.findIndex(p => p.work === t.work && p.brk === t.brk);
  return (
    <div className="notchfolk-more" onClick={e => e.stopPropagation()}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        <button type="button" className="notchfolk-pill notchfolk-pill-small" onClick={done}>Back</button>
        <span className="notchfolk-heading">More</span>
        <button type="button" className="notchfolk-pill notchfolk-pill-small" onClick={done}>Done</button>
      </div>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6}}>
        {PRESETS.map((p, i) => (
          <button key={p.work} type="button" aria-pressed={i === preset} className={`notchfolk-pill tnum ${i === preset ? 'notchfolk-pill-white' : 'notchfolk-pill-small'}`}
            onClick={() => set(p)}>{p.work} / {p.brk}</button>
        ))}
        <span className={`notchfolk-pill ${preset < 0 ? 'notchfolk-pill-white' : 'notchfolk-pill-small'}`}>Custom</span>
      </div>
      <div style={{display: 'grid', gridTemplateColumns: narrow ? '1fr' : '1fr 1fr', gap: '4px 8px'}}>
        {LENGTHS.map(l => (
          <div key={l.key} className="notchfolk-stepper">
            <span className="notchfolk-dim" style={{flex: 1}}>{l.label}</span>
            <span className="tnum" style={{fontSize: 15, fontWeight: 600, paddingRight: 6}}>{t[l.key]}</span>
            <button type="button" aria-label={`Less: ${l.label}`} className="notchfolk-step-btn" disabled={t[l.key] <= l.min} onClick={() => set({[l.key]: t[l.key] - 1})}><Icon name="notchfolk-minus-symbolic" size={12} /></button>
            <button type="button" aria-label={`More: ${l.label}`} className="notchfolk-step-btn" disabled={t[l.key] >= l.max} onClick={() => set({[l.key]: t[l.key] + 1})}><Icon name="notchfolk-plus-symbolic" size={12} /></button>
          </div>
        ))}
        {SWITCHES.map(w => (
          <button key={w.key} type="button" role="switch" aria-checked={t[w.key]} className="notchfolk-stepper" onClick={() => set({[w.key]: !t[w.key]})}>
            <span className="notchfolk-dim" style={{flex: 1, textAlign: 'left'}}>{w.label}</span><span className="notchfolk-switch" />
          </button>
        ))}
      </div>
    </div>
  );
}
