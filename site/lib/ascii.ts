// Small moving pictures set in type. Each says how light a point is (0 is empty, 1 full, over 1 lit by the lamp) at a
// moment, in seconds: y runs from -1 at the top to 1 at the foot, x at least 1.35 either way, further on a wide card.

export type Art = (x: number, y: number, t: number) => number;

const TAU = Math.PI * 2;
const LIT = 1.2;
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const fract = (v: number) => v - Math.floor(v);
/** Math.hypot, several times faster: these run for every point of every frame. */
const far = (x: number, y: number) => Math.sqrt(x * x + y * y);
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
/** How far a point is from a box with half-sizes w and h, corners rounded by r: below 0 inside. */
const box = (x: number, y: number, w: number, h: number, r = 0.08) => {
  const dx = Math.abs(x) - w + r, dy = Math.abs(y) - h + r;
  return far(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
};
/** How far a point is from the line between two others. */
const line = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
  return far(x - ax - dx * k, y - ay - dy * k);
};
/** A ball lit from the upper left, at x and y from its middle. */
const ball = (x: number, y: number, r: number) => {
  const nx = x / r, ny = y / r, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  return clamp(0.16 + 0.95 * Math.max(0, -0.5 * nx - 0.55 * ny + 0.67 * nz));
};

/** A record on its player, the needle down. */
const record: Art = (x, y, t) => {
  if (far(x - 1.14, y + 0.78) < 0.17)
    return 0.95;
  if (line(x, y, 1.14, -0.78, 1.08, 0.18) < 0.055 || line(x, y, 1.08, 0.18, 0.72, 0.52) < 0.055)
    return 0.85;
  if (line(x, y, 0.74, 0.5, 0.6, 0.64) < 0.1)
    return 1;
  const px = x + 0.16, r = far(px, y), a = Math.atan2(y, px);
  if (r > 0.96 || r < 0.07)
    return 0;
  if (r < 0.34)
    return Math.cos(a - t * 2.4) > 0.86 && r > 0.16 ? 0.5 : LIT;
  // Light fans out over the grooves; the gaps between songs stay dark.
  if (r < 0.4 || Math.abs(r - 0.6) < 0.025 || Math.abs(r - 0.78) < 0.025)
    return 0.08;
  return 0.24 + 0.7 * Math.max(0, Math.cos(2 * (a + 0.85))) ** 3;
};

/** A singer's microphone, with notes rising from it. */
const microphone: Art = (x, y, t) => {
  const sway = 0.05 * Math.sin(t * 2.4), px = x + 0.28, py = y + 0.02;
  const c = Math.cos(0.72 + sway), s = Math.sin(0.72 + sway), u = px * c + py * s, v = py * c - px * s;
  const head = far(u, v + 0.44);
  if (head < 0.43)
    // The grille, woven over a lit ball.
    return ball(u * c - (v + 0.44) * s, u * s + (v + 0.44) * c, 0.43) * (fract((u + v) * 5.5) < 0.24 || fract((u - v) * 5.5) < 0.24 ? 0.5 : 1);
  if (v > -0.12 && v < 0.02 && Math.abs(u) < 0.36)
    return LIT;
  if (v >= 0.02 && v < 1.3 && Math.abs(u) < 0.29 - 0.12 * v)
    return u < -0.08 ? 0.95 : u < 0.08 ? 0.62 : 0.34;
  for (let i = 0; i < 2; i++) {
    const k = fract(t / 3.4 + i / 2), nx = x - 0.62 - 0.4 * i - 0.08 * Math.sin(k * 7), ny = y - 0.55 + 1.35 * k, tone = Math.min(1, 5 * k, 5 * (1 - k));
    if (((nx / 0.15) ** 2 + ((ny + 0.1 * nx) / 0.11) ** 2 < 1) || (Math.abs(nx - 0.12) < 0.035 && ny < 0 && ny > -0.52)
      || (nx > 0.1 && nx < 0.32 && Math.abs(ny + 0.5 - (nx - 0.1) * 0.7) < 0.07))
      return tone;
  }
  return 0;
};

