'use client';

import {REPO} from '@/lib/site';
import {GitHubMark} from '../Marks';
import {Reveal} from '../Reveal';
import {Headline} from '../Type';

/** The last word, as the page comes up out of the water into the morning. */
export function Closing() {
  return (
    <section data-sea="out" className="wrap mt-[clamp(8rem,24vh,16rem)] flex min-h-svh flex-col items-center pt-[clamp(84px,13svh,150px)] text-center">
      <div data-sky>
        <Headline lead="Tomorrow starts" dim="with a hello." className="text-[clamp(3.6rem,8vw,7.5rem)]" />
        <Reveal delay={260}>
          <p data-quiet className="mx-auto mt-5 max-w-[26em] text-pretty text-[17px] leading-[1.55] text-foam sm:text-[19px]">
            Install tonight. In the morning the top bar greets you, shows the weather and the next prayer, and keeps your agents honest. That is the whole pitch.
          </p>
        </Reveal>
        <Reveal delay={380} className="mt-7 flex flex-wrap justify-center gap-3">
          <a href="#install" className="btn btn-light">Install Notchfolk free</a>
          <a href={REPO} className="btn btn-dark"><GitHubMark size={15} /> Star on GitHub</a>
        </Reveal>
      </div>
    </section>
  );
}
