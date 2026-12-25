'use client';

import {useEffect, useRef, useState} from 'react';

/** Whether an element has scrolled into view yet; once it has, it stays true. */
export function useSeen<T extends Element = HTMLDivElement>({margin = '0px 0px -12% 0px', threshold = 0}: {margin?: string; threshold?: number} = {}) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el)
      return;
    if (el.getBoundingClientRect().top < window.innerHeight) {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
        setSeen(true);
        io.disconnect();
      }
    }, {rootMargin: margin, threshold});
    io.observe(el);
    return () => io.disconnect();
  }, [margin, threshold]);
  return [ref, seen] as const;
}

/** Whether an element is in view right now. */
export function useInView<T extends Element = HTMLDivElement>(threshold = 0.25) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {threshold});
    io.observe(ref.current!);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, inView] as const;
}