/** Four-pointed stars, cut like stones: each point has a light side and a dark one. */
const sparkle: Art = (x, y, t) => {
  const star = (px: number, py: number, s: number) => {
    const u = (x - px) / s, v = (y - py) / s;
    if (Math.abs(u) + Math.abs(v) >= 1 || Math.abs(u) ** 0.6 + Math.abs(v) ** 0.6 >= 1)
      return 0;
    const side = Math.abs(u) > Math.abs(v) ? v * Math.sign(u) : -u * Math.sign(v);
    return side > 0 ? 0.98 : 0.52;
  };
  const beat = Math.sin(t * 1.7);
  return star(-0.26, 0.08, 0.98 + 0.05 * beat) || (star(0.88, -0.56, 0.44 - 0.1 * beat) && LIT) || star(0.84, 0.62, 0.32 + 0.09 * beat);
};

const bell: Art = (x, y, t) => {
  // It rings, swings out, and rests before it rings again.
  const go = fract(t / 3.4) * 3.4, loud = Math.exp(-go * 1.5), a = 0.4 * loud * Math.sin(go * 11);
  const c = Math.cos(a), s = Math.sin(a), px = x * c + (y + 0.86) * s, py = (y + 0.86) * c - x * s - 0.86;
  const knob = far(px, py + 0.8);
  if (knob < 0.15)
    return 0.95;
  const wide = py < -0.18 ? 0.46 * Math.sqrt(Math.max(0, 1 - ((py + 0.18) / 0.5) ** 2)) : 0.46 + 0.1 * (py + 0.18) + 0.28 * clamp((py - 0.08) / 0.34) ** 2;
  if (py > -0.68 && py < 0.42 && Math.abs(px) < wide) {
    const k = px / wide;
    return k < -0.72 ? 0.66 : k < -0.2 ? 1 : k < 0.3 ? 0.68 : 0.4;
  }
  if (py >= 0.42 && py < 0.58 && Math.abs(px) < 0.84)
    return px < 0 ? 0.95 : 0.6;
  if (far(px + 1.3 * a, py - 0.72) < 0.17 && py > 0.6)
    return LIT;
  for (let i = 0; i < 2; i++) {
    const r = far(x, y + 0.05) - 1 - i * 0.22;
    if (loud > 0.16 + i * 0.14 && Math.abs(r) < 0.045 && Math.abs(y + 0.05) < 0.42 + i * 0.1)
      return 0.45 + 0.5 * loud;
  }
  return 0;
};

/** A stopwatch, its time running down. */
const timer: Art = (x, y, t) => {
  if (box(x, y + 0.87, 0.2, 0.09, 0.03) < 0)
    return 0.95;
  if (Math.abs(x) < 0.08 && y > -0.8 && y < -0.6)
    return 0.6;
  if (line(x, y, 0.6, -0.56, 0.68, -0.64) < 0.09)
    return 0.8;
  const py = y - 0.13, r = far(x, py), left = 1 - fract(t / 12 + 0.02), a = fract(Math.atan2(x, -py) / TAU);
  if (r > 0.83)
    return 0;
  if (r > 0.69)
    return ball(x, py, 1.1) * 0.6 + 0.4;
  if (r < 0.09 || line(x, py, 0, 0, 0.6 * Math.sin(left * TAU), -0.6 * Math.cos(left * TAU)) < 0.05)
    return LIT;
  if (r > 0.56 && Math.abs(fract(a * 12 + 0.5) - 0.5) < 0.12)
    return 0.7;
  return r < 0.56 && a < left ? 0.42 : 0.07;
};

const LINES = [2.25, 1.75, 2.05];
/** A list, ticked off a line at a time. */
const ticks: Art = (x, y, t) => {
  const go = fract(t / 7) * 7, i = clamp(Math.round(y / 0.66 + 1), 0, 2), px = x + 0.98, py = y + 0.66 - i * 0.66;
  const done = smooth((go - 0.6 - i * 1.4) * 3) * (1 - smooth((go - 6.4) * 3));
  if (px > 0.48)
    return Math.abs(py) < 0.09 && px < LINES[i] ? 0.95 - 0.68 * clamp(done * 3 - (px - 0.48)) : 0;
  if (done > 0 && Math.min(line(px, py, -0.13, 0, -0.03, 0.12), done > 0.4 ? line(px, py, -0.03, 0.12, -0.03 + 0.27 * done, 0.12 - 0.34 * done) : 9) < 0.06)
    return LIT;
  const edge = box(px, py, 0.27, 0.25, 0.07);
  return edge > 0 ? 0 : edge > -0.075 ? 0.85 - 0.4 * done : 0.03;
};

