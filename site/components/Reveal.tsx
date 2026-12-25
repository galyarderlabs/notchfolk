'use client';

import type {CSSProperties, ReactNode} from 'react';
import {useSeen} from '@/lib/useSeen';

/** Comes up from a little below as it scrolls into view. */
export function Reveal({children, delay = 0, className = ''}: {children: ReactNode; delay?: number; className?: string}) {
  const [ref, seen] = useSeen();
  return (
    <div ref={ref} className={`rise ${seen ? 'in' : ''} ${className}`} style={{'--delay': `${delay}ms`} as CSSProperties}>
      {children}
    </div>
  );
}
