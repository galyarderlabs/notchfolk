'use client';

// The open island (expanded.js): tabs and the time along the top, the page below.

import {AnimatePresence} from 'motion/react';
import * as m from 'motion/react-m';
import {useRef, type ReactNode} from 'react';
import {timerShare, useNotchfolk, useNotchfolkApi, type Tab} from './store';
import {Icon, MusicBars, Ring, clock, dateID, useNow} from './widgets';
import {BotCanvas} from './BotCanvas';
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
import {AppsPage, CaloriesPage, CameraPage, PhonePage, PrayerPage, RouterPage, TerminalPage, VitalsPage, WaterPage, WeatherPage} from './pages/Life';

/** `fill`: the icon it wears while open. `core`: in the top bar always on desktop, in the product's
 * own order (home, music, bell, timer, reminders, shelf, calendar, calories, water, prayer, weather, router,
 * apps, vitals, camera); the rest join the bar only while their page is open, as in the screenshots.
 * `essential`: the few that stay in the one-row header on a phone, where the full set would crowd.
 * The rest are not hidden inside the notch: their text buttons live below the demo (Controls.tsx),
 * so nothing is reachable only from inside the island on a phone. */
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
  {tab: 'calories', icon: 'notchfolk-flame', fill: 'notchfolk-flame-fill', name: 'Calories', core: true},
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
};

/** A page's height where it is more than the usual: Home has two rows of cards, the others are lists. */
const HEIGHT: Partial<Record<Tab, number>> = {home: 334, weather: 336, router: 316, vitals: 360, terminal: 236,
  camera: 228, notifications: 322, devices: 228, reminders: 218, calendar: 222, shelf: 204, apps: 256, phone: 220,
  prayer: 202, usage: 232, focus: 204, water: 232, calories: 212, music: 192, call: 212};
/** In the frame the island keeps the product's proportion of its screen (760 of 1160 on the
 *  desktop), so it opens centred with wallpaper showing either side and below, never wall to
 *  wall; its pages stand shorter to match, rows tightened in island.css. */
const HEIGHT_FRAMED: Partial<Record<Tab, number>> = {home: 272, weather: 278, router: 286, vitals: 324,
  water: 288, calendar: 212, music: 166, notifications: 320, devices: 212, reminders: 256,
  shelf: 180, apps: 240, phone: 248, prayer: 296, terminal: 206, camera: 196, call: 198,
  usage: 216, focus: 186, calories: 212};
