// A cover's main colour, toned for the lyrics wash (gnome-extension/src/colors.js).

import type {RGB} from './glow';

const SAMPLE_SIZE = 12;
const HUE_SLICES = 12;
const MIN_COLOR_WEIGHT = 1.5;
const cache = new Map<string, Promise<RGB | null>>();

function hue(r: number, g: number, b: number, max: number, chroma: number) {
  let h;
  if (max === r)
    h = ((g - b) / chroma) % 6;
  else if (max === g)
    h = (b - r) / chroma + 2;
  else
    h = (r - g) / chroma + 4;
  return (h * 60 + 360) % 360;
}

function vividColor(pixels: Uint8ClampedArray): RGB | null {
  const groups = Array.from({length: HUE_SLICES + 1}, () => [0, 0, 0, 0]);
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128)
      continue;
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const max = Math.max(r, g, b);
    const chroma = max - Math.min(r, g, b);
    let group = HUE_SLICES, weight = 0.05;
    if (chroma > 24 && max > 40) {
      group = Math.floor((hue(r, g, b, max, chroma) / 360) * HUE_SLICES) % HUE_SLICES;
      weight = (chroma / 255) * (0.4 + (0.6 * max) / 255);
    }
    const sums = groups[group];
    sums[0] += r * weight;
    sums[1] += g * weight;
    sums[2] += b * weight;
    sums[3] += weight;
  }
  const around = (index: number) => [-1, 0, 1].reduce((total, step) => total + groups[(index + step + HUE_SLICES) % HUE_SLICES][3], 0);
  let best = HUE_SLICES;
  for (let index = 0; index < HUE_SLICES; index++) {
    if (groups[index][3] > 0 && (best === HUE_SLICES || around(index) > around(best)))
      best = index;
  }
  if (best !== HUE_SLICES && groups[best][3] < MIN_COLOR_WEIGHT)
    best = HUE_SLICES;
  const [r, g, b, total] = groups[best];
  if (!total)
    return null;
  const color = [r / total, g / total, b / total];
  const peak = Math.max(...color, 1);
  const saturation = (peak - Math.min(...color)) / peak;
  const brightness = 0.35 + 0.45 * Math.min(1, saturation * 2);
  return color.map(channel => ((channel / peak) * brightness)) as unknown as RGB;
}

export function coverColor(src: string): Promise<RGB | null> {
  let found = cache.get(src);
  if (!found) {
    found = new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = SAMPLE_SIZE;
        const cr = canvas.getContext('2d', {willReadFrequently: true})!;
        cr.drawImage(img, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
        resolve(vividColor(cr.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data));
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
    cache.set(src, found);
  }
  return found;
}
