'use client';

import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {asset} from '@/lib/asset';
import {Reveal} from '../Reveal';
import {Screen, DEMO_SCREEN} from '../Screen';
import {Opening} from '../Type';
import {Island, NotchfolkProvider, type Glass} from '../island/Island';
import {useNotchfolkApi, type NotchfolkInit} from '../island/store';

const DESK = DEMO_SCREEN;
/** The island's drawing, and how much smaller what is behind it is drawn, which is what blurs it. */
const AREA = {width: 820, height: 580}, BLUR = 24;

function shrunk(picture: CanvasImageSource, crop: [number, number, number, number], by: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(AREA.width / by);
  canvas.height = Math.round(AREA.height / by);
  canvas.getContext('2d')!.drawImage(picture, ...crop, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** What the island covers of the wallpaper, blurred: drawn tiny, then smoothly up again. It is halved a step at a time:
 * at one go some browsers only look at a few of the pixels, and a single star becomes a white smudge. */
function blurBehind(picture: HTMLImageElement, width: number, height: number, zoom: number) {
  const scale = Math.max(width / picture.naturalWidth, height / picture.naturalHeight);
  const w = (AREA.width * zoom) / scale, h = (AREA.height * zoom) / scale;
  let by = BLUR / 16;
  let small = shrunk(picture, [(picture.naturalWidth - w) / 2, (picture.naturalHeight - height / scale) / 2, w, h], by);
  while (by < BLUR)
    small = shrunk(small, [0, 0, small.width, small.height], by *= 2);
  return small;
}

function Try() {
  const api = useNotchfolkApi();
  const box = useRef<HTMLDivElement>(null);
  const [amount, setAmount] = useState(0.75);
  const [crystal, setCrystal] = useState(false);
  const [shape, setShape] = useState<'notch' | 'pill'>('notch');
  const [behind, setBehind] = useState<HTMLCanvasElement | null>(null);
  const zoom = 1;

  useEffect(() => {
    const picture = new Image();
    picture.onload = () => setBehind(blurBehind(picture, DESK.width, DESK.height, zoom));
    picture.src = asset('/sea/coast.jpg');
  }, [zoom]);

  // Its song plays only while it is in the window, so it draws nothing for the rest of the page.
  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting !== api.getState().playing)
        api.getState().togglePlay();
    });
    io.observe(box.current!);
    return () => io.disconnect();
  }, [api]);

  const glass: Glass = crystal ? {behind: null, amount: 0.8, crystal: true} : {behind, amount};
  return (
    <div ref={box}>
      <Reveal>
        <Screen {...DEMO_SCREEN}><Island areaHeight={AREA.height} zoom={zoom} glass={glass} shape={shape} /></Screen>
      </Reveal>
      <label data-quiet className="mx-auto mt-7 flex max-w-[440px] items-center gap-5 text-[15px] font-semibold">
        Black
        <input type="range" min={0} max={1} step={0.01} value={amount} onChange={e => { setCrystal(false); setAmount(Number(e.target.value)); }}
          aria-label="From black to clear glass" className="range" style={{'--at': `${amount * 100}%`} as CSSProperties} />
        Glass
      </label>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <div className="picks" role="group" aria-label="Island shape">
          {(['notch', 'pill'] as const).map(value => <button key={value} type="button" aria-pressed={shape === value} onClick={() => setShape(value)} className={`pick ${shape === value ? '!bg-[#143c5f] !text-foam' : ''}`}>{value === 'pill' ? 'Pill' : 'Notch'}</button>)}
        </div>
        <button type="button" aria-pressed={crystal} onClick={() => setCrystal(value => !value)} className={`btn !px-4 !py-2 !text-[13px] ${crystal ? 'btn-light' : 'btn-dark'}`}>Crystal</button>
      </div>
    </div>
  );
}

const PLAYING: NotchfolkInit = {presentation: 'expanded', tab: 'home', locked: true, playing: false,
  timer: {phase: 'focus', running: false, started: true, left: 18 * 60 + 30, work: 25, brk: 5, long: 15, round: 1, rounds: 4, autoBreaks: true, autoFocus: false}};

const WAYS = [
  {title: 'Pin it open', body: 'Reading vitals or lyrics? Pin the island and it stays until you let go — pointer elsewhere, work uninterrupted.'},
  {title: 'Hello, then gone', body: 'A handwritten hello greets you, then folds into a clock. The assistant’s eyes follow your cursor while it waits.'},
  {title: 'Appearance, like a Mac', body: 'Menu bar, glass dock, desktop widgets, Spotlight, Control Center. MacTahoe theme, icons and cursor come bundled.'},
  {title: 'Motion at your speed', body: 'Open and close in 250 to 1000 ms, your choice. Alerts keep their own timing, so nothing feels rushed or late.'},
];

export function Look() {
  return (
    <section id="new" data-sea="under" className="wrap section">
      <Opening lead="Black for work," dim="glass for show.">
        Four finishes — Black, Glass, Clear Glass and Crystal. Slide toward glass and the wallpaper bends around the edge; slide back and it disappears into the bar.
      </Opening>
      <div className="mt-12 sm:mt-16"><NotchfolkProvider init={PLAYING}><Try /></NotchfolkProvider></div>
      <Points items={WAYS} />
    </section>
  );
}

/** Short points side by side, each under a line of its own. */
export function Points({items}: {items: {title: string; body: string}[]}) {
  return (
    <ul className="mt-14 grid gap-x-8 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((w, i) => (
        <li key={w.title}>
          <Reveal delay={i * 80}>
            <div data-quiet className="border-t border-line pt-5">
              <h3 className="text-[17px] font-semibold tracking-[-0.02em]">{w.title}</h3>
              <p className="mt-2 max-w-[30em] text-[15px] leading-relaxed text-soft">{w.body}</p>
            </div>
          </Reveal>
        </li>
      ))}
    </ul>
  );
}