const calendar: Art = (x, y, t) => {
  if (Math.abs(Math.abs(x) - 0.52) < 0.07 && y > -0.98 && y < -0.6)
    return 1;
  if (box(x, y - 0.08, 1.06, 0.86, 0.1) > 0)
    return 0;
  if (y < -0.42)
    return Math.abs(Math.abs(x) - 0.52) < 0.15 && y < -0.52 ? 0.12 : 0.72;
  const cx = (x + 0.98) / 0.28, cy = (y + 0.36) / 0.31, day = Math.floor(cy) * 7 + Math.floor(cx), today = 3 + (Math.floor(t * 1.1) % 22);
  if (cx < 0 || cx > 7 || cy < 0 || cy > 4)
    return 0.05;
  if (day === today)
    return LIT;
  return fract(cx) < 0.26 || fract(cx) > 0.74 || fract(cy) < 0.28 || fract(cy) > 0.72 ? 0.05 : day < today ? 0.3 : 0.75;
};

/** A clipboard, what is copied landing on it a line at a time. */
const clipboard: Art = (x, y, t) => {
  if (box(x, y + 0.76, 0.3, 0.13, 0.06) < 0 || far(x, y + 0.86) < 0.13)
    return far(x, y + 0.86) < 0.05 ? 0 : 1;
  if (box(x, y - 0.1, 0.82, 0.86, 0.1) > 0)
    return 0;
  if (box(x, y - 0.12, 0.66, 0.7, 0.04) > 0)
    return x < 0 ? 0.5 : 0.36;
  const row = Math.floor((y + 0.42) / 0.26), go = fract(t / 6) * 6;
  if (row < 0 || row > 3 || fract((y + 0.42) / 0.26) > 0.5)
    return 0.04;
  const long = [0.98, 0.66, 0.86, 0.44][row], said = clamp((go - row * 0.8) * 1.6) * long, at = x + 0.5;
  return at > 0 && at < said ? (go < 4.4 && said < long && at > said - 0.16 ? LIT : 0.92) : 0.04;
};

/** A sheet dropping into a tray. */
const tray: Art = (x, y, t) => {
  const go = fract(t / 3), fall = Math.min(1, go * 1.9), dy = -1.5 + 1.42 * fall * fall + (fall === 1 ? 0.1 * Math.sin((go - 0.526) * 30) * Math.exp(-(go - 0.526) * 12) : 0);
  const inside = y > 0.12 && y < 0.92, front = inside && Math.abs(x) < 1.02 + 0.1 * (0.92 - y) && (y > 0.5 || Math.abs(x) > 0.92);
  if (front)
    return Math.abs(x) < 0.34 && y > 0.5 && y < 0.62 ? 0.1 : y > 0.5 ? (x < 0 ? 0.62 : 0.46) : 0.8;
  const px = x, py = y - dy + 0.06, d = box(px, py, 0.46, 0.6, 0.04);
  if (d < 0 && y < 0.5 && px - py < 0.8) {
    if (px - py > 0.6)
      return 0.4;
    return py > -0.3 && Math.abs(px) < 0.3 && fract((py + 0.3) / 0.22) < 0.42 ? 0.35 : 0.97;
  }
  return inside && Math.abs(x) < 0.92 ? 0.06 : 0;
};

/** Headphones, sounding. */
const headphones: Art = (x, y, t) => {
  const py = y + 0.02, r = far(x, py), ax = Math.abs(x);
  if (box(ax - 0.76, y - 0.42, 0.17, 0.4, 0.12) < 0)
    return x < 0 ? 0.98 : 0.62;
  if (box(ax - 0.53, y - 0.42, 0.09, 0.32, 0.08) < 0)
    return 0.32;
  if (py < 0.1 && r > 0.68 && r < 0.86)
    return x < -0.2 ? 0.95 : x < 0.35 ? 0.72 : 0.5;
  // What is playing, between the two.
  const col = Math.floor((x + 0.36) / 0.18), within = fract((x + 0.36) / 0.18);
  if (col >= 0 && col < 4 && within > 0.2 && within < 0.85)
    return Math.abs(y - 0.4) < 0.1 + 0.3 * Math.abs(Math.sin(t * (2.1 + col * 0.45) + col * 1.7)) ? LIT : 0;
  return 0;
};

