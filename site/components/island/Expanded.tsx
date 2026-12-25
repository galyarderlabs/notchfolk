'use client';

// The open island (expanded.js): tabs and the time along the top, the page below.

import {AnimatePresence} from 'motion/react';
import * as m from 'motion/react-m';
import type {ReactNode} from 'react';
import {timerShare, useNotchfolk, useNotchfolkApi, type Tab} from './store';
import {Icon, MusicBars, Ring, clock, useNow} from './widgets';
import {MusicPage} from './pages/Music';
import {CallPage} from './pages/Call';
import {HomePage} from './pages/Home';
import {TimerPage} from './pages/Timer';
import {RemindersPage} from './pages/Reminders';
import {ShelfPage} from './pages/Shelf';
import {CalendarPage} from './pages/Calendar';
import {NotificationsPage} from './pages/Notifications';
import {DevicesPage} from './pages/Devices';
import {UsagePage} from './pages/Usage';
import {SystemPage} from './pages/System';
import {AppsPage, CaloriesPage, CameraPage, PhonePage, PrayerPage, RouterPage, TerminalPage, VitalsPage, WaterPage, WeatherPage} from './pages/Life';

/** `fill`: the icon it wears while open. */
const TABS: {tab: Tab; icon: string; fill?: string; name: string}[] = [
  {tab: 'call', icon: 'notchfolk-phone-symbolic', name: 'Call'},
  {tab: 'home', icon: 'notchfolk-home', fill: 'notchfolk-home-fill', name: 'Home'},
  {tab: 'music', icon: 'notchfolk-music', fill: 'notchfolk-music-fill', name: 'Music'},
  {tab: 'notifications', icon: 'notchfolk-bell', fill: 'notchfolk-bell-fill', name: 'Notifications'},
  {tab: 'focus', icon: 'notchfolk-timer', fill: 'notchfolk-timer-fill', name: 'Timer'},
  {tab: 'reminders', icon: 'notchfolk-tasks', fill: 'notchfolk-tasks-fill', name: 'Reminders'},
  {tab: 'shelf', icon: 'notchfolk-shelf', fill: 'notchfolk-shelf-fill', name: 'Shelf'},
  {tab: 'terminal', icon: 'notchfolk-terminal', fill: 'notchfolk-terminal-fill', name: 'Terminal'},
  {tab: 'calendar', icon: 'notchfolk-calendar', fill: 'notchfolk-calendar-fill', name: 'Calendar'},
  {tab: 'calories', icon: 'notchfolk-flame', fill: 'notchfolk-flame-fill', name: 'Calories'},
  {tab: 'water', icon: 'notchfolk-water-tab', fill: 'notchfolk-water-tab-fill', name: 'Water'},
  {tab: 'prayer', icon: 'notchfolk-prayer', fill: 'notchfolk-prayer-fill', name: 'Prayer'},
  {tab: 'weather', icon: 'notchfolk-weather', fill: 'notchfolk-weather-fill', name: 'Weather'},
  {tab: 'usage', icon: 'notchfolk-gauge', fill: 'notchfolk-gauge-fill', name: 'Usage'},
  {tab: 'router', icon: 'notchfolk-router', fill: 'notchfolk-router-fill', name: 'Router'},
  {tab: 'apps', icon: 'notchfolk-apps', fill: 'notchfolk-apps-fill', name: 'Apps'},
  {tab: 'phone', icon: 'notchfolk-smartphone-symbolic', name: 'Phone'},
  {tab: 'devices', icon: 'notchfolk-devices', fill: 'notchfolk-devices-fill', name: 'Devices'},
  {tab: 'vitals', icon: 'notchfolk-heartbeat', fill: 'notchfolk-heartbeat-fill', name: 'Vitals'},
  {tab: 'camera', icon: 'notchfolk-camera', fill: 'notchfolk-camera-fill', name: 'Camera'},
  {tab: 'system', icon: 'notchfolk-laptop-symbolic', name: 'System'},
];
/** Left out on a narrow screen, where the rest fill the row. */
const WIDE_ONLY: Tab[] = ['terminal', 'calories', 'water', 'prayer', 'weather', 'router', 'apps', 'phone', 'devices', 'vitals', 'camera', 'system'];

const PAGES: Record<Tab, () => ReactNode> = {
  call: () => <CallPage />,
  home: () => <HomePage />,
  music: () => <MusicPage />,
  notifications: () => <NotificationsPage />,
  focus: () => <TimerPage />,
  reminders: () => <RemindersPage />,
  shelf: () => <ShelfPage />,
  calendar: () => <CalendarPage />,
  terminal: () => <TerminalPage />,
  calories: () => <CaloriesPage />,
  water: () => <WaterPage />,
  prayer: () => <PrayerPage />,
  weather: () => <WeatherPage />,
  devices: () => <DevicesPage />,
  usage: () => <UsagePage />,
  router: () => <RouterPage />,
  apps: () => <AppsPage />,
  phone: () => <PhonePage />,
  vitals: () => <VitalsPage />,
  camera: () => <CameraPage />,
  system: () => <SystemPage />,
};

