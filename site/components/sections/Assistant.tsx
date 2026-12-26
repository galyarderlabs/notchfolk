'use client';

import {useEffect, useState} from 'react';
import type {StoreApi} from 'zustand';
import {useInView} from '@/lib/useSeen';
import {Reveal} from '../Reveal';
import {Screen} from '../Screen';
import {Opening} from '../Type';
import {Island, NotchfolkProvider} from '../island/Island';
import {useNotchfolkApi, type NotchfolkStore} from '../island/store';
import {Icon} from '../island/widgets';

/** `ms`: how long its answer takes, with time to read it. */
const ASKS = [
  {ask: 'Install Mock Player', ms: 11500, body: 'It checks which Linux this is, finds the package and shows the exact command with its risks. Nothing runs until you press Run.'},
  {ask: 'Catat minum 250 ml', ms: 9500, body: 'In Indonesian too: water, calories, prayer times and reminders are Notchfolk’s own pages, and the assistant writes to them.'},
  {ask: 'Split Mock Browser and Mock Editor 50/50', ms: 9000, body: 'Two apps side by side, apps opened, files found, music playing: multi-step requests, done step by step, even with the island closed.'},
];

const AIS = [
  {name: 'Claude Code', icon: 'notchfolk-claude'},
  {name: 'Codex', icon: 'notchfolk-openai'},
  {name: 'Grok', icon: 'notchfolk-grok'},
  {name: 'Hermes', icon: 'notchfolk-sparkle-symbolic'},
  {name: 'Oh My Pi', icon: 'notchfolk-pi'},
  {name: 'opencode', icon: 'notchfolk-opencode'},
  {name: 'Mistral Vibe', icon: 'notchfolk-terminal-symbolic'},
  {name: 'Antigravity', icon: 'notchfolk-agy'},
];

/** Asks it on the island; when its answer is a command, `run` presses Run after a moment. Returns how to stop. */
function ask(api: StoreApi<NotchfolkStore>, text: string, run: boolean) {
  api.getState().openVoice();
  api.getState().ask(text);
  if (!run)
    return;
  const t = setTimeout(() => api.getState().runCard(), 4200);
  return () => clearTimeout(t);
}

/** The asks, and the island answering the one picked. They take turns until the visitor picks one. */
function Talk() {
  const api = useNotchfolkApi();
  const [box, inView] = useInView<HTMLDivElement>(0.45);
  const [at, setAt] = useState(0);
  const [turns, setTurns] = useState(true);

  useEffect(() => {
    if (!inView || !turns)
      return;
    const stop = ask(api, ASKS[at].ask, true);
    const next = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? undefined
      : setTimeout(() => setAt(i => (i + 1) % ASKS.length), ASKS[at].ms);
    return () => {
      stop?.();
      clearTimeout(next);
    };
  }, [api, at, inView, turns]);

  const pick = (i: number) => {
    setTurns(false);
    setAt(i);
    ask(api, ASKS[i].ask, false);
  };

  return (
    <div data-quiet className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)]">
      <div ref={box} className="talk lg:order-2" onPointerDown={() => setTurns(false)}>
        <Reveal><Screen wallpaper="dawn" width={700} height={520} narrowHeight={430}><Island areaHeight={420} /></Screen></Reveal>
      </div>
      <ul className="grid gap-3 lg:grid-rows-3">
        {ASKS.map((a, i) => (
          <li key={a.ask}>
            <Reveal delay={i * 90} className="h-full">
              <button type="button" aria-pressed={i === at} onClick={() => pick(i)} className="ask px px-lg h-full">
                <span className="ask-line"><span aria-hidden>&gt;</span><span>{a.ask}</span></span>
                <span className="mt-2 block text-[15px] leading-relaxed text-soft">{a.body}</span>
              </button>
            </Reveal>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Assistant() {
  return (
    <section id="assistant" className="wrap section">
      <Opening lead="Ask," dim="and it gets it done.">
        Super+I, speak English or Indonesian, or type. It works with the AI you already use, signed in with your own account; speech is recognised on your computer with local Whisper, or through your own router. Demo answers below are scripted.
      </Opening>
      <Reveal className="mt-12 sm:mt-16">
        <ul aria-label="The AIs it works with" className="panel grid grid-cols-3 gap-y-5 px-2 py-5 sm:px-4 lg:grid-cols-4">
          {AIS.map(ai => (
            <li key={ai.name} className="flex flex-col items-center justify-center gap-2.5 font-mono text-[11.5px] font-medium tracking-[-0.02em] text-soft sm:flex-row sm:text-[13px]">
              <Icon name={ai.icon} size={20} className="text-foam" /> {ai.name}
            </li>
          ))}
        </ul>
      </Reveal>
      <NotchfolkProvider init={{locked: true, engine: 'Claude Code'}}><Talk /></NotchfolkProvider>
    </section>
  );
}
