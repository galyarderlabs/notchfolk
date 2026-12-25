'use client';

import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {asset} from '@/lib/asset';
import {RELEASE, REPO, SUPPORT} from '@/lib/site';
import {formatStars, useStars} from '@/lib/stars';
import {Icon} from '../island/widgets';
import {GitHubMark} from '../Marks';

const HOME = asset('/');
const LINKS = [
  {key: 'new', label: 'Look', href: `${HOME}#new`},
  {key: 'features', label: 'Features', href: `${HOME}#features`},
  {key: 'assistant', label: 'Assistant', href: `${HOME}#assistant`},
  {key: 'pages', label: 'Pages', href: `${HOME}#pages`},
  {key: 'install', label: 'Install', href: `${HOME}#install`},
  {key: 'changelog', label: 'Changelog', href: RELEASE.changelog},
];

/** The section across the middle of the window, of those the bar links to. */
function useReading() {
  const [reading, setReading] = useState<string | null>(null);
  useEffect(() => {
    const io = new IntersectionObserver(entries => {
      for (const {isIntersecting, target} of entries)
        setReading(was => (isIntersecting ? target.id : was === target.id ? null : was));
    }, {rootMargin: '-45% 0px -55% 0px'});
    for (const {key} of LINKS) {
      const section = document.getElementById(key);
      if (section)
        io.observe(section);
    }
    return () => io.disconnect();
  }, []);
  return reading;
}

function Logo() {
  return (
    <a href={`${HOME}#`} className="flex items-center gap-2.5 text-[18px] font-semibold tracking-[-0.045em] text-foam">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset('/icon.svg')} width={24} height={24} alt="" className="rounded-[5px]" />
      Notchfolk
    </a>
  );
}

/** GitHub's mark and how many stars Notchfolk has there. */
function Star() {
  const stars = useStars();
  return (
    <a href={REPO} title="Star Notchfolk on GitHub" className="btn btn-light !gap-2.5 !px-3 !py-2 !text-[13px]"
      aria-label={`Star Notchfolk on GitHub, ${stars} stars`}>
      <GitHubMark size={17} />
      <span className="max-[359px]:hidden">Star</span>
      {/* Wide enough for any count, so a new one never moves the bar. */}
      <span aria-hidden className="min-w-[calc(4ch+10px)] border-l border-abyss/25 pl-2.5 text-center">{formatStars(stars)}</span>
    </a>
  );
}

/** Every link, on a sheet that comes down over the page. */
function Menu({here}: {here: string | null}) {
  const sheet = useRef<HTMLDialogElement>(null);
  const close = () => sheet.current!.close();
  // Turned to its side, a phone may have room for the links again.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 900px)');
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, []);
  return (
    <>
      <button type="button" aria-label="Menu" aria-haspopup="dialog" onClick={() => sheet.current!.showModal()} className="btn btn-dark !h-[38px] !w-[42px] !p-0 min-[900px]:hidden">
        <Bars />
      </button>
      {/* A press on the page behind it is a press on the dialog itself. */}
      <dialog ref={sheet} aria-label="Menu" className="sheet" onClick={e => e.target === e.currentTarget && close()}>
        <div className="max-h-[calc(100dvh-26px)] overflow-y-auto">
          <div className="flex h-16 items-center justify-between px-[clamp(18px,4vw,40px)]">
            <Logo />
            <div className="flex items-center gap-2">
              <Star />
              <button type="button" aria-label="Close" onClick={close} className="btn btn-dark !h-[38px] !w-[42px] !p-0"><Icon name="notchfolk-close-symbolic" size={13} /></button>
            </div>
          </div>
          <ul className="grid px-[clamp(18px,4vw,40px)] pt-2 sm:grid-cols-2 sm:gap-x-10">
            {LINKS.map((l, i) => (
              <li key={l.key} className="border-t border-line">
                <a href={l.href} onClick={close} aria-current={here === l.key ? 'true' : undefined}
                  className="flex items-baseline gap-4 py-3.5 text-[24px] font-semibold tracking-[-0.035em] text-foam aria-[current]:text-lamp">
                  <span aria-hidden className="font-mono text-[12px] font-medium tracking-normal text-faint">0{i + 1}</span> {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2 border-t border-line px-[clamp(18px,4vw,40px)] pt-5">
            <a href={`${HOME}#install`} onClick={close} className="btn btn-light grow">Get Notchfolk free</a>
            <a href={SUPPORT} className="btn btn-dark grow"><Icon name="notchfolk-coffee-symbolic" size={15} /> Buy me a coffee</a>
          </div>
        </div>
      </dialog>
    </>
  );
}

function Bars() {
  return <svg width="18" height="15" viewBox="0 0 6 5" shapeRendering="crispEdges" fill="currentColor" aria-hidden><path d="M0 0h6v1H0zM0 2h6v1H0zM0 4h6v1H0z" /></svg>;
}

/** `here`: the page it is on, when that is one of its own links; the front page's sections light up as they are read. */
export function Nav({here}: {here?: string}) {
  const reading = useReading();
  const at = here ?? reading;
  const [mark, setMark] = useState<number | null>(null);
  const row = useRef<HTMLUListElement>(null);

  // The light stands under the middle of the link being read, wherever the type puts it.
  useEffect(() => {
    const place = () => {
      const link = row.current!.children[LINKS.findIndex(l => l.key === at)] as HTMLElement | undefined;
      setMark(was => (link ? link.offsetLeft + link.offsetWidth / 2 : was));
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(row.current!);
    return () => ro.disconnect();
  }, [at]);

  return (
    <header className="bar">
      <div className="wrap bar-row relative flex h-16 items-center justify-between">
        <span aria-hidden className="px bar-glass -z-10" />
        <Logo />
        <nav aria-label="Notchfolk" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-[899px]:hidden">
          <ul ref={row} className="relative flex">
            {LINKS.map(l => (
              <li key={l.key}><a href={l.href} aria-current={at === l.key ? (here ? 'page' : 'true') : undefined} className="pick !px-3 !py-2 !text-foam">{l.label}</a></li>
            ))}
          </ul>
          <span aria-hidden className="bar-mark" style={{'--x': `${mark ?? 0}px`, opacity: at && mark !== null ? 1 : 0} as CSSProperties} />
        </nav>
        <div className="flex items-center gap-2">
          <Star />
          <Menu here={at} />
        </div>
      </div>
    </header>
  );
}
