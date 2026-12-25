// The assistant's light (gnome-extension/src/glow.js) on a 2D canvas: light rising from the island's
// edge, brightest along the bottom and gone by the top of the sides, its colours flowing round.

export type RGB = readonly [number, number, number];
export type Box = {left: number; right: number; top: number; radius: number};

const STOPS = 24;

const rgba = (c: readonly number[], a: number) =>
  `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${Math.max(0, Math.min(1, a))})`;

function traceSides(cr: CanvasRenderingContext2D, left: number, right: number, top: number, height: number, r: number) {
  cr.beginPath();
  cr.moveTo(left, top);
  cr.lineTo(left, height - r);
  cr.arc(left + r, height - r, r, Math.PI, Math.PI / 2, true);
  cr.lineTo(right - r, height);
  cr.arc(right - r, height - r, r, Math.PI / 2, 0, true);
  cr.lineTo(right, top);
}

const bump = (x: number, at: number, width: number) => {
  const d = Math.abs((((x - at) % 1) + 1.5) % 1 - 0.5);
  return Math.exp(-(d * d) / (2 * width * width));
};

function flow(cr: CanvasRenderingContext2D, colors: readonly RGB[], left: number, right: number, time: number,
  alpha: number, streaks: number | null = null) {
  const gradient = cr.createLinearGradient(left, 0, right, 0);
  const a = streaks === null ? 0 : (streaks * 0.11) % 1;
  const b = streaks === null ? 0 : 1 - ((streaks * 0.075 + 0.4) % 1);
  for (let i = 0; i <= STOPS; i++) {
    const x = i / STOPS;
    const at = (x + time * 0.12) * colors.length;
    const index = Math.floor(at);
    const mix = at - index;
    const from = colors[((index % colors.length) + colors.length) % colors.length];
    const to = colors[(((index + 1) % colors.length) + colors.length) % colors.length];
    const swell = streaks === null ? 1 : 0.62 + 0.55 * bump(x, a, 0.09) + 0.4 * bump(x, b, 0.13);
    gradient.addColorStop(x, rgba([from[0] + (to[0] - from[0]) * mix, from[1] + (to[1] - from[1]) * mix,
      from[2] + (to[2] - from[2]) * mix], alpha * swell));
  }
  return gradient;
}

let scratch: HTMLCanvasElement | null = null;

/**
 * Paints the rim light into `cr` (already clipped to the island's outline). Drawn into a scratch canvas
 * first so the rising mask can be applied to the light alone, as the extension does with a group.
 */
export function paintRim(cr: CanvasRenderingContext2D, box: Box, height: number, colors: readonly RGB[],
  time: number, level: number, strength: number) {
  if (strength <= 0.001 || height <= 0)
    return;
  const w = cr.canvas.width, h = cr.canvas.height;
  scratch ??= document.createElement('canvas');
  if (scratch.width !== w || scratch.height !== h) {
    scratch.width = w;
    scratch.height = h;
  }
  const g = scratch.getContext('2d')!;
  g.setTransform(cr.getTransform());
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.restore();
  g.globalCompositeOperation = 'lighter';
  const {left, right, top} = box;
  const r = Math.max(0, box.radius);
  const STEPS = 3;
  g.strokeStyle = flow(g, colors, left, right, time, (0.1 + 0.08 * level) * strength);
  for (let i = 0; i < STEPS; i++) {
    g.lineWidth = (22 + 16 * level) * (1 - i / STEPS);
    traceSides(g, left, right, top, height, r);
    g.stroke();
  }
  // A haze along the bottom, deeper as it swells.
  const rise = Math.min(52, Math.max(0, height - top) * 0.5) * (0.75 + 0.5 * level);
  // The haze fades in towards the bottom: drawn in thin bands of rising alpha.
  const bands = 10;
  const hazeFill = flow(g, colors, left, right, time * 0.8 + 2, (0.32 + 0.24 * level) * strength, time);
  g.fillStyle = hazeFill;
  for (let i = 0; i < bands; i++) {
    g.globalAlpha = (i + 0.5) / bands;
    g.fillRect(left - 40, height - rise + (rise * i) / bands, right - left + 80, rise / bands + 0.5);
  }
  g.globalAlpha = 1;
  g.strokeStyle = flow(g, colors, left, right, time * 1.4, (0.46 + 0.3 * level) * strength, time + 3);
  g.lineWidth = 2.5;
  traceSides(g, left, right, top, height, r);
  g.stroke();
  // Rising from the bottom: gone by the top of the sides.
  g.globalCompositeOperation = 'destination-in';
  const mask = g.createLinearGradient(0, top, 0, height);
  mask.addColorStop(0, 'rgba(0,0,0,0)');
  mask.addColorStop(0.55, 'rgba(0,0,0,0.35)');
  mask.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = mask;
  g.fillRect(left - 40, 0, right - left + 80, height + 2);
  g.globalCompositeOperation = 'source-over';
  cr.save();
  cr.setTransform(1, 0, 0, 1, 0, 0);
  cr.drawImage(scratch, 0, 0);
  cr.restore();
}
