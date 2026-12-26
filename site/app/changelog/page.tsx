import type {Metadata} from 'next';
import {asset} from '@/lib/asset';
import {GitHubMark} from '@/components/Marks';
import {Reveal} from '@/components/Reveal';
import {Sea} from '@/components/Sea';
import {Headline} from '@/components/Type';
import {Versions} from '@/components/Versions';
import {Icon} from '@/components/island/widgets';
import {Footer} from '@/components/sections/Footer';
import {Nav} from '@/components/sections/Nav';
import {releases} from '@/lib/changelog';
import {REPO, SITE} from '@/lib/site';

export const metadata: Metadata = {
  title: 'Changelog · Notchfolk',
  description: 'Every Notchfolk release, newest first: what changed for your day, your machine and your agents.',
  alternates: {canonical: `${SITE}changelog/`},
};

/** Everything that changed in each version: the repository's CHANGELOG.md whole, read on the way down through the same sea. */
export default function Changelog() {
  const all = releases();
  return (
    <>
      <Sea />
      <Nav here="changelog" />
      <main className="overflow-x-clip">
        <section className="first wrap flex min-h-svh flex-col items-center pt-[clamp(104px,16svh,170px)] text-center">
          <div data-sky className="flex flex-col items-center">
            <Headline as="h1" lead="Every version," dim="newest first." className="text-[clamp(2.8rem,6.4vw,6rem)]" />
            <Reveal delay={320}>
              <p data-quiet className="mt-5 max-w-[30em] text-balance text-[17px] leading-[1.6] text-soft sm:text-[18px]">
                {all.length} releases of Notchfolk. 1.10.0 brought per-fan speeds and selective Vitals; the older ones are down the page.
              </p>
            </Reveal>
            <Reveal delay={460} className="mt-7 flex flex-wrap justify-center gap-3">
              <a href={`#v${all[0].version}`} className="btn btn-light">What&rsquo;s new in {all[0].version} <Icon name="notchfolk-chevron-down-symbolic" size={11} /></a>
              <a href={`${REPO}/releases`} className="btn btn-dark"><GitHubMark size={15} /> Every release</a>
            </Reveal>
          </div>
        </section>

        <div data-sea="under" className="wrap grid gap-6 pt-[14svh] lg:grid-cols-[150px_minmax(0,860px)] lg:justify-center lg:gap-10">
          <Versions versions={all.map(release => release.version)} />
          <div className="grid min-w-0 gap-6">
            {all.map((release, i) => (
              <article key={release.version} id={`v${release.version}`} className="panel min-w-0 scroll-mt-12 px-5 py-7 sm:px-10 sm:py-10 lg:scroll-mt-6">
                <header className="flex flex-wrap items-baseline gap-x-5 gap-y-1 border-b border-line pb-5 font-mono">
                  <h2 className="text-[30px] font-semibold leading-none tracking-[-0.05em] text-foam sm:text-[38px]">{release.version}</h2>
                  <time dateTime={release.date} className="text-[14px] text-soft">{release.date}</time>
                  {i === 0 && <span className="ml-auto text-[14px] font-medium text-tide">newest</span>}
                </header>
                <div className="changelog mt-6" dangerouslySetInnerHTML={{__html: release.html}} />
              </article>
            ))}
          </div>
        </div>

        <section data-sea="out" className="wrap mt-[clamp(8rem,24vh,16rem)] flex min-h-svh flex-col items-center pt-[clamp(84px,13svh,150px)] text-center">
          <div data-sky>
            <Headline lead="Back up" dim="for air." className="text-[clamp(3rem,7vw,6.5rem)]" />
            <Reveal delay={260} className="mt-7 flex flex-wrap justify-center gap-3">
              <a href={asset('/#install')} className="btn btn-light">Get Notchfolk free</a>
              <a href={asset('/')} className="btn btn-dark">See what it does</a>
            </Reveal>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
