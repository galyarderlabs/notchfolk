'use client';

// Getting Notchfolk in one click: the download for the visitor's own system, and the others under the arrow beside it.

import {useEffect, useRef, useState, type ReactNode} from 'react';
import {RELEASE} from '@/lib/site';
import {usePlatform, type Platform} from '@/lib/platform';
import {Icon} from './island/widgets';
import {LinuxMark} from './Marks';

type Choice = {key: string; mark: ReactNode; title: string; note: string; href?: string};

const LINUX = <LinuxMark size={15} />;

/** Every way to get Notchfolk, each with its file's link (none while that system has no release out yet). */
const CHOICES: Choice[] = [
  {key: 'deb', mark: LINUX, title: 'Linux · .deb', note: 'Ubuntu, Debian', href: RELEASE.linux?.deb},
  {key: 'rpm', mark: LINUX, title: 'Linux · .rpm', note: 'Fedora', href: RELEASE.linux?.rpm},
  {key: 'command', mark: <Icon name="notchfolk-terminal-symbolic" size={14} />, title: 'Linux · one command',
    note: 'Any distribution, GNOME 46–51', href: '#install'},
];

/** The button's own choice for the visitor's system: the file it takes, or none when there is no build for it. */
function own({os, fedora}: Platform): {mark: ReactNode; label: string; href: string} | null {
  const file = fedora ? RELEASE.linux?.rpm : RELEASE.linux?.deb;
  if (os === 'linux' && file)
    return {mark: LINUX, label: 'Download for Linux', href: file};
  return null;
}

export function Download() {
  const platform = usePlatform();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const mine = own(platform);

  // Closed by a press anywhere else, and by Esc.
  useEffect(() => {
    if (!open)
      return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node))
        setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  return (
    <div ref={box} className="relative inline-flex shrink-0 gap-[3px]">
      <a href={mine?.href ?? '#install'}
        className="btn btn-light">
        {mine?.mark}
        {mine?.label ?? 'Get Notchfolk free'}
      </a>
      <button type="button" aria-expanded={open} aria-label="Every download" onClick={() => setOpen(o => !o)}
        className="btn btn-light !px-4">
        <span className={`inline-flex transition-transform duration-300 ${open ? 'rotate-180' : ''}`}>
          <Icon name="notchfolk-chevron-down-symbolic" size={11} />
        </span>
      </button>
      {open && (
        <div className="panel swap absolute left-1/2 top-full -translate-x-1/2 z-30 mt-2 w-[min(370px,calc(100vw-36px))] p-2.5 text-left">
          <ul>
            {CHOICES.map(c => {
              const body = (
                <>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center text-tide">{c.mark}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold text-foam">{c.title}</span>
                    <span className="block text-[12.5px] text-soft">{c.note}</span>
                  </span>
                  <span className={`shrink-0 font-mono text-[11.5px] font-medium ${c.href ? 'text-tide' : 'text-faint'}`}>
                    {c.href ? 'get' : 'soon'}
                  </span>
                </>
              );
              return (
                <li key={c.key}>
                  {c.href ? (
                    <a href={c.href} onClick={() => setOpen(false)}
                      className="px flex items-center gap-3 px-2.5 py-2 [--edge:transparent] [--hot:#143c5f]">{body}</a>
                  ) : (
                    <span aria-disabled className="flex items-center gap-3 px-2.5 py-2 opacity-60">{body}</span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-1.5 border-t border-line px-2.5 pb-1 pt-2.5 font-mono text-[12px] text-faint">
            Notchfolk {RELEASE.version} · free and open source
          </p>
        </div>
      )}
    </div>
  );
}
