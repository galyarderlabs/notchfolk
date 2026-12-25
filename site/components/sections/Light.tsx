import type {ARTS} from '@/lib/ascii';
import {REPO} from '@/lib/site';
import {Ascii} from '../Ascii';
import {Reveal} from '../Reveal';
import {Opening} from '../Type';

/** Measured with Notchfolk 1.8.0 on Linux; see the README's resource usage notes. */
const COSTS = [
  {value: '0%', label: 'of your CPU while idle, on GNOME'},
  {value: '11 MB', label: 'of memory, measured with Notchfolk 1.8.0 on Linux'},
  {value: '0', label: 'frames drawn while closed and idle'},
];

const PROMISES: {art: keyof typeof ARTS; title: string; body: string}[] = [
  {art: 'lock', title: 'Private', body: 'No server, no telemetry. Your clipboard, reminders and chats stay on your computer.'},
  {art: 'run', title: 'In your control', body: 'You see every command in full, and nothing changes until you press Run.'},
  {art: 'code', title: 'Open source', body: 'GPL-3.0, every line of it on GitHub, for anyone to read, change and share.'},
];

/** What Notchfolk costs a computer, and what it keeps to itself. */
export function Light() {
  return (
    <section id="light" className="wrap section">
      <Opening lead="Light enough" dim="to forget it’s there.">
        Closed, it is a clock that costs nothing. <a className="link" href={`${REPO}#resource-usage`}>How it is measured</a>.
      </Opening>
      <Reveal className="mt-12 sm:mt-16">
        <ul className="facts panel">
          {COSTS.map(c => (
            <li key={c.label}>
              <p className="display text-[clamp(2.4rem,5vw,4.4rem)] tabular-nums">{c.value}</p>
              <p className="mx-auto mt-3 max-w-[15em] text-[14px] leading-snug text-soft sm:text-[15px]">{c.label}</p>
            </li>
          ))}
        </ul>
      </Reveal>
      <ul data-quiet className="mt-3 grid gap-3 md:grid-cols-3">
        {PROMISES.map((p, i) => (
          <li key={p.title}>
            <Reveal delay={i * 90} className="h-full">
              <div className="panel h-full p-6 text-center sm:p-8">
                <Ascii art={p.art} className="h-[170px]" />
                <h3 className="mt-7 font-mono text-[17px] font-semibold tracking-[-0.03em]">{p.title}</h3>
                <p className="mx-auto mt-2 max-w-[28em] text-[15px] leading-relaxed text-soft">{p.body}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