const gauge: Art = (x, y, t) => {
  const py = 0.6 - y, r = far(x, py), a = 1 - Math.atan2(py, x) / Math.PI;
  // It fills up, holds, and starts again with a new day.
  const go = fract(t / 8), level = 0.78 * smooth(go * 1.8) * (1 - smooth((go - 0.92) * 12.5));
  const n = Math.PI * (1 - level), nx = Math.cos(n), ny = Math.sin(n);
  if (r < 0.15 || line(x, py, 0, 0, 0.74 * nx, 0.74 * ny) < 0.055)
    return LIT;
  if (py < -0.08)
    return 0;
  if (r > 0.9 && r < 1.24)
    return py < 0 || fract(a * 10) < 0.1 ? 0 : a < level ? 0.5 + 0.55 * a : 0.16;
  return r > 0.76 && r < 0.84 && py > 0 && Math.abs(fract(a * 10 + 0.45) - 0.5) < 0.1 ? 0.5 : 0;
};

/** A week of days, on the line they stand on. */
const bars: Art = (x, y, t) => {
  if (y > 0.84 && y < 0.95)
    return Math.abs(x) < 1.28 ? 0.6 : 0;
  const col = Math.floor((x + 1.225) / 0.35), within = fract((x + 1.225) / 0.35);
  if (col < 0 || col > 6 || within < 0.14 || within > 0.86 || y > 0.84)
    return 0;
  const tall = [0.52, 0.78, 0.44, 0.95, 0.66, 0.3, 0.4][col] * smooth(fract(t / 9) * 9 - col * 0.22) * (1 - smooth(fract(t / 9) * 9 - 8)), up = (0.8 - y) / 1.7;
  return up < tall ? (col === 3 ? LIT : within < 0.5 ? 0.95 : 0.55) : 0;
};

/** The palm's leaves on either side: how far out each reaches, and how far down (or up, below 0) it bows. */
const LEFT = [[-0.46, 0.1], [-0.34, -0.22]], RIGHT = [[0.46, 0.12], [0.36, -0.2]];
/** A house on the isle at night: its window lit, its fire going, the sea along the shore. */
const house: Art = (x, y, t) => {
  const px = x - 0.1;
  if (Math.abs(px + 0.16) < 0.13 && y > 0.32 && y < 0.7 || (box(px - 0.3, y - 0.3, 0.16, 0.13, 0.02) < 0 && Math.abs(px - 0.3) > 0.025))
    return px < 0 ? 0.12 : LIT;
  if (Math.abs(px) < 0.6 && y > -0.02 && y < 0.7)
    return px < -0.42 ? 0.6 : 0.86;
  if (y > -0.66 && y < 0.04 && Math.abs(px) < (y + 0.72) * 1.08)
    return px < 0 ? 0.56 : 0.38;
  if (Math.abs(px - 0.42) < 0.09 && y > -0.66 && y < -0.1)
    return 0.8;
  if (y < -0.5 && px > 0.2)
    for (let i = 0; i < 3; i++) {
      const k = fract(t / 5 + i / 3);
      if (far(px - 0.44 - 0.5 * k * k - 0.05 * Math.sin(t + i * 2), y + 0.72 + 0.4 * k) < 0.07 + 0.13 * k)
        return 0.5 * (1 - k);
    }
  // A palm leaning in the wind.
  const tx = x + 1.32;
  if (tx > -0.4 && tx < 0.85 && y > -0.75 && y < 0.72) {
    if (y > -0.36 && Math.abs(tx - 0.22 * ((0.72 - y) / 1.1) ** 2) < 0.045)
      return 0.5;
    const fx = tx - 0.22 - 0.05 * Math.sin(t * 1.3), fy = y + 0.36;
    if (Math.abs(fx) < 0.05 && fy < 0 && fy > -0.34)
      return 0.75;
    for (const leaf of fx < 0 ? LEFT : RIGHT) {
      const k = fx / leaf[0];
      if (k < 1 && Math.abs(fy - leaf[1] * Math.sin(k * 2.2) - 0.24 * k * k) < 0.084 - 0.06 * k)
        return 0.75;
    }
  }
  const shore = 0.7 + 0.1 * (Math.abs(x) / 1.9) ** 4;
  if (y > shore && y < 0.84 && Math.abs(x) < 1.95)
    return 0.32;
  if (y >= 0.84)
    return Math.sin(x * 5 + t * 1.1 + 1.5 * Math.sin(y * 18)) > 0.25 ? 0.42 : 0.14;
  if (y > 0.3 || Math.abs(x) < 1.05 || fract(x * 9) > 0.34 || fract((y + 1) * 9) > 0.5)
    return 0;
  const star = Math.sin(Math.floor(x * 9) * 91.7 + Math.floor((y + 1) * 9) * 47.3) * 4375.5;
  return fract(star) > 0.972 ? 0.5 + 0.45 * Math.sin(t * 2 + star) : 0;
};

