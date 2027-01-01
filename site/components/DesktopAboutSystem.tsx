'use client';

import {useState} from 'react';
import {asset} from '@/lib/asset';
import {RELEASE} from '@/lib/site';

const DETAILS = [
  ['OS', 'Fedora Linux 44'],
  ['Processor', 'AMD Ryzen 7 7700'],
  ['Memory', '32 GiB'],
  ['Graphics', 'AMD Radeon Graphics'],
  ['System Storage', '1 TiB'],
  ['Windowing', 'Wayland'],
];
const DESKTOP = 'GNOME 50';
const NOTCHFOLK = RELEASE.linux?.version ?? RELEASE.version;

export function DesktopAboutSystem({onClose}: {onClose: () => void}) {
  const [copyStatus, setCopyStatus] = useState('');

  async function copyDetails() {
    const lines = DETAILS.map(([name, value]) => `${name}: ${value}`);
    try {
      await navigator.clipboard.writeText([
        'NotchFolk Desktop (Web demo)', ...lines, `Desktop: ${DESKTOP}`, `NotchFolk: ${NOTCHFOLK}`,
      ].join('\n'));
      setCopyStatus('Details copied');
    } catch {
      setCopyStatus('Could not copy details');
    }
  }

  return (
    <div className="desktop-about-layer">
      <section className="desktop-about" role="dialog" aria-label="About This System" onKeyDown={event => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}>
        <button type="button" className="desktop-about-close" aria-label="Close About This System" autoFocus onClick={onClose} />
        <img className="desktop-about-device" src={asset('/pictures/about-desktop.png')} alt="" width={720} height={582} />
        <h3>NotchFolk Desktop</h3>
        <p>Web demo · {DESKTOP} · NotchFolk {NOTCHFOLK}</p>
        <dl>
          {DETAILS.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
        </dl>
        <button type="button" className="desktop-about-copy" onClick={copyDetails}>{copyStatus || 'Copy Details'}</button>
        <span className="sr-only" role="status">{copyStatus}</span>
        <p>© 2026 Galyarder Labs</p>
      </section>
    </div>
  );
}
