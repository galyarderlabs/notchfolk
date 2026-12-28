'use client';

import type {ARTS} from '@/lib/ascii';
import {COLORS, SHAPES, type ColorName, type ShapeName} from '@/lib/bot';
import {Ascii} from '../Ascii';
import {Reveal} from '../Reveal';
import {Opening} from '../Type';
import {showOnDemo} from '../demo';
import {BotCanvas} from '../island/BotCanvas';
import {useNotchfolkApi, type NotchfolkStore} from '../island/store';

/** `open`: how to show it on the demo above; the demo has no page for the others. `wide`: takes two places. */
type Page = {art: keyof typeof ARTS; title: string; body: string; wide?: string; open?: (s: NotchfolkStore) => void};

const PAGES: Page[] = [
  {art: 'house', title: 'Home', body: 'The morning glance: music, messages, timer, calendar and vitals, gathered before the first window opens.', wide: 'md:col-span-2', open: s => s.open('home')},
  {art: 'record', title: 'Music', body: 'Cover, controls and output for any player — pause from the bar, never from a buried window.', open: s => { s.set({musicMode: 'player'}); s.open('music'); }},
  {art: 'microphone', title: 'Synced lyrics', body: 'Karaoke in the closed pill, the sung line lit in the cover’s colour.', open: s => { s.set({musicMode: 'lyrics', playing: true}); s.open('music'); }},
  {art: 'sparkle', title: 'Assistant', body: 'English or Indonesian, typed or spoken. Commands wait for Run; answers stream in.', open: s => s.openVoice()},
  {art: 'bell', title: 'Notifications', body: 'Reply, fold or clear without opening the app. Do Not Disturb when the day is yours.', open: s => s.open('notifications')},
  {art: 'timer', title: 'Timer', body: '25/5, 50/10 or 90/15 focus rounds, counting down where your eyes already are.', open: s => s.open('focus')},
  {art: 'ticks', title: 'Reminders', body: 'Written in plain words, ticked off in one hover. Gone means gone.', open: s => s.open('reminders')},
  {art: 'clipboard', title: 'Shelf · clipboard', body: 'Everything you copied, searchable and pinned — hidden while you share your screen, unless you say otherwise.', open: s => { s.set({shelf: 'clipboard'}); s.open('shelf'); }},
  {art: 'tray', title: 'Shelf · files tray', body: 'Park a file on the island, drag it into any app when you are ready.', open: s => { s.set({shelf: 'files'}); s.open('shelf'); }},
  {art: 'terminal', title: 'Terminal', body: 'A shell for the quick command, one click from your real terminal for the long one.', open: s => s.open('terminal')},
  {art: 'calendar', title: 'Calendar', body: 'Month, world clocks and plain-word events. Join sits beside the meeting, not in a tab.', open: s => s.open('calendar')},
  {art: 'bowl', title: 'Calories', body: '“Nasi goreng, 600” by voice or tap, against the goal you set. Notchfolk keeps the count; you keep eating.', open: s => s.open('calories')},
  {art: 'droplet', title: 'Water', body: 'Glasses logged in a tap, a nudge when you fall behind. Your target, your pace.', open: s => s.open('water')},
  {art: 'prayer', title: 'Prayer', body: 'The next prayer on a sun arc, with the whole day’s times for your city.', open: s => s.open('prayer')},
  {art: 'weather', title: 'Weather', body: 'Hourly chart, five-day outlook and the latest earthquake, for the place you actually live.', open: s => s.open('weather')},
  {art: 'gauge', title: 'AI usage', body: 'How much of each plan is left — Claude, Codex, Grok, opencode and more — before an agent stops mid-task.', open: s => s.open('usage')},
  {art: 'router', title: 'Router', body: 'What your agents cost today, per model and per provider, before the bill surprises you.', open: s => s.open('router')},
  {art: 'code', title: 'MCP', body: '58 tools in all — 57 island tools plus one Forge bridge — behind scoped keys, so outside agents read or write only what you allow.', open: s => s.open('router')},
  {art: 'apps', title: 'App usage', body: 'Where the hours went, app by app. Counted on your computer, shown to nobody else.', open: s => s.open('apps')},
  {art: 'phone', title: 'Shelf on your phone', body: 'Scan the QR, carry the shelf on your own Wi-Fi. No cloud in between.', open: s => s.open('phone')},
  {art: 'headphones', title: 'Devices', body: 'Earbuds, phone battery, ring-my-phone and clipboard hand-off, without a settings hunt.', open: s => s.open('devices')},
  {art: 'pulse', title: 'Vitals', body: 'CPU, memory, GPU, network, disk, swap, load, uptime — and per-fan RPM since 1.10. Only the metrics you pick get sampled.', wide: 'lg:col-span-2', open: s => s.open('vitals')},
  {art: 'widgets', title: 'Desktop widgets', body: 'Calendar, weather, analog clock and battery on the desktop itself, in their own card styles.'},
  {art: 'menubar', title: 'Menu bar', body: 'Logo menu, the focused app’s global menus — File, Edit, Go, Window, System — its tray icon, and the assistant sparkle. Nothing else.'},
  {art: 'controlcenter', title: 'Control Center', body: 'Mac-style glass bubbles: battery, Bluetooth, Wi-Fi, Spotlight, Now Playing, Focus, sliders — each its own pill.'},
  {art: 'dock', title: 'Dock', body: 'Glass, magnifying under your pointer, hiding when a window needs the space.'},
  {art: 'appearance', title: 'Appearance', body: 'GNOME styled like a Mac, MacTahoe theme, icons and cursor bundled — applied once, restorable in Settings.'},
  {art: 'camera', title: 'Camera', body: 'Check the frame before the call: live preview, photo, record, last shot kept.', open: s => s.open('camera')},
];

