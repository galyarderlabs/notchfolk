// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Image from 'next/image';
import {assetPath} from '../../lib/paths';

const NAV = [
  {id: 'L003', label: 'Look', href: '#new'},
  {id: 'L004', label: 'Features', href: '#features'},
  {id: 'L005', label: 'Assistant', href: '#assistant'},
  {id: 'L006', label: 'Pages', href: '#pages'},
  {id: 'L007', label: 'Install', href: '#install'},
  {id: 'L008', label: 'Changelog', href: '/notchfolk/changelog/'},
] as const;

export function SiteHeader() {
  return (
    <header className="lp-header">
      <div className="lp-header-inner">
        <a className="lp-brand" href="/notchfolk/" data-landing-id="L002" aria-label="Notchfolk home">
          <Image src={assetPath('icon.svg')} alt="" width={20} height={20} />
          <span>Notchfolk.</span>
        </a>
        <nav className="lp-nav" aria-label="Notchfolk">
          {NAV.map(item => (
            <a key={item.id} href={item.href} data-landing-id={item.id}>{item.label}</a>
          ))}
        </nav>
        <div className="lp-header-actions">
          <a
            className="lp-icon-btn"
            href="https://sociabuzz.com/galyarderlabs/tribe"
            data-landing-id="L009"
            aria-label="Buy me a coffee"
            title="Buy me a coffee"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 10h13v5a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5v-5Z" fill="currentColor" />
              <path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17" stroke="currentColor" strokeWidth="1.8" />
              <path d="M8 3c0 1.2-1 1.6-1 2.8M12 3c0 1.2-1 1.6-1 2.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </a>
          <a
            className="lp-icon-btn lp-star-btn"
            href="https://github.com/galyarderlabs/notchfolk"
            data-landing-id="L010"
            aria-label="Star Notchfolk on GitHub"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
            </svg>
            Star
          </a>
        </div>
      </div>
    </header>
  );
}
