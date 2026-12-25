'use client';

import {useState} from 'react';
import {INSTALL, REPO, RELEASE} from '@/lib/site';
import {Reveal} from '../Reveal';
import {Opening} from '../Type';
import {Icon} from '../island/widgets';

/** Each distro Notchfolk is checked on, with its GNOME Shell versions and its own way in. */
const DISTROS = [
  {name: 'Ubuntu', gnome: '24.04–26.10 · GNOME 46–51', note: 'The one-line installer, or the .deb for every user on the machine.',
    cmd: INSTALL, href: RELEASE.linux?.deb, hrefLabel: '.deb package'},
  {name: 'Fedora', gnome: '40–45 · GNOME 46–51', note: 'The one-line installer, or the .rpm through dnf.',
    cmd: INSTALL, href: RELEASE.linux?.rpm, hrefLabel: '.rpm package'},
  {name: 'Debian', gnome: '13 · GNOME 48', note: 'The one-line installer, or the same .deb as Ubuntu.',
    cmd: INSTALL, href: RELEASE.linux?.deb, hrefLabel: '.deb package'},
  {name: 'Arch', gnome: 'GNOME 46–51', note: 'The PKGBUILD is prepared but not published to AUR yet: build it from the repo, or use the one-line installer.',
    cmd: 'git clone --depth 1 https://github.com/galyarderlabs/notchfolk.git && cd notchfolk/packaging/aur && makepkg -si',
    href: `${REPO}/tree/main/packaging/aur`, hrefLabel: 'packaging/aur'},
  {name: 'NixOS', gnome: 'flake · x86_64-linux', note: 'A flake with NixOS and Home Manager modules: declarative, MCP integration included.',
    cmd: 'nix build github:galyarderlabs/notchfolk#notchfolk',
    href: `${REPO}/blob/main/NIXOS.md`, hrefLabel: 'NixOS guide'},
  {name: 'Offline', gnome: 'any GNOME 46–51', note: 'No internet on that computer? Carry the tarball over and run its install.sh.',
    cmd: 'tar -xzf notchfolk-*-x86_64-linux.tar.gz && cd notchfolk-*-x86_64-linux && ./install.sh',
    href: RELEASE.linux?.tarball, hrefLabel: 'tarball'},
] as const;

function Command({text}: {text: string}) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard?.writeText(text).then(() => {
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }).catch(() => {});
  return (
    <div className="px mt-5 flex flex-col gap-4 p-4 [--edge:#1f6088] [--fill:#04070d] lg:flex-row lg:items-center lg:py-3 lg:pl-6 lg:pr-3">
      <code className="min-w-0 flex-1 font-mono text-[13px] leading-relaxed text-foam [overflow-wrap:anywhere] sm:text-[14px]"><span className="select-none text-lamp">$ </span>{text}</code>
      <button type="button" onClick={copy} className="btn btn-light shrink-0 !py-3">
        <Icon name={copied ? 'notchfolk-check-symbolic' : 'notchfolk-clipboard'} size={14} />
        <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  );
}

export function Install() {
  const [at, setAt] = useState(0);
  const distro = DISTROS[at];
  return (
    <section id="install" className="wrap section">
      <Opening lead="Up and running" dim="in a minute.">
        Linux with GNOME Shell 46 to 51 on a 64-bit Intel or AMD PC. Check yours with <code className="code">gnome-shell --version</code> — other desktops and ARM cannot load it.
      </Opening>
      <Reveal className="mt-12 sm:mt-16">
        <div className="panel p-5 sm:p-10">
          <div className="flex flex-wrap justify-center gap-2" role="tablist" aria-label="Your distro">
            {DISTROS.map((d, i) => (
              <button key={d.name} type="button" role="tab" aria-selected={i === at} onClick={() => setAt(i)}
                className="pick !px-4" aria-current={i === at ? 'true' : undefined}
                style={i === at ? undefined : {opacity: 0.55}}>{d.name}</button>
            ))}
          </div>
          <p className="mt-6 text-center text-[15px] text-soft">
            <span className="font-semibold text-foam">{distro.name}</span> · {distro.gnome}. {distro.note}
          </p>
          <Command key={distro.name} text={distro.cmd} />
          <ol className="swap mt-10 grid gap-x-10 gap-y-9 md:grid-cols-3">
            {[
              {title: 'Run it as yourself', body: 'Not with sudo. The installer checks the checksum, installs into your home, and refuses to run as root or on an unsupported GNOME.'},
              {title: 'Log out and back in', body: 'GNOME on Wayland loads new extensions at login. On X11 (GNOME 46–48), Alt+F2, r, Enter instead.'},
              {title: 'Look up', body: 'The island sits where the clock was. Super+I to ask, Super+V for your calendar. Voice is optional: notchfolk-setup-voice adds local Whisper.'},
            ].map((s, i) => (
              <li key={s.title} className="min-w-0 border-t border-line pt-7">
                <div className="flex items-start gap-4">
                  <span aria-hidden className="step px">{i + 1}</span>
                  <div className="min-w-0">
                    <h3 className="pt-0.5 text-[20px] font-semibold tracking-[-0.025em] sm:text-[22px]">{s.title}</h3>
                    <p className="mt-1.5 max-w-[34em] text-[16px] leading-relaxed text-soft">{s.body}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line pt-7">
            <p className="text-[15px] text-soft">For {distro.name}:</p>
            {distro.href && <a className="btn btn-dark !px-3.5 !py-2 !text-[13px]" href={distro.href}>{distro.hrefLabel}</a>}
            <a className="btn btn-dark !px-3.5 !py-2 !text-[13px]" href={`${REPO}/blob/main/docs/install.md`}>Full install guide</a>
            <a className="btn btn-dark !px-3.5 !py-2 !text-[13px]" href={RELEASE.download}>All release files</a>
            <p className="text-[14px] text-soft">Updating is the same command again; settings, tasks and logs stay.</p>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