/** The last minute of a processor, moving along. */
const graph: Art = (x, y, t) => {
  const at = (px: number) => {
    const s = px * 1.7 + t * 0.9;
    return 0.12 + 0.2 * Math.sin(s) + 0.13 * Math.sin(s * 2.3 + 1) - 0.75 * Math.exp(-(((fract(s / 5.2) - 0.5) * 13) ** 2));
  };
  const line0 = at(x), slope = Math.abs(at(x + 0.05) - line0) * 20, d = y - line0;
  if (y > 0.9)
    return y < 0.98 ? 0.5 : 0;
  if (Math.abs(d) < 0.055 * Math.sqrt(1 + slope * slope))
    return line0 < -0.36 ? LIT : 1;
  if (d > 0)
    return 0.38 * (1 - 0.65 * d) * (fract(x * 1.7 + t * 0.9) < 0.06 ? 1.5 : 1);
  return 0;
};

const lock: Art = (x, y, t) => {
  const open = 0.26 * smooth(Math.sin(t * 0.9 - 1.2) * 3 - 1), py = y + 0.24 + open;
  if (box(x, y - 0.38, 0.72, 0.52, 0.1) < 0) {
    if (far(x, y - 0.3) < 0.13 || (Math.abs(x) < 0.06 && y > 0.3 && y < 0.62))
      return open > 0.05 ? 0.06 : LIT;
    return x < -0.5 ? 0.7 : x < 0.08 ? 0.97 : x < 0.46 ? 0.68 : 0.42;
  }
  const r = py < 0 ? far(x, py) : Math.abs(x);
  return y < -0.1 && r > 0.36 && r < 0.56 && (py < 0 || x < 0 || py < 0.2) ? (x < 0 ? 0.85 : 0.5) : 0;
};

/** A command waiting, and Run being pressed under it. */
const run: Art = (x, y, t) => {
  const go = fract(t / 5) * 5, press = smooth((go - 2) * 7) * (1 - smooth((go - 2.4) * 7)), ran = go > 2.3 && go < 4.7;
  if (Math.abs(y + 0.55) < 0.36 && Math.abs(x) < 1.3) {
    if (box(x, y + 0.55, 1.28, 0.34, 0.1) > -0.07)
      return 0.5;
    const px = x + 0.98, py = y + 0.55;
    if (Math.min(line(px, py, -0.1, -0.14, 0.03, 0), line(px, py, 0.03, 0, -0.1, 0.14)) < 0.05)
      return LIT;
    return Math.abs(py) < 0.06 && px > 0.26 && px < 1.75 && fract(px * 1.9) > 0.2 ? 0.8 : 0.03;
  }
  const s = 1 - 0.1 * press, d = box(x / s, (y - 0.42) / s, 0.86, 0.38, 0.38);
  if (d > 0)
    return 0;
  const px = x / s + 0.06, py = (y - 0.42) / s;
  if (ran ? Math.min(line(px, py, -0.14, 0.02, -0.02, 0.15), line(px, py, -0.02, 0.15, 0.26, -0.16)) < 0.06 : px > -0.13 && px < 0.24 && Math.abs(py) < 0.2 * (1 - (px + 0.13) / 0.37))
    return 0.03;
  return ran ? LIT : d > -0.1 ? 1 : 0.8;
};

