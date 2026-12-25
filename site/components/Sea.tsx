'use client';

import {useEffect, useRef} from 'react';
import {startSea} from '@/lib/sea/engine';

/** Night over water in the sea's own tones: there before the sea is drawn, and in its place where it cannot be. */
const STILL = 'linear-gradient(#050a14, #0a1a2e 45%, #0f2a46 73%, #0a1829 73.2%, #04070d)';

/** The sea behind the whole page. */
export function Sea() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => startSea(canvas.current!), []);
  return (
    <div aria-hidden className="sea" style={{background: STILL}}>
      <canvas ref={canvas} style={{visibility: 'hidden'}} />
    </div>
  );
}