/** A page's height where it is more than the usual: Home has two rows of cards, the others are lists. */
const HEIGHT: Partial<Record<Tab, number>> = {home: 302, devices: 182, notifications: 200};

const slide = {
  enter: (dir: number) => ({opacity: 0, x: dir * 48}),
  center: {opacity: 1, x: 0},
  exit: (dir: number) => ({opacity: 0, x: dir * -48}),
};

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function Expanded() {
  const api = useNotchfolkApi();
  const tab = useNotchfolk(s => s.tab);
  const dir = useNotchfolk(s => s.tabDir);
  const call = useNotchfolk(s => !!s.call);
  const playing = useNotchfolk(s => s.playing);
  const timer = useNotchfolk(s => s.timer);
  const unseen = useNotchfolk(s => s.unseen);
  const recording = useNotchfolk(s => s.recording);
  const told = useNotchfolk(s => s.clock);
  const narrow = useNotchfolk(s => s.narrow);
  const room = useNotchfolk(s => s.room);
  const now = useNow(1000);
  const date = new Date(now);
  const height = HEIGHT[tab] ?? 150;

  return (
    <div className={narrow ? 'notchfolk-narrow' : undefined} style={{width: narrow ? Math.min(480, room - 16) : 760, height: height + 52, display: 'flex', flexDirection: 'column'}}>
      <div className="notchfolk-header">
        <div className="notchfolk-tabs" role="tablist">
          {TABS.filter(t => (t.tab !== 'call' || call) && !(narrow && WIDE_ONLY.includes(t.tab) && t.tab !== tab)).map(t => {
            const on = t.tab === tab;
            return (
              <button key={t.tab} type="button" role="tab" aria-selected={on} aria-label={t.name}
                className={`notchfolk-tab ${on ? 'notchfolk-tab-on' : ''}`} onClick={e => { e.stopPropagation(); api.getState().setTab(t.tab); }}>
                <span>
                  <Icon name={on && t.fill ? t.fill : t.icon} size={15} style={{color: t.tab === 'call' ? '#30d158' : undefined}} />
                  </span>
                {t.tab === 'notifications' && unseen && <span className="notchfolk-tab-badge" />}
                <span className="notchfolk-tab-label" style={{maxWidth: on ? 120 : 0, opacity: on ? 1 : 0, marginLeft: on ? 6 : 0}}>{t.name}</span>
              </button>
            );
          })}
        </div>
        <div className="notchfolk-header-status">
          {recording && (
            <span className="notchfolk-recording-pill"><span className="notchfolk-rec-dot" style={{width: 8, height: 8}} />
              <span style={{fontSize: 12, fontWeight: 700, color: '#ff6961'}} className="tnum">{Math.floor((now - recording.startedAt) / 60000)}:{String(Math.floor((now - recording.startedAt) / 1000) % 60).padStart(2, '0')}</span>
            </span>
          )}
          <MusicBars playing={playing} height={14} />
          <button type="button" className="notchfolk-header-mic" aria-label="Ask the assistant" title="Ask (Super+I)"
            onClick={e => { e.stopPropagation(); api.getState().openVoice(); }}>
            <Icon name="notchfolk-sparkle-symbolic" size={15} />
          </button>
          <span className="notchfolk-header-clock">
            {timer.started && <Ring size={15} width={2.5} value={timerShare(timer)} color={timer.phase === 'break' ? '#30d158' : 'var(--timer)'} />}
            <span className="notchfolk-header-date">{DAYS[date.getDay()]} {date.getDate()} {MONTHS[date.getMonth()]}</span>
            <span className="tnum" style={{fontSize: 13, fontWeight: 600}}>{told ?? clock(date)}</span>
          </span>
          <span className="notchfolk-header-gear" aria-hidden><Icon name="notchfolk-settings" size={15} /></span>
        </div>
      </div>
      <div style={{position: 'relative', height, overflow: 'hidden'}}>
        <AnimatePresence initial={false} custom={dir}>
          <m.div key={tab} custom={dir} className="notchfolk-page" variants={slide}
            initial="enter" animate="center" exit="exit" transition={{duration: 0.26, ease: [0.33, 1, 0.68, 1]}}
            style={{position: 'absolute', inset: 0}}>
            {PAGES[tab]()}
          </m.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
