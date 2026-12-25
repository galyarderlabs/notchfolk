'use client';

// Alerts (peek.js, alerts.js): a badge, a line or two, and what goes with it, in the island's place.

import {useEffect, useState, type CSSProperties, type ReactNode} from 'react';
import {useNotchfolk, useNotchfolkApi, type Alert} from './store';
import type {AppName} from './data';
import {AppTile} from './AppTile';
import {BotCanvas} from './BotCanvas';
import {Icon, Ring} from './widgets';

const TONES = {
  neutral: '#ffffff', good: '#30d158', bad: '#ff453a', warn: '#ff9f0a', calendar: '#0a84ff',
  claude: 'rgb(217,120,87)', codex: 'rgb(15,163,128)',
} as const;
type Tone = keyof typeof TONES;

const withAlpha = (color: string, a: number) => {
  if (color.startsWith('#')) {
    const n = parseInt(color.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  return color.replace('rgb(', 'rgba(').replace(')', `,${a})`);
};

function Badge({icon, tone = 'neutral', motion, size = 16}: {icon: ReactNode | string; tone?: Tone; motion?: string; size?: number}) {
  const color = TONES[tone];
  const bg = tone === 'neutral'
    ? 'linear-gradient(rgba(255,255,255,.16), rgba(255,255,255,.08))'
    : `linear-gradient(${withAlpha(color, 0.34)}, ${withAlpha(color, 0.16)})`;
  return (
    <span className="notchfolk-peek-icon" style={{background: bg, color}}>
      <span className={motion ? `m-${motion}` : undefined} style={{display: 'inline-flex'}}>
        {typeof icon === 'string' ? <Icon name={icon} size={size} /> : icon}
      </span>
    </span>
  );
}

function RingBadge({value, tone, icon, motion, iconSize = 12}: {value: number; tone: Tone; icon: ReactNode | string; motion?: string; iconSize?: number}) {
  const color = TONES[tone];
  return (
    <Ring size={32} value={value} width={3} color={color} sweep>
      <span className="notchfolk-peek-ring-badge m-pop" style={{background: `linear-gradient(${withAlpha(color, 0.34)}, ${withAlpha(color, 0.16)})`, color}}>
        <span className={motion ? `m-${motion}` : undefined} style={{display: 'inline-flex'}}>
          {typeof icon === 'string' ? <Icon name={icon} size={iconSize} /> : icon}
        </span>
      </span>
    </Ring>
  );
}

function useCountUp(target: number, delay = 350, ms = 1000) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let frame = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - start) / ms));
      setV(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1)
        frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, delay, ms]);
  return v;
}

function Value({percent}: {percent: number}) {
  const v = useCountUp(percent);
  return <span className="notchfolk-peek-value">{v}%</span>;
}

function Level({value, tone = 'neutral'}: {value: number; tone?: Tone}) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShown(value), 200);
    return () => clearTimeout(t);
  }, [value]);
  return (
    <span style={{display: 'inline-flex', alignItems: 'center', gap: 8}}>
      <span className="notchfolk-level" style={{width: 72, position: 'relative', overflow: 'hidden', display: 'block'}}>
        <span style={{position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3, background: TONES[tone], width: `${shown * 100}%`,
          transition: shown === value ? 'width 500ms cubic-bezier(0.33,1,0.68,1)' : 'width 160ms ease-out'}} />
      </span>
      <span className="notchfolk-peek-level-text">{Math.round(value * 100)}%</span>
    </span>
  );
}

function VolumeGlyph({level}: {level: number}) {
  const waves = level <= 0 ? 0 : Math.ceil(level * 3);
  return (
    <span style={{position: 'relative', width: 16, height: 16, display: 'inline-block'}}>
      <Icon name={level <= 0 ? 'notchfolk-speaker-off-symbolic' : 'notchfolk-speaker-0-symbolic'} size={16} style={{position: 'absolute', inset: 0}} />
      {level > 0 && [1, 2, 3].map(i => (
        <Icon key={i} name={`notchfolk-speaker-wave-${i}-symbolic`} size={16}
          style={{position: 'absolute', inset: 0, transformOrigin: '45% 50%', transition: `transform 180ms cubic-bezier(0.33,1,0.68,1) ${i * 70}ms, opacity 180ms ${i * 70}ms`,
            opacity: i <= waves ? 1 : 0, transform: i <= waves ? 'scale(1)' : 'scale(.6)'}} />
      ))}
    </span>
  );
}

function Pill({children, kind = 'grey', onClick, style}: {children: ReactNode; kind?: 'grey' | 'accent' | 'white'; onClick?: () => void; style?: CSSProperties}) {
  return (
    <button type="button" onClick={e => { e.stopPropagation(); onClick?.(); }}
      className={`notchfolk-pill notchfolk-pill-small ${kind === 'accent' ? 'notchfolk-pill-accent' : kind === 'white' ? 'notchfolk-pill-white' : ''}`} style={style}>
      {children}
    </button>
  );
}

