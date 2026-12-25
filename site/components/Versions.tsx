'use client';

import {useEffect, useRef, useState} from 'react';
import {Icon} from './island/widgets';

/** The Changelog page's versions, the one being read lit: a list beside the text, or a picker over it where there is no room. */
export function Versions({versions}: {versions: string[]}) {
  const [reading, setReading] = useState(versions[0]);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    // Whichever release crosses a line a quarter down the window.
    const io = new IntersectionObserver(entries => {
      const now = entries.find(entry => entry.isIntersecting);
      if (now)
        setReading(now.target.id.slice(1));
    }, {rootMargin: '-25% 0px -75% 0px'});
    for (const version of versions)
      io.observe(document.getElementById(`v${version}`)!);
    return () => io.disconnect();
  }, [versions]);

  // The list scrolls by itself: keep the lit one in it.
  useEffect(() => {
    const ul = list.current!, item = ul.children[versions.indexOf(reading)] as HTMLElement;
    ul.scrollTo({top: item.offsetTop - ul.clientHeight / 2, behavior: 'smooth'});
  }, [reading, versions]);

  // At once: gliding past forty releases is only a blur.
  const go = (version: string) => {
    document.getElementById(`v${version}`)!.scrollIntoView({behavior: 'instant'});
    history.pushState(null, '', `#v${version}`);
  };

  return (
    <nav aria-label="Versions" className="sticky top-[76px] z-20 self-start max-lg:flex max-lg:justify-center lg:top-28">
      <label className="btn btn-dark relative !gap-3 !py-2.5 lg:hidden">
        <span className="text-faint">version</span> {reading} <Icon name="notchfolk-chevron-down-symbolic" size={10} />
        <select value={reading} onChange={e => go(e.target.value)} aria-label="Version" className="absolute inset-0 cursor-pointer bg-abyss text-[16px] opacity-0">
          {versions.map(version => <option key={version}>{version}</option>)}
        </select>
      </label>
      <div className="panel p-3 max-lg:hidden">
        <ul ref={list} className="versions relative max-h-[calc(100svh-15rem)] overflow-y-auto overscroll-contain">
          {versions.map(version => (
            <li key={version}>
              <a href={`#v${version}`} aria-current={version === reading ? 'true' : undefined} className="pick !flex !justify-between !px-3 !py-1.5"
                onClick={e => { e.preventDefault(); go(version); }}>
                {version}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
