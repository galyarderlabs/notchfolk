'use client';

import {useEffect, useRef} from 'react';
import {ARTS, type Art} from '@/lib/ascii';
import {FACES, LAMP, NIGHT} from '@/lib/sea/palette';

const RATE = 1000 / 15;
/** One character, in CSS pixels: a finer one where the picture is short, so it keeps its details. */
const BOX = [6, 10], FINE = [5, 8], SHORT = 140;
const INKS = [...NIGHT.slice(3), LAMP];
/** What a character shows when only some of its quarters are inside the picture: top left 1, top right 2, foot left 4, foot right 8. */
const EDGES = ` \`'",|/P.\\|9_bd`;
const GLYPHS = FACES + EDGES;
/** How far a picture reaches either way, in half-heights: a narrower box shows it smaller. */
const REACH = 1.35;

type Drawing = {draw: (seconds: number) => void; last: number};
const drawings = new Set<Drawing>();
/** How many are drawn in one of the screen's frames, so none of those takes long. */
const AT_ONCE = 2;
let frame = 0;

/** One clock for every picture on the page; it stops while none is in view. */
function run(now: number) {
  frame = drawings.size ? requestAnimationFrame(run) : 0;
  let left = AT_ONCE;
  for (const d of [...drawings]) {
    if (now - d.last < RATE)
      continue;
    d.last = now;
    d.draw(now / 1000);
    // Behind the others, for its next turn.
    drawings.delete(d);
    drawings.add(d);
    if (!--left)
      return;
  }
}

/** Every character in every ink, so a frame only copies. */
function setSheet(w: number, h: number) {
  const sheet = document.createElement('canvas');
  sheet.width = w * GLYPHS.length;
  sheet.height = h * INKS.length;
  const cr = sheet.getContext('2d')!;
  cr.font = `600 ${h * 0.95}px ${getComputedStyle(document.documentElement).getPropertyValue('--mono') || 'monospace'}`;
  cr.textAlign = 'center';
  cr.textBaseline = 'middle';
  INKS.forEach((ink, row) => {
    cr.fillStyle = ink;
    [...GLYPHS].forEach((face, i) => cr.fillText(face, (i + 0.5) * w, (row + 0.54) * h));
  });
  return sheet;
}

/** Draws `art` in characters over `canvas`, whatever its size, whenever it is in view. Returns its end. */
function show(canvas: HTMLCanvasElement, art: Art): () => void {
  const cr = canvas.getContext('2d')!;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let sheet: HTMLCanvasElement, w = 0, h = 0, cols = 0, rows = 0, shown = new Int16Array(0);

  const draw = (t: number) => {
    const left = (canvas.width - cols * w) >> 1, top = (canvas.height - rows * h) >> 1;
    const half = Math.min(rows * h, (cols * w) / REACH) / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Each character is looked at in quarters: whole ones say how light it is there, the rest draw the outline.
        let inside = 0, sum = 0, most = 0;
        for (let q = 0; q < 4; q++) {
          const v = art(((c + 0.25 + 0.5 * (q & 1)) * w - (cols * w) / 2) / half, ((r + 0.25 + 0.5 * (q >> 1)) * h - (rows * h) / 2) / half, t);
          if (v <= 0)
            continue;
          inside |= 1 << q;
          sum += v;
          most = Math.max(most, v);
        }
        const tone = inside === 15 ? sum / 4 : most;
        const glyph = inside === 15 ? Math.min(FACES.length - 1, 1 + Math.floor(Math.min(1, tone) * (FACES.length - 1.01))) : inside && FACES.length + inside;
        const ink = tone > 1 ? INKS.length - 1 : Math.min(INKS.length - 2, Math.floor(tone * (INKS.length - 1)));
        const key = glyph && ink * GLYPHS.length + glyph;
        const i = r * cols + c;
        if (shown[i] === key)
          continue;
        shown[i] = key;
        cr.clearRect(left + c * w, top + r * h, w, h);
        if (glyph)
          cr.drawImage(sheet, glyph * w, ink * h, w, h, left + c * w, top + r * h, w, h);
      }
    }
  };
  const fit = () => {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    [w, h] = (canvas.clientHeight < SHORT ? FINE : BOX).map(side => Math.round(side * ratio));
    cols = Math.floor(canvas.width / w);
    rows = Math.floor(canvas.height / h);
    shown = new Int16Array(cols * rows);
    sheet = setSheet(w, h);
    draw(still.matches ? 2.2 : performance.now() / 1000);
  };

  const drawing: Drawing = {draw, last: 0};
  const resize = new ResizeObserver(fit);
  resize.observe(canvas);
  void document.fonts.ready.then(fit);
  const view = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !still.matches) {
      drawings.add(drawing);
      frame ||= requestAnimationFrame(run);
    } else {
      drawings.delete(drawing);
    }
  });
  view.observe(canvas);
  return () => {
    drawings.delete(drawing);
    resize.disconnect();
    view.disconnect();
  };
}

/** One of the small moving pictures, as large as its box. */
export function Ascii({art, className = ''}: {art: keyof typeof ARTS; className?: string}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => show(canvas.current!, ARTS[art]), [art]);
  return <canvas ref={canvas} aria-hidden className={`block w-full ${className}`} />;
}