function Row({badge, title, subtitle, accessory}: {badge: ReactNode; title: ReactNode; subtitle?: ReactNode; accessory?: ReactNode}) {
  return (
    <div className="notchfolk-peek-row" style={{minHeight: subtitle ? 52 : 44}}>
      {badge}
      <div style={{display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1}}>
        <span className="notchfolk-peek-title">{title}</span>
        {subtitle && <span className="notchfolk-peek-subtitle notchfolk-ellipsis">{subtitle}</span>}
      </div>
      {accessory && <span style={{flex: 'none', display: 'inline-flex', alignItems: 'center'}}>{accessory}</span>}
    </div>
  );
}

/** The bot with a small badge on its corner: "!" while it asks, a tick or a cross once answered. */
function BotBadge({mark, shape, color}: {mark: '!' | 'check' | 'cross'; shape: import('@/lib/bot').ShapeName; color: import('@/lib/bot').ColorName}) {
  const bg = mark === '!' ? '#ff9f0a' : mark === 'check' ? '#30d158' : '#ff453a';
  return (
    <span className={mark === 'check' ? 'm-hop' : mark === 'cross' ? 'm-shake' : undefined} style={{position: 'relative', width: 46, height: 46, flex: 'none', display: 'block'}}>
      <BotCanvas size={46} shape={shape} color={color} form={mark === '!' ? 'asking' : mark === 'check' ? 'success' : 'error'} follow={false} />
      <span style={{position: 'absolute', left: 1, top: 1, width: 16, height: 16, borderRadius: 8, background: bg, border: '1.5px solid var(--badge-line)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'}}>
        {mark === '!' ? <svg width="8" height="10" viewBox="0 0 8 10"><path d="M4 1.5v4.2" stroke="#fff" strokeWidth="2" strokeLinecap="round" /><circle cx="4" cy="8.4" r="1.1" fill="#fff" /></svg>
          : mark === 'check' ? <svg width="9" height="9" viewBox="0 0 9 9"><path d="M1.6 4.8l2 2 3.8-4.4" stroke="#fff" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            : <svg width="8" height="8" viewBox="0 0 8 8"><path d="M2 2l4 4M6 2L2 6" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" /></svg>}
      </span>
    </span>
  );
}

function Decision({alert}: {alert: Alert}) {
  const api = useNotchfolkApi();
  const bot = useNotchfolk(s => s.bot);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 500);
    return () => clearTimeout(t);
  }, []);
  const answer = (choice: 'allow' | 'always' | 'deny') => ready && api.getState().answer(choice);
  const d = alert.data as {project?: string; agent?: string; command?: string; text?: string};
  if (alert.kind === 'approval') {
    const answered = alert.answered;
    return (
      <div className="notchfolk-peek-row-asks" style={{width: 'min(440px, calc(100vw - 56px))'}}>
        <BotBadge mark={!answered ? '!' : answered === 'deny' ? 'cross' : 'check'} shape={bot.shape} color={bot.color} />
        <div className={answered === 'deny' ? 'm-shake' : undefined} style={{display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1}}>
          <span className="notchfolk-peek-title">{d.project ?? 'shop'} needs permission</span>
          <span className="notchfolk-peek-subtitle">{d.agent ?? 'Claude Code'}</span>
          <code className="notchfolk-peek-code">{d.command ?? 'git push origin main'}</code>
          {!answered ? (
            <div className="notchfolk-peek-actions">
              <Pill onClick={() => answer('deny')}>Deny</Pill>
              <Pill onClick={() => answer('allow')}>Allow</Pill>
              <Pill kind="white" onClick={() => answer('always')}>Always</Pill>
            </div>
          ) : (
            <div className="notchfolk-peek-answered" style={{color: answered === 'deny' ? '#ff453a' : '#30d158'}}>
              <Icon name={answered === 'deny' ? 'notchfolk-close-symbolic' : 'notchfolk-check-symbolic'} size={12} />
              <span className="notchfolk-peek-answered-text">{answered === 'deny' ? 'Denied' : answered === 'always' ? 'Always allowed here' : 'Allowed'}</span>
            </div>
          )}
        </div>
      </div>
    );
  }
  // Done: what it did, and a way back to it.
  const text = alert.kind === 'voice-done' ? d.text : 'Pushed main to origin. The 3 new commits are on GitHub now.';
  return (
    <div className="notchfolk-peek-row-asks" style={{width: 'min(440px, calc(100vw - 56px))'}}>
      <BotBadge mark="check" shape={bot.shape} color={bot.color} />
      <div style={{display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1}}>
        <span className="notchfolk-peek-title notchfolk-clamp-2">{text}</span>
        <span className="notchfolk-peek-subtitle">{alert.kind === 'voice-done' ? 'Assistant' : 'shop · Claude Code finished'}</span>
        <div className="notchfolk-peek-actions">
          {alert.kind === 'agent-done' && <Pill onClick={() => api.getState().dismissAlert()}>Open terminal</Pill>}
          <Pill kind="white" onClick={() => api.getState().dismissAlert()}>OK</Pill>
        </div>
      </div>
    </div>
  );
}

