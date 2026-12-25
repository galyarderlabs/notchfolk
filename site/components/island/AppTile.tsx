import type {ReactNode} from 'react';
import type {AppName} from './data';

// Drawn here, so none is a real app's icon.
const APPS: Record<AppName, {name: string; fill: [string, string]; glyph: ReactNode}> = {
  web: {name: 'Browser', fill: ['#59b4ff', '#1668dc'], glyph: (
    <g fill="none" stroke="#fff" strokeWidth="1.6"><circle cx="12" cy="12" r="6.2" /><path d="M5.8 12h12.4M12 5.8c4 3.6 4 8.8 0 12.400M12 5.800c-4 3.6-4 8.8 0 12.4" /></g>
  )},
  terminal: {name: 'Terminal', fill: ['#4b4b55', '#1d1d23'], glyph: (
    <path d="M7 8.500l3.5 3.500L7 15.500M12.5 16h4.5" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
  )},
  files: {name: 'Files', fill: ['#7cc4ff', '#2f7fe0'], glyph: (
    <path d="M5.5 8.200c0-.8.6-1.4 1.4-1.400h3l1.6 1.800h5.600c.8 0 1.4.6 1.4 1.400v5.800c0 .8-.6 1.4-1.4 1.400H6.900c-.8 0-1.4-.6-1.4-1.400z" fill="#fff" />
  )},
  photos: {name: 'Photos', fill: ['#ffd07a', '#f2683c'], glyph: (
    <><circle cx="15.6" cy="8.7" r="1.9" fill="#fff" /><path d="M5 17l4.6-6.2 3.3 4.2 1.9-2.200L19 17z" fill="#fff" /></>
  )},
  mail: {name: 'Mail', fill: ['#6db8ff', '#1f6fe5'], glyph: (
    <><rect x="5" y="7.3" width="14" height="9.7" rx="1.9" fill="#fff" /><path d="M5.8 8.500l6.2 4.6 6.2-4.6" fill="none" stroke="#2a7bea" strokeWidth="1.5" strokeLinecap="round" /></>
  )},
  chat: {name: 'Messages', fill: ['#6ee58d', '#1fae49'], glyph: (
    <path d="M12 6c4 0 7 2.5 7 5.700s-3 5.7-7 5.700c-.8 0-1.6-.1-2.3-.3L6.4 18.500l.7-2.800C5.8 14.7 5 13.3 5 11.7 5 8.5 8 6 12 6z" fill="#fff" />
  )},
  calendar: {name: 'Calendar', fill: ['#ffffff', '#e4e4ec'], glyph: (
    <><path d="M4.5 5h15v4.200h-15z" fill="#ff453a" /><text x="12" y="18" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1c1c1e">14</text></>
  )},
  update: {name: 'Software', fill: ['#a48bff', '#5a3fe0'], glyph: (
    <path d="M12 6.300v8M8.5 11.300l3.5 3.5 3.5-3.500M7 17.600h10" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
  )},
  notes: {name: 'Notes', fill: ['#ffe27a', '#f5b916'], glyph: (
    <path d="M7 8.500h10M7 12h10M7 15.500h6" fill="none" stroke="#4a3700" strokeWidth="1.7" strokeLinecap="round" />
  )},
};

export const appName = (app: AppName) => APPS[app].name;

export function AppTile({app, size = 20}: {app: AppName; size?: number}) {
  const {name, fill: [top, bottom], glyph} = APPS[app];
  return (
    <span role="img" aria-label={name} style={{flex: 'none', display: 'block', width: size, height: size, borderRadius: size * 0.25,
      background: `linear-gradient(${top}, ${bottom})`, overflow: 'hidden'}}>
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden style={{display: 'block'}}>{glyph}</svg>
    </span>
  );
}
