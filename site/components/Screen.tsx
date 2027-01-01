'use client';

// A screen with Notchfolk on it. Its desktop is drawn at a fixed size and scaled to fit, so the island keeps its real
// proportions at every window width: on a phone it is the same desktop island, only smaller — same tabs, same
// header, same pages, no phone layout of its own. A framed screen (the demo) sits inside the page's margins;
// the rest run edge to edge on a phone. The desktop keeps the same aspect ratio at every size.

import {useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {asset} from '@/lib/asset';
import {useNotchfolk, useNotchfolkApi} from './island/store';
import {DesktopChrome} from './DesktopChrome';
import {DesktopAboutSystem} from './DesktopAboutSystem';

export type Wallpaper = 'night' | 'dawn' | 'deep' | 'moon' | 'coast';

const WALLPAPERS: Wallpaper[] = ['night', 'dawn', 'deep', 'moon', 'coast'];

export const DEMO_SCREEN = {
  wallpaper: 'coast',
  width: 1160,
  height: 652.5,
  framed: true,
} as const;

export function Screen({wallpaper, width = 1160, height = 652.5, framed = false, showWidgets = true, children}: {
  wallpaper: Wallpaper; width?: number; height?: number; framed?: boolean;
  showWidgets?: boolean; children: ReactNode;
}) {
  const api = useNotchfolkApi();
  const presentation = useNotchfolk(s => s.presentation);
  const [brightness, setBrightness] = useState(85);
  const [aboutTrigger, setAboutTrigger] = useState<HTMLButtonElement | null>(null);
  const outer = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({width, height, scale: 1});

  useLayoutEffect(() => {
    const el = outer.current!;
    const measure = () => {
      const room = el.clientWidth;
      api.getState().set({narrow: false, framed: false, room: width});
      setFit({width, height, scale: room / width});
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [api, width, height]);

  return (
    <div className={`${framed ? 'screen screen-framed' : 'screen'}${presentation !== 'compact' ? ' screen-open' : ''}`}>
      <div ref={outer} className="relative overflow-hidden rounded-[clamp(10px,1.4vw,16px)]"
        style={{height: fit.height * fit.scale}}>
        <div className="absolute left-0 top-0 origin-top-left"
          style={{width: fit.width, height: fit.height, transform: `scale(${fit.scale})`}}>
          {/* Every wallpaper stays loaded, so changing one is a dissolve and never a flash. */}
          {WALLPAPERS.map(name => (
            <span key={name} aria-hidden className={`wallpaper ${name === wallpaper ? 'on' : ''}`}
              style={{backgroundImage: `url(${asset(`/sea/${name}.${name === 'coast' ? 'jpg' : 'png'}`)})`, filter: `brightness(${brightness / 85})`}} />
          ))}
          <DesktopChrome compactBar={false} reserveBar={framed} brightness={brightness}
            onBrightness={setBrightness} showWidgets={showWidgets} onAbout={setAboutTrigger} />
          <div className="screen-island pointer-events-none absolute inset-x-0 top-0">{children}</div>
        </div>
        {aboutTrigger && <DesktopAboutSystem onClose={() => {
          setAboutTrigger(null);
          aboutTrigger.focus({preventScroll: true});
        }} />}
      </div>
    </div>
  );
}