export function Peek() {
  const alert = useNotchfolk(s => s.alert);
  const volume = useNotchfolk(s => s.volume);
  const api = useNotchfolkApi();
  if (!alert)
    return <div style={{width: 220, height: 50}} />;
  const d = alert.data as Record<string, string | number | undefined>;
  let body: ReactNode;
  switch (alert.kind) {
  case 'approval':
  case 'agent-done':
  case 'voice-done':
    return <div style={{paddingTop: 6}}><Decision alert={alert} /></div>;
  case 'volume':
    body = <Row badge={<Badge icon={<VolumeGlyph level={volume} />} />} title="Volume" subtitle="Speakers" accessory={<Level value={volume} />} />;
    break;
  case 'brightness':
    body = <Row badge={<Badge icon="notchfolk-sun-symbolic" />} title="Brightness" subtitle="Built-in Display" accessory={<Level value={(d.level as number) ?? 0.7} />} />;
    break;
  case 'caps':
    body = <Row badge={<Badge icon="notchfolk-capslock-symbolic" motion="rise" />} title="Caps Lock"
      accessory={<span className="notchfolk-peek-status" style={{color: '#fff', background: 'rgba(255,255,255,.14)'}}>On</span>} />;
    break;
  case 'charging':
    body = <Row badge={<RingBadge value={0.76} tone="good" icon="notchfolk-bolt" motion="pulse" />} title="Charging" subtitle="Charger connected" accessory={<Value percent={76} />} />;
    break;
  case 'unplugged':
    body = <Row badge={<RingBadge value={0.76} tone="neutral" icon="notchfolk-battery-symbolic" iconSize={14} />} title="On battery" subtitle="Charger disconnected" accessory={<Value percent={76} />} />;
    break;
  case 'battery-low':
    body = <Row badge={<RingBadge value={0.12} tone="bad" icon="notchfolk-battery-low-symbolic" iconSize={14} motion="pulse" />} title="Low battery" subtitle="Plug in your charger soon" accessory={<Value percent={12} />} />;
    break;
  case 'full':
    body = <Row badge={<RingBadge value={1} tone="good" icon="notchfolk-bolt" motion="pulse" />} title="Fully charged" subtitle="You can unplug your charger" accessory={<Value percent={100} />} />;
    break;
  case 'bluetooth':
    body = <Row badge={<RingBadge value={0.85} tone="neutral" icon="notchfolk-headphones-symbolic" motion="bounce" />} title="Earbuds" subtitle="Connected" accessory={<Value percent={85} />} />;
    break;
  case 'offline':
    body = <Row badge={<Badge icon="notchfolk-wifi-off-symbolic" tone="bad" motion="shake" />} title="Offline" subtitle="The network connection was lost" />;
    break;
  case 'reminder':
    body = <Row badge={<Badge icon="notchfolk-bell" tone="warn" motion="ring" />} title={<span className="notchfolk-clamp-2">{d.text ?? 'Send the launch notes to Ana'}</span>} subtitle="Reminder" />;
    break;
  case 'meeting':
    body = <Row badge={<Badge icon="notchfolk-video-symbolic" tone="calendar" motion="bounce" />} title="Weekly sync in 5 min" subtitle={'09:30 – 10:00 · Google Meet'}
      accessory={<Pill kind="accent" onClick={() => {
        api.getState().dismissAlert();
        api.getState().startCall();
        api.getState().open('call');
      }}>Join</Pill>} />;
    break;
  case 'notification':
    body = <Row badge={<span className="m-ring" style={{display: 'flex', padding: 2}}><AppTile app={(d.badge as AppName) ?? 'mail'} size={28} /></span>} title={d.title ?? 'Ana'}
      subtitle={d.body ?? 'Lunch at 12? I booked the place by the park.'}
      accessory={<Pill onClick={() => api.getState().dismissAlert()}>{d.action ?? 'Reply'}</Pill>} />;
    break;
  case 'pomodoro':
    body = <Row badge={<Badge icon="notchfolk-timer-symbolic" tone="good" motion="bounce" />} title="Focus session done" subtitle="Time for a 5 min break"
      accessory={<Pill onClick={() => api.getState().dismissAlert()}>Start break</Pill>} />;
    break;
  case 'usage':
    body = <Row badge={<RingBadge value={0.86} tone="claude" icon={<Icon name="notchfolk-claude" size={12} />} />} title="Claude" subtitle={'Weekly limit · resets Sat 09:30'} accessory={<Value percent={86} />} />;
    break;
  case 'recording':
    body = <Row badge={<Badge icon="notchfolk-record-symbolic" tone="bad" motion="pulse" />} title="Recording screen"
      accessory={<Pill onClick={() => { api.getState().toggleRecording(); api.getState().dismissAlert(); }}>Stop</Pill>} />;
    break;
  default:
    body = null;
  }
  return <div style={{paddingTop: 6, minWidth: 220, maxWidth: 380}}>{body}</div>;
}
