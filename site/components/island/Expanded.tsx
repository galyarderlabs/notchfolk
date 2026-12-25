'use client';

// The open island (expanded.js): tabs and the time along the top, the page below.

import {AnimatePresence} from 'motion/react';
import * as m from 'motion/react-m';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {timerShare, useNotchfolk, useNotchfolkApi, type Tab} from './store';
import {Icon, MusicBars, Ring, clock, dateID, useNow} from './widgets';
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

/** `fill`: the icon it wears while open. `core`: in the top bar always on desktop, in the product's
 * own order (home, music, bell, timer, reminders, shelf, calendar, water, prayer, weather, router,
 * apps, vitals, camera); the rest join the bar only while their page is open, as in the screenshots.
 * `essential`: the few that stay in the one-row header on a phone, where the full set would crowd;
 * everything else waits behind the more button and appears only when it is tapped. */
const TABS: {tab: Tab; icon: string; fill?: string; name: string; core?: boolean; essential?: boolean}[] = [
  {tab: 'call', icon: 'notchfolk-phone-symbolic', name: 'Call'},
  {tab: 'home', icon: 'notchfolk-home', fill: 'notchfolk-home-fill', name: 'Home', core: true, essential: true},
  {tab: 'music', icon: 'notchfolk-music', fill: 'notchfolk-music-fill', name: 'Music', core: true, essential: true},
  {tab: 'notifications', icon: 'notchfolk-bell', fill: 'notchfolk-bell-fill', name: 'Notifications', core: true, essential: true},
  {tab: 'focus', icon: 'notchfolk-timer', fill: 'notchfolk-timer-fill', name: 'Timer', core: true, essential: true},
  {tab: 'reminders', icon: 'notchfolk-tasks', fill: 'notchfolk-tasks-fill', name: 'Reminders', core: true},
  {tab: 'shelf', icon: 'notchfolk-shelf', fill: 'notchfolk-shelf-fill', name: 'Shelf', core: true},
  {tab: 'terminal', icon: 'notchfolk-terminal', fill: 'notchfolk-terminal-fill', name: 'Terminal'},
  {tab: 'calendar', icon: 'notchfolk-calendar', fill: 'notchfolk-calendar-fill', name: 'Calendar', core: true, essential: true},
  {tab: 'calories', icon: 'notchfolk-flame', fill: 'notchfolk-flame-fill', name: 'Calories'},
  {tab: 'water', icon: 'notchfolk-water-tab', fill: 'notchfolk-water-tab-fill', name: 'Water', core: true},
  {tab: 'prayer', icon: 'notchfolk-prayer', fill: 'notchfolk-prayer-fill', name: 'Prayer', core: true},
  {tab: 'weather', icon: 'notchfolk-weather', fill: 'notchfolk-weather-fill', name: 'Weather', core: true},
  {tab: 'router', icon: 'notchfolk-router', fill: 'notchfolk-router-fill', name: 'Router', core: true},
  {tab: 'apps', icon: 'notchfolk-apps', fill: 'notchfolk-apps-fill', name: 'Apps', core: true},
  {tab: 'usage', icon: 'notchfolk-gauge', fill: 'notchfolk-gauge-fill', name: 'Usage'},
  {tab: 'devices', icon: 'notchfolk-devices', fill: 'notchfolk-devices-fill', name: 'Devices'},
  {tab: 'phone', icon: 'notchfolk-smartphone-symbolic', name: 'Phone'},
  {tab: 'vitals', icon: 'notchfolk-heartbeat', fill: 'notchfolk-heartbeat-fill', name: 'Vitals', core: true},
  {tab: 'camera', icon: 'notchfolk-camera', fill: 'notchfolk-camera-fill', name: 'Camera', core: true},
  {tab: 'system', icon: 'notchfolk-laptop-symbolic', name: 'System'},
];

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
const HEIGHT: Partial<Record<Tab, number>> = {home: 318, weather: 320, router: 300, vitals: 344, terminal: 220,
  camera: 212, notifications: 194, devices: 186, reminders: 186, calendar: 206, shelf: 188, apps: 240, phone: 188,
  prayer: 186, usage: 216, focus: 188, water: 216, calories: 196, system: 216, music: 176, call: 196};
/** In the frame the island keeps the product's proportion of its screen (760 of 1160 on the
 *  desktop), so it opens centred with wallpaper showing either side and below, never wall to
 *  wall; its pages stand shorter to match, rows tightened in island.css. */
const HEIGHT_FRAMED: Partial<Record<Tab, number>> = {home: 256, weather: 296, router: 318, vitals: 308,
  water: 202, calendar: 196, music: 150, notifications: 168, devices: 162, reminders: 162,
  shelf: 164, apps: 224, phone: 180, prayer: 174, terminal: 190, camera: 180, call: 182,
  usage: 200, focus: 170, calories: 180, system: 196};
/** On a phone some pages stack, so they stand taller instead of squeezing. */
const HEIGHT_NARROW: Partial<Record<Tab, number>> = {home: 452, music: 264, notifications: 232, focus: 212,
  reminders: 304, shelf: 244, calendar: 384, water: 332, prayer: 312, weather: 336, router: 368, apps: 304,
  usage: 212, devices: 232, phone: 412, vitals: 428, camera: 244, system: 368, calories: 304, terminal: 234, call: 304};

