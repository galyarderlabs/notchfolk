'use client';

import {AnimatePresence} from 'motion/react';
import * as m from 'motion/react-m';
import {useEffect, useRef, useState} from 'react';
import {USAGE} from '../data';
import {useNotchfolk, useNotchfolkApi} from '../store';
import {Icon, clock} from '../widgets';

const CRITICAL = 95;
/** How far a scroll goes before it moves to the next plan, and the rest that ends it (ms). */
const WHEEL_STEP = 60, WHEEL_GAP = 180;

const slide = {
  enter: (dir: number) => ({opacity: 0, y: dir * 24}),
  center: {opacity: 1, y: 0},
  exit: (dir: number) => ({opacity: 0, y: dir * -24}),
};

export function UsagePage() {
  const api = useNotchfolkApi();
  const index = useNotchfolk(s => s.usage);
  const [dir, setDir] = useState(1);
  const [stamp] = useState(() => clock(new Date(Date.now() - 60000)));
  const box = useRef<HTMLDivElement>(null);
  const plan = USAGE[index];
  const show = (next: number) => {
    setDir(Math.sign(next - index) || 1);
    api.getState().set({usage: next});
  };

  // A scroll moves one plan at a time; past the last one the page scrolls on.
  useEffect(() => {
    const el = box.current!;
    let sum = 0, last = 0, moved = false;
    const wheel = (e: WheelEvent) => {
      if (e.timeStamp - last > WHEEL_GAP)
        [sum, moved] = [0, false];
      last = e.timeStamp;
      const at = api.getState().usage, next = at + Math.sign(e.deltaY);
      if (!moved && (next < 0 || next >= USAGE.length))
        return;
      e.preventDefault();
      sum += e.deltaY;
      if (moved || Math.abs(sum) < WHEEL_STEP)
        return;
      moved = true;
      setDir(Math.sign(e.deltaY));
      api.getState().set({usage: next});
    };
    el.addEventListener('wheel', wheel, {passive: false});
    return () => el.removeEventListener('wheel', wheel);
  }, [api]);

  return (
    <div ref={box} style={{display: 'flex', height: '100%', minHeight: 144, alignItems: 'center'}} onClick={e => e.stopPropagation()}>
      <div style={{flex: 1, minWidth: 0, position: 'relative', height: '100%', overflow: 'hidden'}}>
        <AnimatePresence initial={false} custom={dir}>
          <m.div key={plan.name} custom={dir} variants={slide} initial="enter" animate="center" exit="exit" transition={{duration: 0.22, ease: [0.5, 1, 0.89, 1]}}
            style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', gap: 14}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 8, height: 18}}>
              <Icon name={plan.logo} size={18} />
              <span style={{fontSize: 15, fontWeight: 700, letterSpacing: -0.2}}>{plan.name}</span>
              <span className="notchfolk-usage-plan">{plan.plan}</span>
              <span className="notchfolk-dim" style={{flex: 1, textAlign: 'right', fontSize: 11}}>Updated {stamp}</span>
            </div>
            <ul style={{display: 'flex', flexDirection: 'column', gap: 11}}>
              {plan.limits.map(l => (
                <li key={l.name} style={{display: 'flex', flexDirection: 'column', gap: 5}}>
                  <span style={{display: 'flex', alignItems: 'center', gap: 10, lineHeight: '17px'}}>
                    <span style={{flex: 1, fontSize: 13, fontWeight: 600, color: 'rgba(255,255,255,.9)'}}>{l.name}</span>
                    <span className="notchfolk-dim" style={{fontSize: 11}}>{l.resets}</span>
                    <span className="tnum" style={{fontSize: 13, fontWeight: 700, minWidth: 40, textAlign: 'right', color: l.percent >= CRITICAL ? '#ff453a' : '#fff'}}>{l.percent}%</span>
                  </span>
                  <span className="notchfolk-usage-track" role="meter" aria-label={`${plan.name}, ${l.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={l.percent}>
                    <span className="notchfolk-usage-fill" style={{display: 'block', width: `${l.percent}%`, background: l.percent >= CRITICAL ? '#ff453a' : plan.fill}} />
                  </span>
                </li>
              ))}
            </ul>
          </m.div>
        </AnimatePresence>
      </div>
      <div role="group" aria-label="Plans" style={{display: 'flex', flexDirection: 'column', gap: 6, paddingLeft: 14}}>
        {USAGE.map((u, i) => (
          <button key={u.name} type="button" aria-label={u.name} title={u.name} aria-pressed={i === index} className={`notchfolk-usage-dot ${i === index ? 'on' : ''}`} onClick={() => show(i)} />
        ))}
      </div>
    </div>
  );
}
