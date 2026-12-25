'use client';

// Home (pages/home.js): a card for each page picked; a card opens its page.

import type {CSSProperties, ReactNode} from 'react';
import {MONTHS, Month} from '../Month';
import {AppTile} from '../AppTile';
import {TRACKS} from '../data';
import {timerShare, useNotchfolk, useNotchfolkApi, type Tab} from '../store';
import {Icon, Ring, fmt, useNow} from '../widgets';
import {Progress, Transport} from './Music';

/** The whole card opens its page; what is on it (buttons, the slider) acts by itself. */
function Card({page, name, className = '', style, children}: {page: Tab; name: string; className?: string; style?: CSSProperties; children: ReactNode}) {
  const api = useNotchfolkApi();
  return (
    <div className={`notchfolk-tile notchfolk-home-card ${className}`} style={style} onClick={() => api.getState().setTab(page)}>
      {children}
      <button type="button" className="notchfolk-home-open" aria-label={`Open ${name}`} onClick={e => { e.stopPropagation(); api.getState().setTab(page); }} />
    </div>
  );
}

function MusicCard() {
  const track = TRACKS[useNotchfolk(s => s.track)];
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const framed = useNotchfolk(s => s.framed);
  return (
    <Card page="music" name="Music" className="notchfolk-home-music" style={{backgroundImage: `linear-gradient(180deg, rgba(240,236,226,.25), rgba(240,236,226,0) 40%, rgba(52,46,36,.38)), url(${track.cover})`, backgroundPosition: 'center 30%'}}>
      {!narrow && !framed && <span aria-hidden style={{position: 'absolute', right: 20, top: 26, width: 48, height: 48, borderRadius: 24,
        background: 'repeating-radial-gradient(circle, #10151d 0 3px, #1d2735 3px 5px)', boxShadow: 'inset 0 0 0 2px rgba(255,255,255,.14), 0 4px 14px rgba(0,0,0,.35)'}}>
        <span style={{position: 'absolute', inset: 17, borderRadius: 7, background: '#2b6cb0'}} />
      </span>}
      <div style={{display: 'flex', alignItems: 'center', gap: 8, height: 28}}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={track.cover} width={28} height={28} alt="" style={{borderRadius: 7}} />
        <span style={{minWidth: 0, lineHeight: 1.2}}>
          <span className="notchfolk-ellipsis" style={{fontSize: 12.5, fontWeight: 700, letterSpacing: '.04em', textShadow: '0 1px 6px rgba(40,34,24,.55)'}}>{track.artist}</span>
          <span className="notchfolk-ellipsis" style={{fontSize: 11, lineHeight: 1.3, color: 'rgba(255,255,255,.92)', textShadow: '0 1px 6px rgba(40,34,24,.55)'}}>{track.album}</span>
        </span>
      </div>
      <span style={{flex: 1}} />
      <span className="notchfolk-ellipsis" style={{fontSize: narrow ? 15 : 16, fontWeight: 700, letterSpacing: -0.2, lineHeight: 1.2, textShadow: '0 1px 8px rgba(40,34,24,.5)'}}>{track.title}</span>
      <Progress top={2} />
      <span style={{flex: 1}} />
      <Transport gap={16} pad={4} />
    </Card>
  );
}

function TimerCard() {
  const framed = useNotchfolk(s => s.framed);
  const api = useNotchfolkApi();
  const t = useNotchfolk(s => s.timer);
  const control = (icon: string, label: string, act: () => void) => (
    <button type="button" className="notchfolk-home-control" onClick={e => { e.stopPropagation(); act(); }}>
      <span className="notchfolk-btn notchfolk-btn-round" style={{padding: 6}}><Icon name={icon} size={14} /></span>
      {label}
    </button>
  );
  return (
    <Card page="focus" name="Timer" style={{alignItems: 'center', justifyContent: 'center', gap: 8}}>
      <Ring size={framed ? 52 : 72} width={4} value={timerShare(t)} track={0.16} color="#30d158">
        <span className="tnum" style={{fontSize: 17, fontWeight: 600, letterSpacing: -0.2}}>{fmt(t.left)}</span>
      </Ring>
      <div style={{display: 'flex', gap: 20}}>
        {control(t.running ? 'notchfolk-pause-symbolic' : 'notchfolk-play-symbolic', t.running ? 'Pause' : t.started ? 'Resume' : 'Start', () => api.getState().startTimer())}
        {t.started && control('notchfolk-stop-symbolic', 'Stop', () => api.getState().resetTimer())}
      </div>
    </Card>
  );
}