/** On a phone some pages stack, so they stand taller instead of squeezing. */
const HEIGHT_NARROW: Partial<Record<Tab, number>> = {home: 452, music: 264, notifications: 232, focus: 212,
  reminders: 304, shelf: 244, calendar: 384, water: 332, prayer: 312, weather: 336, router: 368, apps: 304,
  usage: 212, devices: 232, phone: 412, vitals: 428, camera: 244, calories: 304, terminal: 234, call: 304};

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
  const bot = useNotchfolk(s => s.bot);
  const locked = useNotchfolk(s => s.locked);
  const framed = useNotchfolk(s => s.framed);
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const room = useNotchfolk(s => s.room);
  const now = useNow(1000);
  const date = new Date(now);
  const height = (narrow && HEIGHT_NARROW[tab]) || (framed && (HEIGHT_FRAMED[tab] || 132)) || HEIGHT[tab] || 156;
  const tabsRef = useRef<HTMLDivElement>(null);
  const swipe = useRef<{x: number; y: number; done: boolean} | null>(null);
  const wheelAt = useRef(0);
  // On a phone the header is one row again, as it started: clock, the essential icons with room
  // to breathe, status — and nothing else. Every other feature is a text button below the demo,
  // never a panel inside the notch; desktop keeps the full core bar.
  const mobile = framed || narrow;
  // The page that is open always shows its own tab in the notch, phone included:
  // Calories opened from its button below is in the header, not only in the button.
  const visibleTabs = TABS.filter(t => (t.tab !== 'call' || call) && (mobile ? t.essential || t.tab === tab : t.core || t.tab === tab));

  // Hover-drag or swipe sideways across the island to slide to the next feature, as in the
  // product: left for the next, right for the one before, through the tabs the header shows.
  const slideBy = (by: number) => {
    // Swiping walks the core pages in the product's order, Calories among them, even
    // where the phone's header only has room for the essentials plus the open page.
    const order = TABS.filter(t => (t.tab !== 'call' || call) && (t.core || t.tab === tab)).map(t => t.tab);
    if (!order.length)
      return;
    const at = order.indexOf(tab);
    const next = at < 0 ? (by > 0 ? order[0] : order[order.length - 1])
      : order[(at + by + order.length) % order.length];
    api.getState().setTab(next);
  };
  const swipeDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('input, [role="slider"]'))
      return;
    swipe.current = {x: e.clientX, y: e.clientY, done: false};
  };
  const swipeMove = (e: React.PointerEvent) => {
    const sw = swipe.current;
    if (!sw || sw.done)
      return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      sw.done = true;
      slideBy(dx < 0 ? 1 : -1);
    }
  };
  const swipeUp = () => {
    // A swipe is not a tap on the card under it: swallow the click that follows.
    if (swipe.current?.done) {
      const stop = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', stop, {capture: true, once: true});
      setTimeout(() => window.removeEventListener('click', stop, {capture: true}), 350);
    }
    swipe.current = null;
  };
  const swipeWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaX) < 42 || Math.abs(e.deltaX) < Math.abs(e.deltaY))
      return;
    const nowMs = performance.now();
    if (nowMs - wheelAt.current < 550)
      return;
    wheelAt.current = nowMs;
    slideBy(e.deltaX > 0 ? 1 : -1);
  };

  return (
    <div className={narrow ? 'notchfolk-narrow' : framed ? 'notchfolk-framed' : undefined} style={{width: narrow ? Math.min(400, room - 56) : framed ? room - 168 : 760, height: height + 46, display: 'flex', flexDirection: 'column'}}>
      <div className="notchfolk-header">
        {!mobile && (
          <span className="notchfolk-header-clock">
            <Ring size={17} width={2.6} value={timer.started ? timerShare(timer) : 0.82}
              color={timer.started && timer.phase === 'break' ? '#30d158' : '#30d158'} track={0.22} />
            <span className="notchfolk-header-date">{dateID(date)}</span>
            <span className="tnum notchfolk-header-time">{told ?? clock(date)}</span>
          </span>
        )}
        <div ref={tabsRef} className="notchfolk-tabs" role="tablist">
          {visibleTabs.map(t => {
            const on = t.tab === tab;
            return (
              <button key={t.tab} type="button" role="tab" aria-selected={on} aria-label={t.name} title={t.name}
                className={`notchfolk-tab ${on ? 'notchfolk-tab-on' : ''}`}
                onPointerEnter={e => { if (e.pointerType === 'mouse') api.getState().setTab(t.tab); }}
                onClick={e => { e.stopPropagation(); api.getState().setTab(t.tab); }}>
                <span>
                  <Icon name={on && t.fill ? t.fill : t.icon} size={16} style={{color: t.tab === 'call' ? '#30d158' : undefined}} />
                  </span>
                {t.tab === 'notifications' && unseen && <span className="notchfolk-tab-badge" />}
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
          <span aria-hidden className="notchfolk-privacy-dot" style={{background: '#ff9f0a'}} />
          <span className="notchfolk-header-bars"><MusicBars playing={playing} height={14} /></span>
          <button type="button" className="notchfolk-header-mic notchfolk-header-pin" aria-pressed={locked}
            aria-label={locked ? 'Unpin the island' : 'Pin the island open'} title={locked ? 'Unpin' : 'Pin'}
            style={locked ? {color: '#fff', background: 'var(--tab)'} : undefined}
            onClick={e => { e.stopPropagation(); api.getState().set({locked: !api.getState().locked}); }}>
            <Icon name={locked ? 'notchfolk-pin-fill' : 'notchfolk-pin'} size={15} />
          </button>
          <button type="button" className="notchfolk-header-mic" aria-label="Ask the assistant" title="Ask (Super+I)"
            onClick={e => { e.stopPropagation(); api.getState().openVoice(); }}>
            <BotCanvas size={30} shape={bot.shape} color={bot.color} form="listening" />
          </button>
          <span className="notchfolk-header-gear" aria-hidden><Icon name="notchfolk-settings" size={15} /></span>
        </div>
      </div>
      <div style={{position: 'relative', height, overflow: 'hidden', touchAction: 'pan-y', cursor: 'grab'}}
        onPointerDown={swipeDown} onPointerMove={swipeMove} onPointerUp={swipeUp} onPointerCancel={swipeUp}
        onWheel={swipeWheel}>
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
