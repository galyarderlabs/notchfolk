'use client';

import {useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject} from 'react';

/** A scrolling list as Notchfolk's: no scrollbar, a fade at an end only while there is more past it, and a wheel that
 * moves a sideways one too. */
export function Scroller({axis = 'y', fade = 14, label, style, children, scrollRef}: {
  axis?: 'x' | 'y'; fade?: number; label?: string; style?: CSSProperties; children: ReactNode; scrollRef?: RefObject<HTMLDivElement | null>;
}) {
  const own = useRef<HTMLDivElement>(null);
  const ref = scrollRef ?? own;
  useEffect(() => {
    const el = ref.current!;
    const sync = () => {
      const [at, room] = axis === 'x' ? [el.scrollLeft, el.scrollWidth - el.clientWidth] : [el.scrollTop, el.scrollHeight - el.clientHeight];
      el.toggleAttribute('data-before', at > 1);
      el.toggleAttribute('data-after', at < room - 1);
    };
    // Over the cards the wheel moves them, until they are at that end; then the page scrolls on.
    const wheel = (e: WheelEvent) => {
      if (axis !== 'x' || Math.abs(e.deltaY) <= Math.abs(e.deltaX))
        return;
      const before = el.scrollLeft;
      el.scrollLeft += e.deltaY;
      if (el.scrollLeft !== before)
        e.preventDefault();
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    ro.observe(el.firstElementChild!);
    el.addEventListener('scroll', sync, {passive: true});
    el.addEventListener('wheel', wheel, {passive: false});
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', sync);
      el.removeEventListener('wheel', wheel);
    };
  }, [axis, ref]);
  return (
    <div ref={ref} className={`notchfolk-scroll notchfolk-scroll-${axis}`} aria-label={label} style={{'--fade': `${fade}px`, ...style} as CSSProperties}>
      {children}
    </div>
  );
}

/** The children of a row that changed place since the last render glide there. */
export function useGlide(row: RefObject<HTMLElement | null>, order: string) {
  const places = useRef(new Map<Element, number>());
  useLayoutEffect(() => {
    const next = new Map<Element, number>();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const child of row.current?.children ?? []) {
      const x = (child as HTMLElement).offsetLeft, was = places.current.get(child);
      next.set(child, x);
      if (was !== undefined && was !== x && !still)
        child.animate([{translate: `${was - x}px 0`}, {translate: '0 0'}], {duration: 260, easing: 'cubic-bezier(0.33, 1, 0.68, 1)'});
    }
    places.current = next;
  }, [row, order]);
}