/** A card's caption: its page's icon and name, dim, and how many wait there. */
function Caption({icon, name, children}: {icon: string; name: string; children: ReactNode}) {
  return (
    <div className="notchfolk-home-caption">
      <Icon name={icon} size={14} style={{opacity: 0.6}} />
      <span style={{flex: 1}}>{name}</span>
      {children}
    </div>
  );
}

/** A card with nothing to show. */
function Quiet({icon, children}: {icon: string; children: ReactNode}) {
  return (
    <div className="notchfolk-home-quiet">
      <Icon name={icon} size={20} style={{opacity: 0.6}} />
      {children}
    </div>
  );
}

function NotificationsCard() {
  const list = useNotchfolk(s => s.notifications);
  const unseen = useNotchfolk(s => s.unseen);
  return (
    <Card page="notifications" name="Notifications">
      <Caption icon="notchfolk-bell" name="Notifications">
        {unseen && list.length > 0 && <span className="notchfolk-home-news tnum">{list.length}</span>}
      </Caption>
      {list.length === 0 && <Quiet icon="notchfolk-bell">No notifications</Quiet>}
      {list.slice(0, 2).map(n => (
        <div key={n.id} className="notchfolk-home-row" style={{paddingBottom: 2}}>
          <AppTile app={n.app} />
          <span style={{flex: 1, minWidth: 0}}>
            <span className="notchfolk-ellipsis notchfolk-home-row-title">{n.title}</span>
            <span className="notchfolk-home-lines notchfolk-home-row-detail">{n.body}</span>
          </span>
        </div>
      ))}
    </Card>
  );
}

function VitalsCard() {
  const framed = useNotchfolk(s => s.framed);
  const row = (name: string, pct: number, color: string) => (
    <div style={{display: 'flex', flexDirection: 'column', gap: 5}}>
      <span style={{display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600}}>
        {name}<span className="tnum">{pct}%</span>
      </span>
      <span style={{height: 5, borderRadius: 3, background: 'rgba(255,255,255,.2)', overflow: 'hidden', display: 'block'}}>
        <span style={{display: 'block', height: '100%', width: `${pct}%`, background: color, borderRadius: 3}} />
      </span>
    </div>
  );
  return (
    <Card page="vitals" name="Vitals">
      <Caption icon="notchfolk-heartbeat" name="Vitals">
        <span className="tnum" style={{fontSize: 13, fontWeight: 600}}>52°C</span>
      </Caption>
      <div style={{display: 'flex', flexDirection: 'column', gap: framed ? 8 : 14, paddingTop: framed ? 2 : 8}}>
        {row('CPU', 7, '#ff9f0a')}
        {row('Memory', 39, '#30d158')}
      </div>
    </Card>
  );
}

function CalendarCard() {
  const framed = useNotchfolk(s => s.framed);
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const events = useNotchfolk(s => s.events);
  const today = new Date(useNow(60000));
  return (
    <Card page="calendar" name="Calendar" style={{padding: '10px 10px 7px'}}>
      <div className="notchfolk-home-month">
        <span className="notchfolk-home-month-title">
          <span style={{color: '#ff453a', fontWeight: 700}}>{MONTHS[today.getMonth()].toUpperCase()}</span>
          <span className="notchfolk-dim" style={{fontWeight: 600}}>{today.getFullYear()}</span>
        </span>
        <Month year={today.getFullYear()} month={today.getMonth()} today={today} events={events} rows={narrow ? 104 : framed ? 72 : 92} day={narrow ? 20 : framed ? 14 : 18} />
      </div>
    </Card>
  );
}

/** Two rows, as Notchfolk lays out more than three cards (homeRules.js); on a phone the month
 * takes its own full-width row under the others instead of being dropped. */
export function HomePage() {
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  return (
    <div className="notchfolk-home">
      <div><MusicCard /><NotificationsCard /></div>
      <div><TimerCard />{!narrow && <CalendarCard />}<VitalsCard /></div>
      {narrow && <div><CalendarCard /></div>}
    </div>
  );
}