/** Code, being written. */
const code: Art = (x, y, t) => {
  const tag = Math.min(line(x, y, -0.72, -0.52, -1.2, 0), line(x, y, -1.2, 0, -0.72, 0.52));
  const end = Math.min(line(x, y, 0.72, -0.52, 1.2, 0), line(x, y, 1.2, 0, 0.72, 0.52));
  if (tag < 0.115)
    return y < 0 ? 0.98 : 0.7;
  if (end < 0.115)
    return y < 0 ? 0.7 : 0.45;
  const far = 0.66 * clamp(fract(t / 4) * 5) * 2 - 0.66, ly = -x * 2.7;
  return Math.abs(y - ly) < 0.34 && Math.abs(y) < 0.68 && -y < far ? LIT : 0;
};


/** Sun behind a rain cloud: Bogor weather. */
const weather: Art = (x, y, t) => {
  if (far(x - 0.55, y + 0.48) < 0.34) return LIT;
  const cloud = Math.min(far(x + 0.35, y + 0.05) - 0.42, far(x - 0.15, y + 0.18) - 0.5, box(x, y - 0.12, 0.85, 0.3, 0.28));
  if (cloud < 0) return 0.82;
  for (let i = 0; i < 4; i++) {
    const rx = -0.62 + i * 0.42, fall = fract(t / 1.6 + i * 0.27);
    if (line(x, y, rx, 0.32 + fall * 0.42, rx - 0.09, 0.52 + fall * 0.42) < 0.045) return 0.95;
  }
  return 0;
};
/** A sun arc over a crescent: prayer times. */
const prayer: Art = (x, y, t) => {
  const arc = Math.abs(far(x, y - 0.72) - 1.18);
  if (arc < 0.045 && y < 0.72) return 0.75;
  const a = Math.PI * (0.78 - 0.1 * Math.sin(t * 0.7));
  if (far(x - 1.18 * Math.cos(a), y - 0.72 + 1.18 * Math.sin(a)) < 0.17) return LIT;
  const moon = far(x, y - 0.28) < 0.42 && far(x - 0.2, y - 0.38) > 0.36;
  return moon ? 0.95 : 0;
};
/** A droplet filling up. */
const droplet: Art = (x, y, t) => {
  const body = Math.min(far(x, y - 0.28) - 0.52, line(x, y, -0.4, 0.02, 0, -0.85), line(x, y, 0.4, 0.02, 0, -0.85));
  if (body > 0.02) return 0;
  const level = 0.42 - 0.16 * (0.5 + 0.5 * Math.sin(t * 1.3));
  return y > level ? LIT : 0.45;
};
/** A bowl with steam: calories logged. */
const bowl: Art = (x, y, t) => {
  for (let i = -1; i <= 1; i++) {
    const sx = i * 0.42 + 0.08 * Math.sin(t * 2 + i * 2);
    if (line(x, y, sx, -0.78, sx + 0.1 * Math.sin(t * 3 + i), -0.3) < 0.04) return 0.8;
  }
  if (box(x, y - 0.02, 0.95, 0.07, 0.06) < 0) return 1;
  const shell = far(x, (y - 0.02) * 1.55);
  return shell < 0.98 && y > 0 ? (shell > 0.82 ? 0.9 : 0.55) : 0;
};
/** A camera with a blinking record dot. */
const camera: Art = (x, y, t) => {
  if (far(x - 0.72, y + 0.42) < 0.09) return fract(t / 1.4) < 0.6 ? LIT : 0.25;
  if (far(x, y - 0.08) < 0.34) return far(x, y - 0.08) < 0.17 ? LIT : 0.35;
  if (box(x, y - 0.08, 0.95, 0.62, 0.16) < 0) return box(x, y - 0.08, 0.95, 0.62, 0.16) > -0.09 ? 0.95 : 0.5;
  return box(x - 0.45, y + 0.78, 0.3, 0.14, 0.06) < 0 ? 0.8 : 0;
};
/** Router nodes exchanging packets: MCP. */
const router: Art = (x, y, t) => {
  const nodes: [number, number][] = [[-0.85, -0.45], [0.85, -0.45], [0, 0.55], [-0.85, 0.55], [0.85, 0.55]];
  for (const [nx, ny] of nodes) if (far(x - nx, y - ny) < 0.16) return LIT;
  const links: [number, number, number, number][] = [[-0.85, -0.45, 0, 0.55], [0.85, -0.45, 0, 0.55], [-0.85, 0.55, 0, 0.55], [0.85, 0.55, 0, 0.55], [-0.85, -0.45, 0.85, -0.45]];
  for (const [ax, ay, bx, by] of links) {
    if (line(x, y, ax, ay, bx, by) < 0.035) {
      const k = fract(t / 2.2 + ax);
      return far(x - (ax + (bx - ax) * k), y - (ay + (by - ay) * k)) < 0.09 ? LIT : 0.45;
    }
  }
  return 0;
};
/** A heartbeat trace: vitals. */
const pulse: Art = (x, y, t) => {
  const phase = fract(x / 1.6 - t / 3);
  const wave = phase < 0.42 ? 0 : phase < 0.5 ? -(phase - 0.42) * 7 : phase < 0.58 ? 0.62 - (phase - 0.5) * 9 : phase < 0.66 ? -0.1 + (phase - 0.58) * 1.4 : 0;
  return Math.abs(y - wave) < 0.055 && Math.abs(x) < 1.25 ? LIT : 0;
};
/** A terminal prompt. */
const terminal: Art = (x, y, t) => {
  if (box(x, y, 1.05, 0.72, 0.14) > 0) return 0;
  if (box(x, y, 1.05, 0.72, 0.14) > -0.08) return 0.9;
  if (Math.min(line(x, y, -0.72, -0.34, -0.42, -0.08), line(x, y, -0.42, -0.08, -0.72, 0.18)) < 0.06) return LIT;
  if (box(x - 0.25, y - 0.18, 0.42, 0.045, 0.04) < 0) return fract(t / 1.2) < 0.65 ? 1 : 0.2;
  return box(x + 0.1, y - 0.48, 0.75, 0.04, 0.04) < 0 ? 0.4 : 0.08;
};
/** A phone with the shelf on it. */
const phone: Art = (x, y, t) => {
  if (box(x, y, 0.46, 0.86, 0.14) > 0) return 0;
  if (box(x, y, 0.46, 0.86, 0.14) > -0.07) return 0.95;
  if (far(x, y - 0.62) < 0.06) return 0.8;
  const row = Math.floor((y + 0.62) / 0.34);
  return Math.abs(x) < 0.3 && y > -0.62 && y < 0.42 && fract((y + 0.62) / 0.34) < 0.62
    ? (row === Math.floor(fract(t / 3.6) * 3) ? LIT : 0.5) : 0.1;
};
/** App tiles, one lit: app usage. */
const apps: Art = (x, y, t) => {
  const col = Math.floor((x + 0.99) / 0.66), row = Math.floor((y + 0.99) / 0.66);
  if (col < 0 || col > 2 || row < 0 || row > 2) return 0;
  const cx = -0.66 + col * 0.66, cy = -0.66 + row * 0.66;
  if (box(x - cx, y - cy, 0.27, 0.27, 0.1) > 0) return 0;
  return row * 3 + col === Math.floor(fract(t / 4.5) * 9) ? LIT : 0.45 + 0.08 * ((row + col) % 3);
};


