'use client';

import {useEffect, useRef, useState} from 'react';
import type {StoreApi} from 'zustand';
import {Island, NotchfolkProvider} from '../island/Island';
import {useNotchfolkApi, type AlertKind, type NotchfolkStore, type Tab} from '../island/store';
import {Icon} from '../island/widgets';
import {Reveal} from '../Reveal';
import {Screen, type Wallpaper} from '../Screen';
import {Opening} from '../Type';

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

type Run = (api: StoreApi<NotchfolkStore>, alive: () => boolean) => Promise<void>;
type Slide = {key: string; label: string; icon: string; title: string; body: string; wallpaper: Wallpaper; ms: number; run: Run};

/** Waits until `done` holds, or the slide is over. */
async function until(done: () => boolean, alive: () => boolean) {
  while (alive() && !done())
    await sleep(150);
}

const ALERTS: [AlertKind, Record<string, unknown>?][] = [
  ['meeting'],
  ['notification', {title: 'Raka · Mock Chat', body: 'Invoice received, thanks!', action: 'Reply', badge: 'chat'}],
  ['bluetooth'],
  ['charging'],
  ['reminder', {text: 'Halfway to your water goal: 1.0 of 2.0 L'}],
  ['caps'],
];
const DAY: Tab[] = ['home', 'weather', 'prayer', 'water', 'calories', 'focus', 'calendar', 'router', 'vitals', 'camera', 'usage'];

const SLIDES: Slide[] = [
  {key: 'day', label: 'Your day', icon: 'notchfolk-calendar', wallpaper: 'dawn', ms: 18500,
    title: 'Morning check, five seconds.', body: 'Bogor weather and the next prayer before you leave; water and calories as the day goes; router cost, vitals and camera when you need them. Home gathers the lot.',
    run: async (api, alive) => {
      const s = api.getState();
      s.set({timer: {...s.timer, running: true, started: true}});
      for (let i = 0; alive(); i++) {
        api.getState().set({presentation: 'expanded', tab: DAY[i % DAY.length], tabDir: 1});
        await sleep(2600);
      }
    }},
  {key: 'agents', label: 'Agents', icon: 'notchfolk-terminal-symbolic', wallpaper: 'deep', ms: 11000,
    title: 'Permission, where you can see it.', body: 'Claude Code wants to push, Codex wants to build. The exact command sits in the notch until you allow or refuse — and outside agents only reach Notchfolk through scoped MCP keys.',
    run: async (api, alive) => {
      for (let i = 0; alive(); i++) {
        api.getState().showAlert('approval', i % 2 ? {project: 'api', agent: 'Codex', command: 'npm run build'} : {project: 'shop', agent: 'Claude Code', command: 'git push origin main'});
        await sleep(3200);
        if (!alive())
          return;
        api.getState().answer('allow');
        await sleep(4200);
        api.getState().dismissAlert();
        await sleep(700);
      }
    }},
  {key: 'assistant', label: 'Assistant', icon: 'notchfolk-sparkle-symbolic', wallpaper: 'night', ms: 15000,
    title: 'Chores, spoken once.', body: '“Catat minum 250 ml” logs the water and answers with Dzuhur. Installs and fixes arrive as commands that wait for your Run.',
    run: async (api, alive) => {
      api.getState().openVoice();
      await sleep(1200);
      if (!alive())
        return;
      api.getState().ask('Install Mock Player');
      await until(() => api.getState().voice.phase === 'card', alive);
      await sleep(2200);
      if (alive())
        api.getState().runCard();
    }},
  {key: 'alerts', label: 'Alerts', icon: 'notchfolk-bell', wallpaper: 'night', ms: 13000,
    title: 'Interruptions with an exit.', body: 'A meeting carries Join, a message carries Reply, low battery says so once. Everything folds away on its own.',
    run: async (api, alive) => {
      for (let i = 0; alive(); i++) {
        const [kind, data] = ALERTS[i % ALERTS.length];
        api.getState().showAlert(kind, data);
        await sleep(2200);
      }
    }},
  {key: 'music', label: 'Music', icon: 'notchfolk-lyrics', wallpaper: 'dawn', ms: 9000,
    title: 'The line being sung, up top.', body: 'Synced lyrics take the cover’s colour, in the open page or the closed pill. Pause without hunting for the player window.',
    run: async api => {
      api.getState().set({presentation: 'expanded', tab: 'music', musicMode: 'lyrics', playing: true});
    }},
  {key: 'calls', label: 'Calls', icon: 'notchfolk-phone-symbolic', wallpaper: 'deep', ms: 8000,
    title: 'Mute without switching apps.', body: 'Meetings and voice calls stay visible while you keep working. One click mutes; the call never owns your screen.',
    run: async (api, alive) => {
      api.getState().startCall();
      await sleep(900);
      if (alive())
        api.getState().open('call');
    }},
];

