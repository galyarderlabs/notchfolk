'use client';

// A screen with Notchfolk on it. Its desktop is drawn at a fixed size and scaled to fit, so the island keeps its real
// proportions at every window width: on a phone it is the same desktop island, only smaller — same tabs, same
// header, same pages, no phone layout of its own. A framed screen (the demo) sits inside the page's margins;
// the rest run edge to edge on a phone. `narrowHeight` is the design height on a narrow window, taller than
// the desktop's so the scaled frame keeps a landscape shape instead of flattening.

import {useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {asset} from '@/lib/asset';
import {useNotchfolk, useNotchfolkApi} from './island/store';
import {Icon} from './island/widgets';

export type Wallpaper = 'night' | 'dawn' | 'deep' | 'moon';

const WALLPAPERS: Wallpaper[] = ['night', 'dawn', 'deep', 'moon'];

const NARROW_BELOW = 640;

export function Screen({wallpaper, width = 1160, height = 580, narrowHeight = 584, framed = false, children}: {
  wallpaper: Wallpaper; width?: number; height?: number; narrowHeight?: number; framed?: boolean; children: ReactNode;
}) {
  const api = useNotchfolkApi();
  const presentation = useNotchfolk(s => s.presentation);
  const outer = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({width, height, scale: 1});

  useLayoutEffect(() => {
    const el = outer.current!;
    const measure = () => {
      const room = el.clientWidth, narrow = room < NARROW_BELOW;
      api.getState().set({narrow: false, framed: false, room: width});
      setFit({width, height: narrow ? narrowHeight : height, scale: room / width});
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [api, width, height, narrowHeight, framed]);

  return (
    <div className={`${framed ? 'screen screen-framed' : 'screen'}${presentation !== 'compact' ? ' screen-open' : ''}`}>
      <div ref={outer} className="relative overflow-hidden rounded-[clamp(10px,1.4vw,16px)]"
        style={{height: fit.height * fit.scale}}>
        <div className="absolute left-0 top-0 origin-top-left"
          style={{width: fit.width, height: fit.height, transform: `scale(${fit.scale})`}}>
          {/* Every wallpaper stays loaded, so changing one is a dissolve and never a flash. */}
          {WALLPAPERS.map(name => (
            <span key={name} aria-hidden className={`wallpaper ${name === wallpaper ? 'on' : ''}`}
              style={{backgroundImage: `url(${asset(`/sea/${name}.png`)})`}} />
          ))}
          <TopBar />
          <div className="absolute inset-x-0 top-0">{children}</div>
        </div>
      </div>
    </div>
  );
}

function TopBar() {
  return (
    <div aria-hidden className="screen-topbar pointer-events-none absolute inset-x-0 top-0 z-[1] flex h-8 items-center justify-between bg-gradient-to-b from-black/45 to-transparent px-4 text-white">
      <span className="flex items-center gap-1.5">
        <span className="h-[7px] w-[22px] rounded-full bg-white" />
        <span className="h-[7px] w-[7px] rounded-full bg-white/50" />
        <span className="h-[7px] w-[7px] rounded-full bg-white/50" />
      </span>
      <span className="flex items-center gap-3">
        <Icon name="notchfolk-wifi-symbolic" size={15} />
        <Icon name="notchfolk-speaker-2-symbolic" size={15} />
        <Icon name="notchfolk-battery-symbolic" size={16} />
      </span>
    </div>
  );
}