/** Four desktop widgets in their grid, the clock's hand turning. */
const widgets: Art = (x, y, t) => {
  const cells: [number, number][] = [[-0.52, -0.48], [0.52, -0.48], [-0.52, 0.48], [0.52, 0.48]];
  for (let i = 0; i < 4; i++) {
    const [cx, cy] = cells[i], d = box(x - cx, y - cy, 0.46, 0.42, 0.14);
    if (d < 0) {
      if (i === 2) {
        const a = t * 0.8 - Math.PI / 2;
        if (line(x, y, cx, cy, cx + 0.3 * Math.cos(a), cy + 0.3 * Math.sin(a)) < 0.05) return LIT;
        return far(x - cx, y - cy) < 0.34 ? 0.55 : 0.3;
      }
      if (Math.abs(y - cy + 0.22) < 0.05 && Math.abs(x - cx) < 0.3) return LIT;
      return 0.35 + 0.3 * clamp(1 - (y - cy + 0.42) / 0.84);
    }
    if (d < 0.04) return 0.8;
  }
  return 0;
};

/** A menu bar across the top, menus dropping from it. */
const menubar: Art = (x, y, t) => {
  if (Math.abs(y + 0.82) < 0.13 && Math.abs(x) < 1.25) {
    const slot = Math.floor((x + 1.25) / 0.42);
    return Math.abs(fract((x + 1.25) / 0.42) - 0.5) < 0.32 && Math.abs(y + 0.82) < 0.05 ? LIT : 0.45;
  }
  const open = Math.floor(t / 2.4) % 3, mx = -0.83 + open * 0.42;
  if (box(x - mx, y - 0.05, 0.34, 0.58, 0.08) < 0) {
    const row = Math.floor((y + 0.55) / 0.24);
    return Math.abs(fract((y + 0.55) / 0.24) - 0.5) < 0.3 && Math.abs(x - mx) < 0.24 ? (row === 1 ? LIT : 0.75) : 0.32;
  }
  return 0;
};

