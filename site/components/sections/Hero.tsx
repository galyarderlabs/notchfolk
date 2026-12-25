'use client';

import type {CSSProperties} from 'react';
import {RELEASE} from '@/lib/site';
import {useInView} from '@/lib/useSeen';
import {Download} from '../Download';
import {LinuxMark} from '../Marks';
import {Reveal} from '../Reveal';
import {Headline} from '../Type';
import {Icon} from '../island/widgets';

/** The newest version, and the way to what is new in it. */
function Newest() {
  const [ref, live] = useInView<HTMLAnchorElement>(0);
  return (
    <a ref={ref} href={`${RELEASE.changelog}#v${RELEASE.version}`} aria-label={`Notchfolk ${RELEASE.version} is out, see what is new`} className={`px tag ${live ? 'live' : ''}`}>
      <span aria-hidden className="tag-band" />
      <span className="px tag-version">
        {[...`Notchfolk ${RELEASE.version}`].map((c, i) => <span key={i} style={{'--i': i} as CSSProperties}>{c === ' ' ? '\u00a0' : c}</span>)}
      </span>
      <span>is out</span>
      <span className="tag-arrow"><Icon name="notchfolk-chevron-right-symbolic" size={10} /></span>
    </a>
  );
}

/** The promise and the download, in the night sky over the isle, which is its own name (lib/sea). */
export function Hero() {
  return (
    <section className="first wrap flex min-h-svh flex-col items-center pb-7 pt-[clamp(84px,12svh,132px)] text-center">
      <div data-sky className="flex flex-col items-center">
        <Reveal>
          <Newest />
        </Reveal>
        <Headline as="h1" lead="The notch your desktop" dim="never had." className="mt-6 text-[clamp(2.7rem,4.9vw,5rem)]" />
        <Reveal delay={420}>
          <p data-quiet className="mt-5 max-w-[34em] text-pretty text-[17px] leading-[1.6] text-soft sm:text-[18px]">
            A little world in your notch: music, calls, weather, prayer times, water, vitals and your AI agents through a built-in MCP server. Hover to see everything. Ask, and it gets it done.
          </p>
        </Reveal>
        <Reveal delay={560} className="relative z-10 mt-7 flex flex-wrap items-center justify-center gap-3">
          <Download />
          <a href="#demo" className="btn btn-dark">See it live <Icon name="notchfolk-chevron-down-symbolic" size={11} /></a>
        </Reveal>
      </div>
      <Reveal delay={700} className="mt-auto pt-7">
        <p data-quiet className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[14px] text-soft">
          <span className="inline-flex items-center gap-2"><LinuxMark size={13} /> Linux · GNOME 46–51</span>
          <span>Free and open source</span>
        </p>
      </Reveal>
    </section>
  );
}
