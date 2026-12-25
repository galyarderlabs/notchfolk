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
  {art: 'house', title: 'Home', body: 'Music, messages, timer, calendar and vitals cards on one page.', wide: 'md:col-span-2', open: s => s.open('home')},
  {art: 'record', title: 'Music', body: 'Any player, with its cover, controls and output.', open: s => { s.set({musicMode: 'player'}); s.open('music'); }},
  {art: 'microphone', title: 'Synced lyrics', body: 'The line being sung, in the colour of the cover, karaoke in the closed pill too.', open: s => { s.set({musicMode: 'lyrics', playing: true}); s.open('music'); }},
  {art: 'sparkle', title: 'Assistant', body: 'Type, or ask aloud in English or Indonesian. Every command waits for Run.', open: s => s.openVoice()},
  {art: 'bell', title: 'Notifications', body: 'A tidy list, with Reply and Do Not Disturb.', open: s => s.open('notifications')},
  {art: 'timer', title: 'Timer', body: 'Focus rounds 25/5, 50/10 or 90/15, counting down in the notch.', open: s => s.open('focus')},
  {art: 'ticks', title: 'Reminders', body: 'A plain list. Tick it off, it’s gone.', open: s => s.open('reminders')},
  {art: 'clipboard', title: 'Shelf · clipboard', body: 'Everything you copied, searchable and pinned.', open: s => { s.set({shelf: 'clipboard'}); s.open('shelf'); }},
  {art: 'tray', title: 'Shelf · files tray', body: 'Drop files on the island, drag them out into any app later.', open: s => { s.set({shelf: 'files'}); s.open('shelf'); }},
  {art: 'terminal', title: 'Terminal', body: 'Your shell in the island, or one click into your terminal app.', open: s => s.open('terminal')},
  {art: 'calendar', title: 'Calendar', body: 'Your month and world clocks, add events in plain words, Join before a meeting.', open: s => s.open('calendar')},
  {art: 'bowl', title: 'Calories', body: 'Meals logged by voice or tap, against the day’s goal. Only in Notchfolk.', open: s => s.open('calories')},
  {art: 'droplet', title: 'Water', body: 'Intake in the notch, with a nudge when you fall behind. Only in Notchfolk.', open: s => s.open('water')},
  {art: 'prayer', title: 'Prayer', body: 'The next prayer on a sun arc, with the day’s times for your city. Only in Notchfolk.', open: s => s.open('prayer')},
  {art: 'weather', title: 'Weather', body: 'Hourly chart, five-day forecast, even the latest earthquake. Only in Notchfolk.', open: s => s.open('weather')},
  {art: 'gauge', title: 'AI usage', body: 'Claude, Codex, Grok, opencode and more: how much of each plan is left.', open: s => s.open('usage')},
  {art: 'router', title: 'Router & MCP', body: 'Token cost at a glance, and 150 MCP tools for outside agents, scope by scope. Only in Notchfolk.', open: s => s.open('router')},
  {art: 'apps', title: 'App usage', body: 'Where your day goes, app by app. It stays on your computer.', open: s => s.open('apps')},
  {art: 'phone', title: 'Shelf on your phone', body: 'Scan a QR code, take the shelf with you on your own Wi-Fi.', open: s => s.open('phone')},
  {art: 'headphones', title: 'Devices', body: 'Bluetooth and GSConnect: battery, ring my phone, send clipboard.', open: s => s.open('devices')},
  {art: 'pulse', title: 'Vitals', body: 'CPU, memory, GPU, network, disk, swap, load and uptime, live. Only in Notchfolk.', open: s => s.open('vitals')},
  {art: 'camera', title: 'Camera', body: 'A live preview in the island, photo and record, last shot kept. Only in Notchfolk.', open: s => s.open('camera')},
  {art: 'graph', title: 'System', body: 'Processor, memory, graphics and network over the last minute.', wide: 'lg:col-span-2', open: s => s.open('system')},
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
        <h3 className="text-[clamp(1.6rem,2.6vw,2.2rem)] font-semibold leading-tight tracking-[-0.035em]">Give it a face.</h3>
        <p className="mt-3 text-[16px] leading-relaxed text-soft">Eight round shapes and seventeen object forms (cat, bunny, rocket, witch hat…) come from upstream Isle; Notchfolk’s own mascot joins them later. Pick one to meet it.</p>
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
      <Opening lead="Every page," dim="one hover away.">
        Nineteen pages in the island, in the order you set. Every card opens on the demo above; numbers there are fixture data.
      </Opening>
      <ul data-quiet className="mt-12 grid grid-cols-2 gap-3 sm:mt-16 md:grid-cols-3 lg:grid-cols-4">
        {PAGES.map((p, i) => <li key={p.title} className={p.wide}><Reveal delay={(i % 4) * 70} className="h-full"><Card page={p} /></Reveal></li>)}
      </ul>
      <Reveal><Faces /></Reveal>
    </section>
  );
}
