'use client';

// The closed island (compact.js): the time in the middle, a sign either side for what is going on.

import {useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {TRACKS} from './data';
import {timerShare, useNotchfolk} from './store';
import {BotCanvas} from './BotCanvas';
import {Icon, MusicBars, Ring, clock, fmt, useNow} from './widgets';

const SLOT = 22;

export function Compact() {
  const now = useNow(1000);
  const s = useNotchfolk(st => st);
  const rightRef = useRef<HTMLSpanElement>(null);
  const leftRef = useRef<HTMLSpanElement>(null);
  const [slot, setSlot] = useState(SLOT);
  useLayoutEffect(() => {
    const w = Math.max(SLOT, rightRef.current?.offsetWidth ?? 0, leftRef.current?.offsetWidth ?? 0);
    if (w !== slot)
      setSlot(w);
  });
  // On a phone the closed notch is compact only: the assistant alone in the middle — no timer
  // on the right, no clock and date in the centre. Hovering or tapping it opens the assistant
  // (Island.tsx), as in the product; the features live on the text buttons below the demo.
  if (s.framed || s.narrow)
    return (
      <div className="notchfolk-compact-row" style={{width: 92, height: 34, justifyContent: 'center', padding: 0}} aria-label="Assistant">
        <BotCanvas size={22} shape={s.bot.shape} color={s.bot.color} form="listening" follow={false} />
      </div>
    );
  const timerOn = s.timer.started;
  const activities = [s.recording && 'recording', s.call && 'call', !s.quiet && 'music', timerOn && 'timer'].filter(Boolean) as string[];
  const primary = activities[0];
  const second = activities[1];
  const busy = s.voice.phase === 'thinking' || s.voice.cardState === 'running';
  const timerColor = s.timer.phase === 'break' ? '#30d158' : 'var(--timer)';
  const timerTime = <span className="notchfolk-compact-time" style={{color: timerColor, opacity: s.timer.running ? 1 : 110 / 255}}>{fmt(s.timer.left)}</span>;
  const timerValue = timerShare(s.timer);

  let left: ReactNode = null;
  if (primary === 'recording')
    left = <span className="notchfolk-rec-dot" />;
  else if (primary === 'call')
    left = <Icon name="notchfolk-phone-symbolic" size={14} style={{color: '#30d158'}} />;
  else if (primary === 'music')
    // eslint-disable-next-line @next/next/no-img-element
    left = <img src={TRACKS[s.track].cover} width={21} height={21} alt="Album cover" style={{borderRadius: 6, opacity: s.playing ? 1 : 110 / 255, display: 'block'}} />;
  else if (s.unseen && !s.dnd)
    left = <span style={{width: 6, height: 6, borderRadius: 3, background: '#fff', display: 'block'}} />;
  else if (s.dnd)
    left = <Icon name="notchfolk-moon" size={12} style={{color: 'rgba(255,255,255,.85)'}} />;

  let right: ReactNode = null;
  if (primary === 'music')
    right = <MusicBars playing={s.playing} height={14} />;
  if (second === 'music')
    right = <MusicBars playing={s.playing} height={14} />;
  else if (second === 'timer' || (primary === 'timer' && !second))
    right = <span style={{display: 'inline-flex', alignItems: 'center', gap: 8}}>
      {primary === 'music' && <MusicBars playing={s.playing} height={14} />}
      {timerTime}
    </span>;
  else if (second === 'call')
    right = <span style={{display: 'inline-flex', alignItems: 'center', gap: 8, color: '#30d158'}}>
      <Icon name="notchfolk-phone-symbolic" size={14} />
      <span className="notchfolk-compact-time" style={{color: '#30d158'}}>{fmt((now - s.call!.startedAt) / 1000)}</span>
    </span>;
  if (timerOn && primary !== 'timer' && second !== 'timer' && activities.includes('timer'))
    right = <span style={{display: 'inline-flex', alignItems: 'center', gap: 8}}>{right}<Ring size={18} value={timerValue} color={timerColor} /></span>;
  if (s.call?.muted)
    right = <Icon name="notchfolk-mic-off-symbolic" size={14} style={{color: '#ff453a'}} />;
  if (busy)
    right = <BotCanvas size={18} shape={s.bot.shape} color={s.bot.color} form="thinking" follow={false} />;
  if (primary === 'timer')
    left = <Ring size={18} value={timerValue} color={timerColor} />;

  const dots = [s.privacy.camera && 'camera', s.privacy.mic && 'microphone', s.privacy.screen && 'screen'].filter(Boolean) as string[];
  const dotsInSlot = !right && dots.length <= 2;
  const dotNodes = dots.map(d => (
    <span key={d} className="notchfolk-privacy-dot" style={{background: d === 'camera' ? '#34c759' : d === 'microphone' ? '#ff9f0a' : '#0a84ff'}} />
  ));
  if (dotsInSlot && dots.length)
    right = <span style={{display: 'inline-flex', gap: 4}}>{dotNodes}</span>;
  const dotsOutside = !dotsInSlot && dots.length > 0;

  // Closed, as in the screenshots: cover, the time, the bunny, the date, the bars — a black pill.
  const today = new Date(now);
  let centre: ReactNode = (
    <span style={{display: 'inline-flex', alignItems: 'center', gap: 12}}>
      <span className="tnum">{s.clock ?? clock(today)}</span>
      <BotCanvas size={21} shape={s.bot.shape} color={s.bot.color} form="listening" follow={false} />
      <span className="tnum" style={{color: 'rgba(255,255,255,.92)'}}>{String(today.getDate()).padStart(2, '0')}/{String(today.getMonth() + 1).padStart(2, '0')}</span>
    </span>
  );
  if (primary === 'recording')
    centre = fmt((now - s.recording!.startedAt) / 1000);
  else if (primary === 'call')
    centre = <span style={{color: '#30d158'}}>{fmt((now - s.call!.startedAt) / 1000)}</span>;

  const outsideW = dotsOutside ? dots.length * 7 + (dots.length - 1) * 4 + 4 : 0;
  const width = (activities.length ? 276 : 216) + 2 * (slot - SLOT) + (dotsOutside ? 2 * (outsideW + 10) : 0);

  return (
    <div className="notchfolk-compact-row" style={{width, height: 34}}>
      {dotsOutside && <span style={{width: outsideW, flex: 'none'}} />}
      <span className="notchfolk-compact-slot" style={{width: slot, justifyContent: 'flex-start'}}>
        <span ref={leftRef} style={{display: 'inline-flex', alignItems: 'center'}}>{left}</span>
      </span>
      <span className="notchfolk-compact-clock">{centre}</span>
      <span className="notchfolk-compact-slot" style={{width: slot, justifyContent: 'flex-end'}}>
        <span ref={rightRef} style={{display: 'inline-flex', alignItems: 'center'}}>{right}</span>
      </span>
      {dotsOutside && <span style={{display: 'inline-flex', gap: 4, paddingLeft: 4, flex: 'none'}}>{dotNodes}</span>}
    </div>
  );
}