/** Plays the slide on the island while the stage is in view. */
function Director({slide, active}: {slide: Slide; active: boolean}) {
  const api = useNotchfolkApi();
  useEffect(() => {
    if (!active)
      return;
    let alive = true;
    api.getState().rest();
    api.getState().set({locked: true});
    slide.run(api, () => alive);
    return () => {
      alive = false;
      api.getState().rest();
    };
  }, [slide, active, api]);
  return null;
}

/** Everything Notchfolk does, playing live one part after another until the visitor steps in. */
export function Stage() {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const slide = SLIDES[at];
  const running = !paused && inView;

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), {threshold: 0.35});
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!running)
      return;
    const t = setTimeout(() => setAt(i => (i + 1) % SLIDES.length), slide.ms);
    return () => clearTimeout(t);
  }, [running, slide]);

  // The tabs scroll sideways on a phone: keep the one playing in sight.
  useEffect(() => {
    const row = tabs.current!, tab = row.children[at] as HTMLElement;
    row.scrollTo({left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth'});
  }, [at]);

  return (
    <section id="features" className="wrap section">
      <Opening lead="One workday," dim="no window-switching.">
        Each scene plays on the real island. Step in at any point — it answers to your pointer, not the script.
      </Opening>
      <div ref={box} className="mt-12 sm:mt-16">
        <Reveal>
          <div onPointerDown={() => setPaused(true)}>
            <NotchfolkProvider init={{locked: true}}>
              <Director slide={slide} active={inView} />
              <Screen wallpaper={slide.wallpaper} height={520}><Island areaHeight={580} zoom={1.15} /></Screen>
            </NotchfolkProvider>
          </div>
        </Reveal>
        <div className="mt-7 flex flex-col items-center gap-6">
          <div key={slide.key} data-quiet className="swap order-2 min-h-[4.5rem] max-w-[34em] text-center">
            <h3 className="text-[20px] font-semibold tracking-[-0.025em]">{slide.title}</h3>
            <p className="mt-1.5 text-[16px] leading-relaxed text-soft">{slide.body}</p>
          </div>
          <div className="flex max-w-full min-w-0 items-center gap-2">
            <div ref={tabs} role="tablist" aria-label="Features" className="picks relative min-w-0 overflow-x-auto [scrollbar-width:none]">
              {SLIDES.map((s, i) => (
                <button key={s.key} type="button" role="tab" aria-selected={i === at} onClick={() => setAt(i)} className="pick">
                  {s.label}
                </button>
              ))}
            </div>
            <button type="button" aria-label={paused ? 'Play' : 'Pause'} onClick={() => setPaused(p => !p)}
              className="panel flex h-[46px] w-[46px] shrink-0 items-center justify-center !rounded-full transition-colors hover:bg-[#143c5f]">
              <Icon name={paused ? 'notchfolk-play-symbolic' : 'notchfolk-pause-symbolic'} size={14} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
