'use client';

import {useState, type ReactNode} from 'react';
import {INSTALL, REPO, RELEASE} from '@/lib/site';
import {LinuxMark} from '../Marks';
import {Reveal} from '../Reveal';
import {Opening} from '../Type';
import {Icon} from '../island/widgets';

const OTHER = [
  {label: '.deb for Ubuntu, Debian', href: RELEASE.linux?.deb ?? RELEASE.download},
  {label: '.rpm for Fedora', href: RELEASE.linux?.rpm ?? RELEASE.download},
  {label: 'PKGBUILD for Arch (not published to AUR)', href: `${REPO}/tree/main/packaging/aur`},
  {label: 'From source', href: `${REPO}/blob/main/docs/install.md`},
];

function Command() {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard?.writeText(INSTALL).then(() => {
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }).catch(() => {});
  return (
    <div className="px mt-5 flex flex-col gap-4 p-4 [--edge:#1f6088] [--fill:#04070d] lg:flex-row lg:items-center lg:py-3 lg:pl-6 lg:pr-3">
      <code className="min-w-0 flex-1 font-mono text-[13px] leading-relaxed text-foam [overflow-wrap:anywhere] sm:text-[14px]"><span className="select-none text-lamp">$ </span>{INSTALL}</code>
      <button type="button" onClick={copy} className="btn btn-light shrink-0 !py-3">
        <Icon name={copied ? 'notchfolk-check-symbolic' : 'notchfolk-clipboard'} size={14} />
        <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  );
}

const STEPS: {title: string; body: string; extra?: ReactNode}[] = [
    {title: 'Run one command', body: 'As yourself, not with sudo. Nothing to compile.', extra: <Command />},
    {title: 'Log out and back in', body: 'GNOME loads new extensions at login.'},
    {title: 'Look up', body: 'Rest the pointer on the clock. Super+I to ask, Super+V for your calendar.'},
  ];


export function Install() {
  return (
    <section id="install" className="wrap section">
      <Opening lead="Up and running" dim="in a minute.">On Linux with GNOME Shell 46 to 51, 64-bit Intel or AMD.</Opening>
      <Reveal className="mt-12 sm:mt-16">
        <div className="panel p-5 sm:p-10">
          <div className="text-center"><span className="pick !px-5" aria-current="true"><LinuxMark size={14} /> Linux · GNOME 46–51</span></div>
          {/* The first is what there is to do, so it has the row to itself. */}
          <ol className="swap mt-8 grid gap-x-10 gap-y-9 sm:mt-10 md:grid-cols-2">
            {STEPS.map((s, i) => (
              <li key={s.title} className="min-w-0 border-t border-line pt-7 first:md:col-span-2">
                <div className="flex items-start gap-4">
                  <span aria-hidden className="step px">{i + 1}</span>
                  <div className="min-w-0">
                    <h3 className="pt-0.5 text-[20px] font-semibold tracking-[-0.025em] sm:text-[22px]">{s.title}</h3>
                    <p className="mt-1.5 max-w-[34em] text-[16px] leading-relaxed text-soft">{s.body}</p>
                  </div>
                </div>
                {s.extra}
              </li>
            ))}
          </ol>
          {true && (
            <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line pt-7">
              <p className="text-[15px] text-soft">Or take a package:</p>
              <ul className="flex flex-wrap gap-2">
                {OTHER.map(o => <li key={o.label}><a className="btn btn-dark !px-3.5 !py-2 !text-[13px]" href={o.href}>{o.label}</a></li>)}
              </ul>
            </div>
          )}
        </div>
      </Reveal>
    </section>
  );
}
