'use client';

// Home (pages/home.js): a card for each page picked; a card opens its page.

import type {CSSProperties, ReactNode} from 'react';
import {MONTHS, Month} from '../Month';
import {AppTile} from '../AppTile';
import {TRACKS} from '../data';
import {timerShare, useNotchfolk, useNotchfolkApi, type Tab} from '../store';
import {useTicking} from '../useTicking';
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
  return (
    <Card page="music" name="Music" className="notchfolk-home-music" style={{backgroundImage: `linear-gradient(rgba(0,0,0,.2), rgba(0,0,0,.2)), url(${track.cover})`}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 8, height: 28}}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={track.cover} width={28} height={28} alt="" style={{borderRadius: 7}} />
        <span style={{minWidth: 0, lineHeight: 1.2}}>
          <span className="notchfolk-ellipsis" style={{fontSize: 12, fontWeight: 600}}>{track.artist}</span>
          <span className="notchfolk-ellipsis" style={{fontSize: 11, color: 'rgba(255,255,255,.86)'}}>{track.album}</span>
        </span>
      </div>
      <span style={{flex: 1}} />
      <span className="notchfolk-ellipsis" style={{fontSize: 16, fontWeight: 700, letterSpacing: -0.2}}>{track.title}</span>
      <Progress top={2} />
      <span style={{flex: 1}} />
      <Transport gap={16} pad={4} />
    </Card>
  );
}

function TimerCard() {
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
      <Ring size={70} width={4} value={timerShare(t)} track={0.14} color={t.phase === 'break' ? '#30d158' : 'var(--timer)'}>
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

function RemindersCard() {
  const reminders = useNotchfolk(s => s.reminders);
  const {tick} = useTicking();
  const open = reminders.filter(r => !r.done).length;
  // The card holds three, or two and how many more there are.
  const shown = reminders.slice(0, reminders.length > 3 ? 2 : 3);
  return (
    <Card page="reminders" name="Reminders">
      <Caption icon="notchfolk-tasks" name="Reminders">
        {open > 0 && <span className="notchfolk-reminders-title tnum" style={{fontSize: 12, fontWeight: 700}}>{open}</span>}
      </Caption>
      {shown.length === 0 && <Quiet icon="notchfolk-tasks">All done</Quiet>}
      {shown.map(r => (
        <div key={r.id} className="notchfolk-home-row" style={{paddingBottom: 6}}>
          <button type="button" role="checkbox" aria-checked={r.done} aria-label={r.text} className={`notchfolk-check ${r.done ? 'on' : ''}`} style={{marginTop: 1}}
            onClick={e => { e.stopPropagation(); tick(r.id, !r.done); }}>
            <span className="notchfolk-check-dot" />
          </button>
          <span className={`notchfolk-rem-text notchfolk-home-row-title notchfolk-home-lines ${r.done ? 'done' : ''}`}><span>{r.text}</span></span>
        </div>
      ))}
      {reminders.length > shown.length && <span className="notchfolk-home-row-detail">+{reminders.length - shown.length} more</span>}
    </Card>
  );
}

function CalendarCard() {
  const events = useNotchfolk(s => s.events);
  const today = new Date(useNow(60000));
  return (
    <Card page="calendar" name="Calendar" style={{padding: '10px 10px 7px'}}>
      <div className="notchfolk-home-month">
        <span className="notchfolk-home-month-title">
          <span style={{color: '#ff453a', fontWeight: 700}}>{MONTHS[today.getMonth()].toUpperCase()}</span>
          <span className="notchfolk-dim" style={{fontWeight: 600}}>{today.getFullYear()}</span>
        </span>
        <Month year={today.getFullYear()} month={today.getMonth()} today={today} events={events} rows={92} day={18} />
      </div>
    </Card>
  );
}

/** Two rows, as Notchfolk lays out more than three cards (homeRules.js); a narrow screen has no room for the month. */
export function HomePage() {
  const narrow = useNotchfolk(s => s.narrow);
  return (
    <div className="notchfolk-home">
      <div><MusicCard /><NotificationsCard /></div>
      <div><TimerCard /><RemindersCard />{!narrow && <CalendarCard />}</div>
    </div>
  );
}
