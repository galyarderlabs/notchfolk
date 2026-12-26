'use client';

// A live bot face on a canvas, its eyes following the pointer.

import {useEffect, useRef} from 'react';
import {Bot, paletteFor, type BotForm, type ColorName, type ShapeName} from '@/lib/bot';

// One frame loop for every bot on the page; each draws only while it is on screen.
const painters = new Set<(now: number) => void>();
let ticking = 0;
const tick = (now: number) => {
  painters.forEach(paint => {
    try {
      paint(now);
    } catch (error) {
      console.error('[bot]', error);
    }
  });
  ticking = painters.size ? requestAnimationFrame(tick) : 0;
};
function addPainter(paint: (now: number) => void) {
  painters.add(paint);
  if (!ticking)
    ticking = requestAnimationFrame(tick);
  return () => {
    painters.delete(paint);
  };
}

export function BotCanvas({size, shape = 'circle', color = 'cloud', form = 'listening', expression = null, level = 0, follow = true}: {
  size: number; shape?: ShapeName; color?: ColorName; form?: BotForm; expression?: string | null; level?: number; follow?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const bot = useRef<Bot | null>(null);
  const props = useRef({form, level, follow});
  props.current = {form, level, follow};

  bot.current ??= new Bot({shape, palette: paletteFor(color, shape)});

  // Its colours first: with Natural they are the new shape's own, which come in as it takes the shape.
  useEffect(() => {
    bot.current!.palette = paletteFor(color, shape);
    bot.current!.setShape(shape);
  }, [shape, color]);
  useEffect(() => {
    bot.current!.setForm(form);
  }, [form]);
  useEffect(() => {
    bot.current!.setExpression(expression);
  }, [expression]);

  useEffect(() => {
    const canvas = ref.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const cr = canvas.getContext('2d')!;
    let pointer: {x: number; y: number} | null = null;
    let pointerAt = 0;
    const onMove = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
      pointer = {x: Math.max(-1, Math.min(1, (e.clientX - cx) / 220)), y: Math.max(-1, Math.min(1, (e.clientY - cy) / 180))};
      pointerAt = performance.now();
    };
    window.addEventListener('pointermove', onMove, {passive: true});
    window.addEventListener('pointerdown', onMove, {passive: true});
    const start = performance.now();
    const paint = (now: number) => {
      const b = bot.current!;
      const recent = props.current.follow && pointer && now - pointerAt < 2500 ? pointer : null;
      b.step((now - start) / 1000, recent, props.current.level);
      cr.setTransform(dpr, 0, 0, dpr, 0, 0);
      cr.clearRect(0, 0, size, size);
      b.paint(cr, size);
    };
    let remove: (() => void) | undefined;
    const io = new IntersectionObserver(([entry]) => {
      remove?.();
      remove = entry.isIntersecting ? addPainter(paint) : undefined;
    });
    io.observe(canvas);
    return () => {
      remove?.();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
    };
  }, [size]);

  return <canvas ref={ref} style={{width: size, height: size, display: 'block', flex: 'none', pointerEvents: 'none'}} aria-hidden />;
}