/** A glass dock, icons swelling under a travelling pointer. */
const dock: Art = (x, y, t) => {
  if (box(x, y - 0.45, 1.18, 0.34, 0.16) < 0 && box(x, y - 0.45, 1.18, 0.34, 0.16) > -0.05) return 0.7;
  const px = 0.95 * Math.sin(t * 0.9);
  for (let i = 0; i < 6; i++) {
    const cx = -0.92 + i * 0.37, lift = Math.max(0, 1 - Math.abs(cx - px) / 0.55);
    const r = 0.13 + 0.09 * lift, cy = 0.45 - 0.16 * lift;
    if (box(x - cx, y - cy, r, r, r * 0.4) < 0) return 0.45 + 0.65 * lift;
  }
  return box(x, y - 0.45, 1.18, 0.34, 0.16) < 0 ? 0.22 : 0;
};

/** Theme swatches and a cursor, the appearance picker. */
const appearance: Art = (x, y, t) => {
  const cx = 0.55 + 0.3 * Math.sin(t * 1.1), cy = 0.35 + 0.25 * Math.cos(t * 1.4);
  if (line(x, y, cx, cy, cx, cy + 0.42) < 0.045 || line(x, y, cx, cy + 0.42, cx + 0.16, cy + 0.3) < 0.045 ||
      line(x, y, cx + 0.16, cy + 0.3, cx + 0.3, cy + 0.3) < 0.045 || line(x, y, cx + 0.3, cy + 0.3, cx, cy) < 0.045)
    return LIT;
  for (let i = 0; i < 3; i++) {
    const sx = -0.85 + i * 0.62, d = box(x - sx, y + 0.25, 0.27, 0.5, 0.1);
    if (d < 0) return y < -0.25 ? 0.85 - i * 0.18 : 0.3 + i * 0.12;
    if (d < 0.04) return 0.75;
  }
  return 0;
};


/** Control Center bubbles: pills and rounds of smoked glass. */
const controlcenter: Art = (x, y, t) => {
  const pills: [number, number, number][] = [[-0.55, -0.55, 0.5], [0.55, -0.55, 0.5], [-0.55, 0.05, 0.5], [0.55, 0.05, 0.5], [0, 0.62, 1.05]];
  for (let i = 0; i < pills.length; i++) {
    const [cx, cy, w] = pills[i], d = box(x - cx, y - cy, w, 0.22, 0.22);
    if (d < 0) {
      const on = Math.floor(t / 1.6) % pills.length === i;
      if (far(x - (cx - w + 0.24), y - cy) < 0.11) return on ? LIT : 0.8;
      return on ? 0.62 : 0.34;
    }
    if (d < 0.035) return 0.75;
  }
  return 0;
};

export const ARTS = {controlcenter, widgets, menubar, dock, appearance, house, record, microphone, sparkle, bell, timer, ticks, calendar, clipboard, tray, headphones, gauge, bars, graph, lock, run, code, weather, prayer, droplet, bowl, camera, router, pulse, terminal, phone, apps};