const slide = {
  enter: (dir: number) => ({opacity: 0, x: dir * 48}),
  center: {opacity: 1, x: 0},
  exit: (dir: number) => ({opacity: 0, x: dir * -48}),
};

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
  const framed = useNotchfolk(s => s.framed);
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const room = useNotchfolk(s => s.room);
  const now = useNow(1000);
  const date = new Date(now);
  const height = (narrow && HEIGHT_NARROW[tab]) || (framed && (HEIGHT_FRAMED[tab] || 132)) || HEIGHT[tab] || 156;
  const tabsRef = useRef<HTMLDivElement>(null);
  // On a phone the header is one row again, as it started: clock, the essential icons with room
  // to breathe, status. The rest of the features are not shown at all until the more button is
  // tapped; desktop keeps the full core bar.
  const mobile = framed || narrow;
  const [moreOpen, setMoreOpen] = useState(false);
  const visibleTabs = TABS.filter(t => (t.tab !== 'call' || call) && (mobile ? t.essential || t.tab === 'call' : t.core || t.tab === tab));
  const restTabs = TABS.filter(t => (t.tab !== 'call' || call) && !t.essential);
  const inRest = restTabs.some(t => t.tab === tab);

  // A page opened from outside (a chip below the demo) replaces the panel, never stacks under it.
  useEffect(() => { setMoreOpen(false); }, [tab]);

  return (
    <div className={narrow ? 'notchfolk-narrow' : framed ? 'notchfolk-framed' : undefined} style={{width: narrow ? Math.min(480, room - 16) : framed ? room - 108 : 760, height: height + 46, display: 'flex', flexDirection: 'column'}}>
      <div className="notchfolk-header">
        <span className="notchfolk-header-clock">
          <Ring size={17} width={2.6} value={timer.started ? timerShare(timer) : 0.82}
            color={timer.started && timer.phase === 'break' ? '#30d158' : '#30d158'} track={0.22} />
          <span className="notchfolk-header-date">{dateID(date)}</span>
          <span className="tnum notchfolk-header-time">{told ?? clock(date)}</span>
        </span>
        <div ref={tabsRef} className="notchfolk-tabs" role="tablist">
          {visibleTabs.map(t => {
            const on = t.tab === tab && !moreOpen;
            return (
              <button key={t.tab} type="button" role="tab" aria-selected={on} aria-label={t.name} title={t.name}
                className={`notchfolk-tab ${on ? 'notchfolk-tab-on' : ''}`} onClick={e => { e.stopPropagation(); setMoreOpen(false); api.getState().setTab(t.tab); }}>
                <span>
                  <Icon name={on && t.fill ? t.fill : t.icon} size={16} style={{color: t.tab === 'call' ? '#30d158' : undefined}} />
                  </span>
                {t.tab === 'notifications' && unseen && <span className="notchfolk-tab-badge" />}
              </button>
            );
          })}
          {mobile && (
            <button type="button" aria-label="More features" aria-expanded={moreOpen} title="More features"
              className={`notchfolk-tab notchfolk-tab-more ${moreOpen || inRest ? 'notchfolk-tab-on' : ''}`}
              onClick={e => { e.stopPropagation(); setMoreOpen(o => !o); }}>
              <span className="notchfolk-more-dots" aria-hidden><i /><i /><i /></span>
            </button>
          )}
        </div>
        <div className="notchfolk-header-status">
          {recording && (
            <span className="notchfolk-recording-pill"><span className="notchfolk-rec-dot" style={{width: 8, height: 8}} />
              <span style={{fontSize: 12, fontWeight: 700, color: '#ff6961'}} className="tnum">{Math.floor((now - recording.startedAt) / 60000)}:{String(Math.floor((now - recording.startedAt) / 1000) % 60).padStart(2, '0')}</span>
            </span>
          )}
          <span aria-hidden className="notchfolk-privacy-dot" style={{background: '#ff9f0a'}} />
          <span className="notchfolk-header-bars"><MusicBars playing={playing} height={14} /></span>
          <button type="button" className="notchfolk-header-mic notchfolk-header-pin" aria-label="Pin the island open" title="Pin"
            onClick={e => { e.stopPropagation(); api.getState().set({locked: !api.getState().locked}); }}>
            <Icon name="notchfolk-pin" size={15} />
          </button>
          <button type="button" className="notchfolk-header-mic" aria-label="Ask the assistant" title="Ask (Super+I)"
            onClick={e => { e.stopPropagation(); api.getState().openVoice(); }}>
            <Icon name="notchfolk-sparkle-symbolic" size={15} />
          </button>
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
        {mobile && moreOpen && (
          <div className="notchfolk-more-panel" role="menu" aria-label="More features"
            onClick={e => e.stopPropagation()}>
            {restTabs.map(t => {
              const on = t.tab === tab;
              return (
                <button key={t.tab} type="button" role="menuitem" aria-label={t.name} title={t.name}
                  className={`notchfolk-more-item ${on ? 'notchfolk-more-item-on' : ''}`}
                  onClick={e => { e.stopPropagation(); setMoreOpen(false); api.getState().setTab(t.tab); }}>
                  <Icon name={on && t.fill ? t.fill : t.icon} size={18} style={{color: t.tab === 'call' ? '#30d158' : undefined}} />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
