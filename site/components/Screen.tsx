'use client';

// A screen with Notchfolk on it. Its desktop is drawn at a fixed size and scaled to fit, so the island keeps its real
// proportions; a narrow window gets a desktop its own width at 1:1, so the island reflows readable instead of shrinking.

import {useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {asset} from '@/lib/asset';
import {useNotchfolkApi} from './island/store';
import {Icon} from './island/widgets';

export type Wallpaper = 'night' | 'dawn' | 'deep' | 'moon';

const WALLPAPERS: Wallpaper[] = ['night', 'dawn', 'deep', 'moon'];

const NARROW = {below: 640};

export function Screen({wallpaper, width = 1160, height = 580, narrowHeight = 584, children}: {
  wallpaper: Wallpaper; width?: number; height?: number; narrowHeight?: number; children: ReactNode;
}) {
  const api = useNotchfolkApi();
  const outer = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({width, height, scale: 1});

  useLayoutEffect(() => {
    const el = outer.current!;
    const measure = () => {
      const room = el.clientWidth, narrow = room < NARROW.below;
      const design = narrow ? room : width;
      api.getState().set({narrow, room: design});
      setFit({width: design, height: narrow ? narrowHeight : height, scale: room / design});
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [api, width, height, narrowHeight]);

  return (
    <div className="screen">
      <div ref={outer} className="relative overflow-hidden rounded-[clamp(10px,1.4vw,16px)]" style={{height: fit.height * fit.scale}}>
        <div className="absolute left-0 top-0 origin-top-left" style={{width: fit.width, height: fit.height, transform: `scale(${fit.scale})`}}>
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
    <div aria-hidden className="screen-topbar absolute inset-x-0 top-0 flex h-8 items-center justify-between bg-gradient-to-b from-black/45 to-transparent px-4 text-white">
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