function Card({page}: {page: Page}) {
  const api = useNotchfolkApi();
  const inner = (
    <>
      <Ascii art={page.art} className="h-[clamp(112px,13vw,180px)]" />
      <span className="page-name mt-5">
        {page.title}
        {page.open && <span aria-hidden className="page-go">-&gt;</span>}
      </span>
      <span className="mt-1.5 block text-[14px] leading-snug text-soft sm:text-[15px]">{page.body}</span>
    </>
  );
  return page.open
    ? <button type="button" title={`Open ${page.title} on the demo`} onClick={() => showOnDemo(api, page.open!)} className="page px px-lg">{inner}</button>
    : <div className="page px px-lg">{inner}</div>;
}

const LOOKS: [ShapeName, ColorName][] = [
  ['circle', 'cloud'], ['pebble', 'peach'], ['squircle', 'mint'], ['capsule', 'sky'],
  ['cloud', 'lavender'], ['hexagon', 'amber'], ['drop', 'coral'], ['ghost', 'graphite'],
  ['cat', 'natural'], ['bunny', 'natural'], ['rocket', 'natural'], ['sprout', 'natural'],
  ['star', 'natural'], ['chat', 'natural'], ['lightbulb', 'natural'], ['witch-hat', 'natural'],
];

function Faces() {
  const api = useNotchfolkApi();
  return (
    <div className="panel mt-3 grid gap-7 p-6 sm:p-10 lg:grid-cols-[0.8fr_1.6fr] lg:items-center lg:gap-14">
      <div>
        <h3 className="text-[clamp(1.6rem,2.6vw,2.2rem)] font-semibold leading-tight tracking-[-0.035em]">It watches your cursor.</h3>
        <p className="mt-3 text-[16px] leading-relaxed text-soft">The assistant’s eyes follow your pointer, in the closed pill and on Home. Eight round shapes and seventeen object forms — cat, bunny, rocket, witch hat — until Notchfolk’s own mascot joins them. Pick one to meet it.</p>
      </div>
      <ul className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
        {LOOKS.map(([shape, color]) => (
          <li key={shape}>
            <button type="button" aria-label={`${SHAPES[shape].label}, ${color === 'natural' ? 'its own colours' : COLORS[color].label}`} title={SHAPES[shape].label}
              onClick={() => showOnDemo(api, s => { s.set({bot: {shape, color}}); s.openVoice(); })}
              className="px flex w-full justify-center py-3.5 [--edge:transparent] [--hot:#143c5f]">
              <BotCanvas size={48} shape={shape} color={color} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Pages() {
  return (
    <section id="pages" className="wrap section">
      <Opening lead="Twenty-three pages, a whole desktop." dim="Zero extra windows.">
        Order them your way; every card below opens on the demo above. The numbers there are fixture data — on your desktop they are yours.
      </Opening>
      <ul data-quiet className="mt-12 grid grid-cols-2 gap-3 sm:mt-16 md:grid-cols-3 lg:grid-cols-4">
        {PAGES.map((p, i) => <li key={p.title} className={p.wide}><Reveal delay={(i % 4) * 70} className="h-full"><Card page={p} /></Reveal></li>)}
      </ul>
      <Reveal><Faces /></Reveal>
    </section>
  );
}
