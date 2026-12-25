// The assistant's character, ported from Notchfolk (gnome-extension/src/bot.js) to a 2D canvas: a softly lit
// body in one of several shapes, eyes on a ball inside it that look, blink and react.
// Shapes and expressions after bloub (MIT, © 2026 Jérémy Perret, github.com/jeremy-prt/bloub); the object shapes
// (botMascots.ts) after open-bot-avatar (MIT, © 2026 Dominik Scholz, github.com/DominikScholz/open-bot-avatar).

import {MASCOTS} from './botMascots';
import type {RGB} from './glow';

/** Each shape is this many points round its outline, from its right, clockwise (as Notchfolk's). */
const SAMPLES = 128;
const ANGLES = Array.from({length: SAMPLES}, (_, i) => (i / SAMPLES) * 2 * Math.PI);
const COS = ANGLES.map(Math.cos);
const SIN = ANGLES.map(Math.sin);

export const CLASSIC_GLOW: RGB[] = [[0.56, 0.4, 1], [0.27, 0.56, 1], [0.22, 0.84, 0.96]];

const normalize = (radii: number[], peak = 1) => {
  const most = Math.max(...radii);
  return Float64Array.from(radii, r => (r * peak) / most);
};

function unionOfCircles(circles: {x: number; y: number; r: number}[]) {
  return ANGLES.map((_, i) => Math.max(0, ...circles.map(({x, y, r}) => {
    const b = COS[i] * x + SIN[i] * y;
    const disc = b * b - (x * x + y * y - r * r);
    return disc < 0 ? 0 : b + Math.sqrt(disc);
  })));
}

function fromPolygon(points: number[][]) {
  return ANGLES.map((_, k) => {
    let best = 0;
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[(i + 1) % points.length];
      const ex = bx - ax, ey = by - ay;
      const den = COS[k] * ey - SIN[k] * ex;
      if (Math.abs(den) < 1e-9)
        continue;
      const t = (ax * ey - ay * ex) / den;
      const u = (ax * SIN[k] - ay * COS[k]) / den;
      if (t > best && u >= 0 && u <= 1)
        best = t;
    }
    return best;
  });
}

function hullOfCircles(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number) {
  const base = Math.atan2(y2 - y1, x2 - x1);
  const spread = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / (Math.hypot(x2 - x1, y2 - y1) || 1e-6))));
  const points: number[][] = [];
  for (let i = 0; i <= 48; i++) {
    const a = base + spread + ((2 * Math.PI - 2 * spread) * i) / 48;
    points.push([x1 + Math.cos(a) * r1, y1 + Math.sin(a) * r1]);
  }
  for (let i = 0; i <= 48; i++) {
    const a = base - spread + (2 * spread * i) / 48;
    points.push([x2 + Math.cos(a) * r2, y2 + Math.sin(a) * r2]);
  }
  return points;
}

function roundedPolygon(sides: number, radius: number, round: number, turn = 0) {
  const points: number[][] = [];
  for (let i = 0; i < sides; i++) {
    const a = turn + (i / sides) * 2 * Math.PI;
    const [cx, cy] = [Math.cos(a) * (radius - round), Math.sin(a) * (radius - round)];
    const from = a - Math.PI / sides, to = a + Math.PI / sides;
    for (let k = 0; k <= 10; k++) {
      const b = from + ((to - from) * k) / 10;
      points.push([cx + Math.cos(b) * round, cy + Math.sin(b) * round]);
    }
  }
  return points;
}

function ghost() {
  const points: number[][] = [];
  for (let i = 0; i <= 32; i++) {
    const a = Math.PI + (Math.PI * i) / 32;
    points.push([Math.cos(a), -0.08 + Math.sin(a)]);
  }
  for (let i = 0; i <= 48; i++) {
    const u = i / 48;
    points.push([1 - 2 * u, 0.74 + 0.17 * Math.abs(Math.sin(3 * Math.PI * u))]);
  }
  return points;
}

const outlineOf = (radii: ArrayLike<number>) =>
  Float64Array.from({length: 2 * SAMPLES}, (_, i) => radii[i >> 1] * (i % 2 ? SIN : COS)[i >> 1]);

type Fit = {x: number; y: number; size: number};
type Part = {color: string; paths: number[][]};
type Shape = {label: string; outline: Float64Array; eyes: Fit; natural?: {face: string; parts: Part[]}};

/** The round shapes; `eyes`: where the eyes sit (in body radii) and how big, so they stay on the body. */
const ROUND = {
  circle: {label: 'Circle', radii: new Float64Array(SAMPLES).fill(1)},
  pebble: {label: 'Pebble', eyes: {y: -0.03, size: 0.94}, radii: normalize(ANGLES.map(a => 1 + 0.075 * Math.cos(2 * a + 0.5) + 0.035 * Math.cos(3 * a + 2.1)), 1.02)},
  squircle: {label: 'Squircle', radii: normalize(ANGLES.map((_, i) => (Math.abs(COS[i]) ** 4.2 + Math.abs(SIN[i]) ** 4.2) ** (-1 / 4.2)), 1.1)},
  capsule: {label: 'Capsule', eyes: {size: 0.95}, radii: normalize(fromPolygon(hullOfCircles(-0.42, 0, 0.62, 0.42, 0, 0.62)), 1.08)},
  cloud: {label: 'Cloud', eyes: {y: 0.15, size: 0.9}, radii: normalize(unionOfCircles([{x: -0.44, y: 0.2, r: 0.54}, {x: 0.46, y: 0.2, r: 0.5},
    {x: 0.02, y: 0.3, r: 0.6}, {x: -0.24, y: -0.3, r: 0.48}, {x: 0.3, y: -0.24, r: 0.44}]), 1.06)},
  hexagon: {label: 'Hexagon', eyes: {size: 0.95}, radii: normalize(fromPolygon(roundedPolygon(6, 1.04, 0.26)), 1.04)},
  drop: {label: 'Drop', eyes: {y: 0.28, size: 0.68}, radii: normalize(fromPolygon(hullOfCircles(0, 0.28, 0.66, 0, -0.96, 0.05)), 1.06)},
  ghost: {label: 'Ghost', eyes: {y: 0.02, size: 0.9}, radii: normalize(fromPolygon(ghost()), 1.04)},
} as const;

export type ShapeName = keyof typeof ROUND | keyof typeof MASCOTS;
const fit = (eyes: Partial<Fit>): Fit => ({x: eyes.x ?? 0, y: eyes.y ?? 0, size: eyes.size ?? 1});
/** The shapes to pick from, in order: the round ones, then the objects (each with its own colours, `natural`). */
export const SHAPES = Object.fromEntries([
  ...Object.entries(ROUND).map(([name, {label, radii, ...rest}]) =>
    [name, {label, outline: outlineOf(radii), eyes: fit('eyes' in rest ? rest.eyes : {})}]),
  ...Object.entries(MASCOTS).map(([name, {label, outline, eyes, natural}]) =>
    [name, {label, outline: Float64Array.from(outline), eyes: fit(eyes), natural}]),
]) as Record<ShapeName, Shape>;

const hex = (value: string): RGB => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16) / 255) as unknown as RGB;
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i] - v) * t) as unknown as RGB;
const luminance = ([r, g, b]: RGB) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

export const COLORS = {
  cloud: {label: 'Cloud', body: '#f5f5f8', glow: CLASSIC_GLOW as (RGB | string)[]},
  ink: {label: 'Ink', body: '#2a2a33', glow: ['#7f8cff', '#b9c2ff', '#5fb4ff']},
  peach: {label: 'Peach', body: '#ffb48f', glow: ['#ff7a59', '#ffb36b', '#ff8fa3']},
  coral: {label: 'Coral', body: '#ff6f61', glow: ['#ff4d6d', '#ff7a45', '#ffb347']},
  amber: {label: 'Amber', body: '#ffc94a', glow: ['#ff9f0a', '#ffd60a', '#ff7a2f']},
  mint: {label: 'Mint', body: '#63e2ad', glow: ['#30d158', '#5fe0c0', '#b4f05a']},
  teal: {label: 'Teal', body: '#2fc6b8', glow: ['#30c8d8', '#30d1a0', '#4f9dff']},
  sky: {label: 'Sky', body: '#5eaaff', glow: ['#4f7dff', '#3fb6ff', '#6fe3ff']},
  lavender: {label: 'Lavender', body: '#ab8eff', glow: ['#8f66ff', '#c77dff', '#5e7bff']},
  rose: {label: 'Rose', body: '#ff80b8', glow: ['#ff5fa2', '#c86bff', '#ff8a7a']},
  graphite: {label: 'Graphite', body: '#8f909c', glow: ['#a0a8c0', '#d6dae6', '#7d8bb0']},
} as const;
export type ColorName = keyof typeof COLORS | 'natural';
/** Each object shape in its own colours (a clay pot, green leaves); a round shape is Cloud. */
export const NATURAL = 'natural';

const rgb = (color: RGB | string): RGB => (typeof color === 'string' ? hex(color) : color);

type Shades = {base: RGB; light: RGB; shade: RGB};
export type Palette = Shades & {eyes: RGB; glow: RGB[]; dark: boolean; parts: (Shades & {paths: number[][]})[] | null;
  partsOf: ShapeName | null};

/** Three glow colours around `base`: its hue and its two neighbours, bright enough to light the edge (as Notchfolk's). */
function glowAround(base: RGB): RGB[] {
  const [r, g, b] = base;
  if (Math.max(r, g, b) - Math.min(r, g, b) < 0.08)
    return CLASSIC_GLOW;
  const turn = (degrees: number): RGB => {
    const a = (degrees * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), k = (1 - c) / 3, q = Math.sqrt(1 / 3) * s;
    const m = [[c + k, k - q, k + q], [k + q, c + k, k - q], [k - q, k + q, c + k]];
    const out = m.map(row => row[0] * r + row[1] * g + row[2] * b);
    const top = Math.max(...out, 1e-3);
    return out.map(v => Math.max(0, Math.min(1, 0.25 + (0.75 * v) / top))) as unknown as RGB;
  };
  return [turn(-28), turn(0), turn(30)];
}

/** A body colour's lit and shaded sides: light from the top left, a shade that keeps the colour. */
function shades(base: RGB): Shades {
  const dark = luminance(base) < 0.42;
  return {
    base,
    light: mix(base, [1, 1, 1], dark ? 0.22 : 0.55),
    shade: base.every(v => v > 0.9) ? [0.74, 0.76, 0.84] : mix(base, [0, 0, 0.04], dark ? 0.35 : 0.3),
  };
}

/** How the bot looks in `color`; with Natural, `shape`'s own colours. */
export function paletteFor(color: ColorName = 'cloud', shape: ShapeName = 'circle'): Palette {
  const natural = color === NATURAL ? SHAPES[shape]?.natural : undefined;
  const preset = color === NATURAL ? COLORS.cloud : COLORS[color] ?? COLORS.cloud;
  const base = hex(natural ? natural.face : preset.body);
  const dark = luminance(base) < 0.42;
  return {
    ...shades(base),
    eyes: dark ? [0.96, 0.96, 0.98] : [0.07, 0.07, 0.09],
    glow: natural ? glowAround(base) : (preset.glow as readonly (RGB | string)[]).map(rgb),
    dark,
    parts: natural ? natural.parts.map(({color: part, paths}) => ({...shades(hex(part)), paths})) : null,
    partsOf: natural ? shape : null,
  };
}

type Eye = {w: number; h: number; tilt: number; open: number; curve: number};
type Expression = {yaw: number; pitch: number; roll: number; split: number; eyes: Eye[]};
const pair = (w: number, h: number, tilt = 0, open = 1, curve = 0): Eye[] => [{w, h, tilt, open, curve}, {w, h, tilt: -tilt, open, curve}];
const EXPRESSIONS: Record<string, Expression> = {
  attentive: {yaw: 3, pitch: 4, roll: 0, split: 16, eyes: pair(0.22, 0.44)},
  surprised: {yaw: 0, pitch: -2, roll: 0, split: 17.5, eyes: pair(0.32, 0.5)},
  curious: {yaw: 8, pitch: -5, roll: -5, split: 16, eyes: pair(0.22, 0.42)},
  happy: {yaw: 2, pitch: 7, roll: 0, split: 17, eyes: pair(0.3, 0.27, 0, 1, 1)},
  joy: {yaw: 0, pitch: 8, roll: 0, split: 17.5, eyes: pair(0.34, 0.3, 0, 1, 1)},
  focused: {yaw: 0, pitch: -4, roll: 0, split: 15.5, eyes: pair(0.23, 0.42, 0, 0.64)},
  confused: {yaw: -6, pitch: 2, roll: 7, split: 16, eyes: [{w: 0.22, h: 0.44, tilt: 0, open: 1, curve: 0}, {w: 0.22, h: 0.44, tilt: 0, open: 0.66, curve: 0}]},
  sad: {yaw: 2, pitch: -9, roll: 0, split: 15.5, eyes: pair(0.22, 0.42, 0, 0.6)},
  sleepy: {yaw: 3, pitch: -7, roll: -2, split: 16, eyes: pair(0.22, 0.42, 0, 0.4)},
};
const copyExpression = ({eyes, ...turn}: Expression): Expression => ({...turn, eyes: eyes.map(eye => ({...eye}))});
const TURN_KEYS = ['yaw', 'pitch', 'roll', 'split'] as const;
const EYE_KEYS = ['w', 'h', 'tilt', 'open', 'curve'] as const;

type Turn = {yaw: number; pitch: number; roll: number; split: number; lift: number; squash: number};
type Gesture = {length: number; move: (t: number, out: Turn) => void};
const GESTURES: Record<string, Gesture> = {
  nod: {length: 0.7, move: (t, out) => { out.pitch -= 11 * Math.sin((t * 2 * Math.PI) / 0.34) * (1 - t / 0.7); }},
  shake: {length: 0.62, move: (t, out) => { out.yaw += 14 * Math.sin((t * 2 * Math.PI) / 0.24) * (1 - t / 0.62); }},
  hop: {length: 0.6, move: (t, out) => {
    const up = Math.max(0, Math.sin((Math.PI * t) / 0.36));
    out.lift += t < 0.36 ? up : 0;
    out.squash += t >= 0.36 ? 0.09 * Math.sin((Math.PI * (t - 0.36)) / 0.24) : -0.05 * up;
  }},
};

const HEAD = 15 / 36;
const EYE_BALL = 17.3 / 15;
const EYE_UNIT = 20.3 / 15;
const LOOK_TURN = {yaw: 12, pitch: 10};
const MAX_TURN = {yaw: 20, pitch: 16};
const FORESHORTEN = 0.3;
const EYE_ROLL = 0.4;
const MORPH_RATE = 10;
const PARTS_IN_RATE = 4;
const PARTS_OUT_RATE = 8;
const SHOWN_KEYS = ['light', 'base', 'shade', 'eyes'] as const;
const BLINK_S = 0.18;
const BLINK_CLOSING = 0.45;
const SMILE_S = 1.6;
const SURPRISE_S = 0.9;
const SLEEPY_S = 8;
const SACCADE = {stiffness: 420, damping: 25};
const GAZE_STEP = 1 / 120;
const READ_S = 2.4;
const RAD = Math.PI / 180;
const clamp = (value: number, limit = 1) => Math.max(-limit, Math.min(limit, value));
const easeOutBack = (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;

function rotate(u: Float64Array, v: Float64Array, angle: number) {
  const c = Math.cos(angle), s = Math.sin(angle);
  for (let i = 0; i < 3; i++) {
    const x = u[i], y = v[i];
    u[i] = x * c + y * s;
    v[i] = y * c - x * s;
  }
}

const css = (c: ArrayLike<number>, a = 1) =>
  `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;

export type BotForm = 'listening' | 'typing' | 'thinking' | 'searching' | 'asking' | 'running' | 'reply' | 'success' | 'confused' | 'error';

export class Bot {
  time = 0;
  level = 0;
  private _palette: Palette;
  /** The body's and eyes' colours as drawn: they move to a new palette's as a new shape does. */
  private _shown = {light: new Float64Array(3), base: new Float64Array(3), shade: new Float64Array(3), eyes: new Float64Array(3)};
  private _leaving: Palette | null = null;
  private _partsOut = 0;
  private _partsIn = 1;
  private _shape: ShapeName;
  private _outline: Float64Array;
  private _goalOutline: Float64Array;
  private _fit: Fit;
  private _goalFit: Fit;
  private _points = new Float64Array(2 * SAMPLES);
  private _head = {forward: new Float64Array(3), across: new Float64Array(3), up: new Float64Array(3)};
  private _places = [0, 1].map(() => ({at: new Float64Array(3), across: new Float64Array(3)}));
  private _turn: Turn = {yaw: 0, pitch: 0, roll: 0, split: 0, lift: 0, squash: 0};
  private _form: BotForm = 'listening';
  private _formAt = 0;
  private _last = 0;
  private _gaze = {x: 0, y: 0, vx: 0, vy: 0};
  private _glance = {x: 0, y: 0};
  private _jitter = {x: 0, y: 0, next: 0};
  private _nextGlance = 0;
  private _lookAt = -10;
  private _blinkAt = -1;
  private _nextBlink = 1.2;
  private _surpriseAt = -SURPRISE_S;
  private _gesture: Gesture | null = null;
  private _gestureAt = 0;
  private _expression: Expression = copyExpression(EXPRESSIONS.attentive);
  private _targetOut = {x: 0, y: 0};
  private _expressionName: string | null = null;

  constructor({shape = 'circle', palette = paletteFor()}: {shape?: ShapeName; palette?: Palette} = {}) {
    this._palette = palette;
    for (const key of SHOWN_KEYS)
      this._shown[key].set(palette[key]);
    const {outline, eyes} = SHAPES[shape] ?? SHAPES.circle;
    this._shape = SHAPES[shape] ? shape : 'circle';
    this._outline = Float64Array.from(outline);
    this._goalOutline = outline;
    this._fit = eyes;
    this._goalFit = eyes;
  }

  /** Its colours; the body's and the eyes' move to a new one's, its own colours' parts fade out and in. */
  get palette() {
    return this._palette;
  }

  set palette(palette: Palette) {
    const before = this._palette;
    this._palette = palette;
    if (Boolean(before.parts) === Boolean(palette.parts) && before.partsOf === palette.partsOf)
      return;
    if (before.parts && before.partsOf === this._shape && this._partsIn > 0) {
      this._leaving = before;
      this._partsOut = this._partsIn;
    }
    this._partsIn = 0;
  }

  get form() {
    return this._form;
  }

  private _reading(time: number) {
    const since = time - this._formAt;
    return this._form === 'reply' && since > SMILE_S && since < SMILE_S + READ_S;
  }

  setShape(shape: ShapeName) {
    const {outline, eyes} = SHAPES[shape] ?? SHAPES.circle;
    if (outline === this._goalOutline)
      return;
    this._goalOutline = outline;
    this._goalFit = eyes;
    this._shape = SHAPES[shape] ? shape : 'circle';
    this._partsIn = 0;
    this.blink();
  }

  /** Forces an expression (for showing several looks side by side); null goes back to the form's. */
  setExpression(name: string | null) {
    this._expressionName = name;
  }

  setForm(form: BotForm) {
    if (form === this._form)
      return;
    this._form = form;
    this._formAt = this.time;
    this.blink();
    if (form === 'success')
      this.gesture('hop');
  }

  gesture(name: keyof typeof GESTURES) {
    this._gesture = GESTURES[name] ?? null;
    this._gestureAt = this.time;
  }

  blink() {
    if (this.time - this._blinkAt > BLINK_S)
      this._blinkAt = this.time;
  }

  step(time: number, look: {x: number; y: number} | null, level = 0) {
    const dt = Math.min(0.1, Math.max(0, time - this._last));
    this._last = this.time = time;
    this.level = level;
    if (look)
      this._lookAt = time;
    const target = look ?? this._target(time);
    if (time >= this._jitter.next) {
      this._jitter.x = (Math.random() * 2 - 1) * 0.05;
      this._jitter.y = (Math.random() * 2 - 1) * 0.04;
      this._jitter.next = time + 0.35 + Math.random() * 0.6;
    }
    // The gaze spring is stiff: in one step longer than ~0.08 s it overshoots further each time and
    // flies off to infinity, which a slow or throttled page reaches. Small steps keep it stable.
    const gaze = this._gaze;
    for (let left = dt; left > 0; left -= GAZE_STEP) {
      const h = Math.min(left, GAZE_STEP);
      gaze.vx += ((target.x + this._jitter.x - gaze.x) * SACCADE.stiffness - gaze.vx * SACCADE.damping) * h;
      gaze.vy += ((target.y + this._jitter.y - gaze.y) * SACCADE.stiffness - gaze.vy * SACCADE.damping) * h;
      gaze.x += gaze.vx * h;
      gaze.y += gaze.vy * h;
    }

    const goal = EXPRESSIONS[this._expressionName ?? this._expressionAt(time)];
    const morph = 1 - Math.exp(-dt * MORPH_RATE);
    const shape = this._expression;
    for (const key of TURN_KEYS)
      shape[key] += (goal[key] - shape[key]) * morph;
    for (let index = 0; index < 2; index++) {
      for (const key of EYE_KEYS)
        shape.eyes[index][key] += (goal.eyes[index][key] - shape.eyes[index][key]) * morph;
    }
    if (this._fit !== this._goalFit) {
      for (let i = 0; i < 2 * SAMPLES; i++)
        this._outline[i] += (this._goalOutline[i] - this._outline[i]) * morph;
      const {x, y, size} = this._fit, goalFit = this._goalFit;
      this._fit = {x: x + (goalFit.x - x) * morph, y: y + (goalFit.y - y) * morph, size: size + (goalFit.size - size) * morph};
      if (Math.abs(this._fit.x - goalFit.x) + Math.abs(this._fit.y - goalFit.y) + Math.abs(this._fit.size - goalFit.size) < 1e-3 &&
          this._outline.every((value, i) => Math.abs(value - this._goalOutline[i]) < 1e-3)) {
        this._outline.set(this._goalOutline);
        this._fit = goalFit;
      }
    } else if (this._partsIn < 1) {
      this._partsIn = Math.min(1, this._partsIn + dt * PARTS_IN_RATE);
    }
    if (this._leaving) {
      this._partsOut = Math.max(0, this._partsOut - dt * PARTS_OUT_RATE);
      if (this._partsOut === 0)
        this._leaving = null;
    }
    for (const key of SHOWN_KEYS) {
      const shown = this._shown[key], goalColor = this._palette[key];
      for (let i = 0; i < 3; i++)
        shown[i] += (goalColor[i] - shown[i]) * morph;
    }
    if (time >= this._nextBlink) {
      this._blinkAt = time;
      const sleepy = shape.eyes[0].open < 0.7;
      this._nextBlink = time + (sleepy ? 3.5 + Math.random() * 3 : Math.random() < 0.18 ? 0.26 : 1.9 + Math.random() * 2.7);
    }
    if (this._gesture && time - this._gestureAt > this._gesture.length)
      this._gesture = null;
  }

  private _expressionAt(time: number) {
    const since = time - this._formAt;
    const idle = time - Math.max(this._formAt, this._lookAt) > SLEEPY_S;
    switch (this._form) {
    case 'listening':
      return time - this._surpriseAt < SURPRISE_S ? 'surprised' : idle ? 'sleepy' : 'attentive';
    case 'thinking':
    case 'searching':
      return 'curious';
    case 'running':
      return 'focused';
    case 'success':
      return since < SMILE_S ? 'joy' : 'attentive';
    case 'reply':
      return since < SMILE_S ? 'happy' : 'attentive';
    case 'confused':
      return 'confused';
    case 'error':
      return 'sad';
    default:
      return 'attentive';
    }
  }

  private _set(x: number, y: number) {
    this._targetOut.x = x;
    this._targetOut.y = y;
    return this._targetOut;
  }

  private _target(time: number) {
    const out = this._glance;
    switch (this._form) {
    case 'thinking':
      return this._set(0.3 * Math.sin(time * 1.3), -0.15);
    case 'searching':
      return this._set(0.9 * Math.sin(time * 2.2), 0.15 + 0.1 * Math.sin(time * 0.7));
    case 'asking':
      return this._set(Math.sin(time * 0.5) > 0.85 ? 0 : 0.55, Math.sin(time * 0.5) > 0.85 ? 0 : 0.55);
    case 'running':
      return this._set(0.25 * Math.sin(time * 0.9), 0.35);
    case 'error':
      return this._set(0.15 * Math.sin(time * 0.8), 0.1);
    case 'confused':
      return this._set(0.12 * Math.sin(time * 1.6), 0);
    }
    if (this._reading(time)) {
      const at = ((time - this._formAt - SMILE_S) / READ_S) * 2;
      const line = Math.min(1, Math.floor(at));
      const along = at - Math.floor(at);
      return this._set(-0.2 + 0.85 * Math.min(1, along / 0.8), 0.18 + 0.22 * line);
    }
    if (time >= this._nextGlance) {
      out.x = (Math.random() * 2 - 1) * 0.8;
      out.y = (Math.random() * 2 - 1) * 0.5;
      this._nextGlance = time + 1 + Math.random() * 2.2;
    }
    return out;
  }

  /** Draws it `size` pixels square at the context's origin (its top left). */
  paint(cr: CanvasRenderingContext2D, size: number) {
    const radius = size * HEAD;
    const since = this.time - this._formAt;
    const pop = easeOutBack(Math.min(1, since / 0.3));
    const {x: gx, y: gy} = this._gaze;
    const turn = this._turn;
    const shape = this._expression;
    const t = this.time * 2 * Math.PI;
    turn.lift = 0;
    turn.squash = 0;
    turn.yaw = shape.yaw + gx * LOOK_TURN.yaw + 2.2 * Math.sin(t / 11.3 + 0.4) + 0.7 * Math.sin(t / 3.7 + 2.1);
    turn.pitch = shape.pitch - gy * LOOK_TURN.pitch + 1.7 * Math.sin(t / 9.1 + 1.3) + 0.5 * Math.sin(t / 4.3 + 0.7);
    turn.roll = shape.roll + 0.9 * Math.sin(t / 13.7 + 3.2);
    turn.split = shape.split;
    if (this._gesture)
      this._gesture.move(this.time - this._gestureAt, turn);
    turn.yaw = clamp(turn.yaw, MAX_TURN.yaw);
    turn.pitch = clamp(turn.pitch, MAX_TURN.pitch);

    const voice = this._form === 'listening' ? this.level : 0;
    const breath = 0.006 * Math.sin(t / 3.4);
    const stretch = 1 + breath + 0.05 * voice - turn.squash;
    const widen = 1 - 0.5 * (stretch - 1);
    const scale = (0.88 + 0.12 * pop) * (1 + 0.03 * voice);

    cr.save();
    cr.translate(size / 2 + gx * radius * 0.087, size / 2 + gy * radius * 0.067 - turn.lift * radius * 0.16);
    cr.scale(scale * widen, scale * stretch);
    this._paintBody(cr, radius);
    this._paintEyes(cr, radius, turn);
    cr.restore();
  }

  private _trace(cr: CanvasRenderingContext2D, radius: number) {
    const p = this._points;
    for (let i = 0; i < 2 * SAMPLES; i++)
      p[i] = radius * this._outline[i];
    cr.beginPath();
    cr.moveTo(p[0], p[1]);
    for (let i = 0; i < SAMPLES; i++) {
      const a = 2 * ((i + SAMPLES - 1) % SAMPLES), b = 2 * i, c = 2 * ((i + 1) % SAMPLES), d = 2 * ((i + 2) % SAMPLES);
      cr.bezierCurveTo(p[b] + (p[c] - p[a]) / 6, p[b + 1] + (p[c + 1] - p[a + 1]) / 6,
        p[c] - (p[d] - p[b]) / 6, p[c + 1] - (p[d + 1] - p[b + 1]) / 6, p[c], p[c + 1]);
    }
    cr.closePath();
  }

  private _paintBody(cr: CanvasRenderingContext2D, radius: number) {
    const {glow, dark} = this._palette;
    const {light, base, shade} = this._shown;
    this._trace(cr, radius);
    const body = cr.createRadialGradient(-0.38 * radius, -0.42 * radius, 0, -0.1 * radius, -0.1 * radius, 1.35 * radius);
    body.addColorStop(0, css(light));
    body.addColorStop(0.45, css(base));
    body.addColorStop(1, css(shade));
    cr.fillStyle = body;
    cr.fill();
    cr.save();
    cr.clip();
    this._paintParts(cr, radius);
    const caught = cr.createLinearGradient(0, 0.35 * radius, 0, 1.15 * radius);
    caught.addColorStop(0, css(glow[1], 0));
    caught.addColorStop(1, css(glow[1], dark ? 0.55 : 0.32));
    cr.fillStyle = caught;
    cr.fillRect(-2 * radius, -2 * radius, 4 * radius, 4 * radius);
    const glint = cr.createRadialGradient(-0.42 * radius, -0.5 * radius, 0, -0.42 * radius, -0.5 * radius, 0.42 * radius);
    glint.addColorStop(0, `rgba(255,255,255,${dark ? 0.32 : 0.6})`);
    glint.addColorStop(1, 'rgba(255,255,255,0)');
    cr.fillStyle = glint;
    cr.fillRect(-2 * radius, -2 * radius, 4 * radius, 4 * radius);
    cr.restore();
    this._trace(cr, radius);
    cr.lineWidth = Math.max(0.8, radius / 15);
    const rim = cr.createLinearGradient(0, -radius, 0, radius);
    rim.addColorStop(0, `rgba(255,255,255,${dark ? 0.35 : 0.5})`);
    rim.addColorStop(0.5, `rgba(255,255,255,${dark ? 0.08 : 0})`);
    rim.addColorStop(1, css(glow[1], dark ? 0.6 : 0.25));
    cr.strokeStyle = rim;
    cr.stroke();
  }

  /** Its own colours' other parts (Natural), over the body and within it, lit as it is. */
  private _paintParts(cr: CanvasRenderingContext2D, radius: number) {
    if (this._leaving?.parts)
      this._paintPartsOf(cr, radius, this._leaving.parts, this._partsOut);
    const {parts, partsOf} = this._palette;
    if (parts && partsOf === this._shape)
      this._paintPartsOf(cr, radius, parts, this._partsIn);
  }

  private _paintPartsOf(cr: CanvasRenderingContext2D, radius: number, parts: NonNullable<Palette['parts']>, alpha: number) {
    if (alpha <= 0)
      return;
    for (const {light, base, shade, paths} of parts) {
      cr.beginPath();
      for (const path of paths) {
        cr.moveTo(radius * path[0], radius * path[1]);
        for (let i = 2; i < path.length; i += 2)
          cr.lineTo(radius * path[i], radius * path[i + 1]);
        cr.closePath();
      }
      const lit = cr.createRadialGradient(-0.38 * radius, -0.42 * radius, 0, -0.1 * radius, -0.1 * radius, 1.35 * radius);
      lit.addColorStop(0, css(light, alpha));
      lit.addColorStop(0.45, css(base, alpha));
      lit.addColorStop(1, css(shade, alpha));
      cr.fillStyle = lit;
      cr.fill();
    }
  }

  private _paintEyes(cr: CanvasRenderingContext2D, radius: number, turn: Turn) {
    const {forward, across, up} = this._head;
    forward.fill(0);
    across.fill(0);
    up.fill(0);
    forward[2] = across[0] = up[1] = 1;
    rotate(forward, across, turn.yaw * RAD);
    rotate(up, forward, turn.pitch * RAD);
    rotate(across, up, turn.roll * RAD);
    const ball = radius * EYE_BALL * this._fit.size;
    const across0 = radius * this._fit.x, shift = radius * this._fit.y;
    for (let index = 0; index < 2; index++) {
      const place = this._places[index];
      place.at.set(forward);
      place.across.set(across);
      rotate(place.at, place.across, turn.split * (index ? 1 : -1) * RAD);
      this._eye(cr, radius, place.at[0] * ball + across0, place.at[1] * ball + shift, place.across, up, this._expression.eyes[index]);
    }
  }

  private _eye(cr: CanvasRenderingContext2D, radius: number, x: number, y: number, across: Float64Array, up: Float64Array, eye: Eye) {
    const unit = radius * EYE_UNIT * this._fit.size;
    const since = this.time - this._blinkAt;
    const length = eye.open < 0.7 ? 2 * BLINK_S : BLINK_S;
    let lid = 1;
    if (since >= 0 && since < length) {
      const at = since / length;
      lid = at < BLINK_CLOSING ? 1 - at / BLINK_CLOSING : (at - BLINK_CLOSING) / (1 - BLINK_CLOSING);
    }
    const listening = this._form === 'listening' ? 1 + 0.28 * this.level : 1;
    const w = unit * eye.w;
    const h = unit * eye.h * listening * (0.08 + 0.92 * lid);
    const angle = Math.atan2(across[1], across[0]);
    const color = css(this._shown.eyes);
    cr.save();
    cr.translate(x, y);
    cr.rotate(angle * EYE_ROLL);
    const across1 = Math.hypot(across[0], across[1]);
    const up1 = Math.abs(-Math.sin(angle) * up[0] + Math.cos(angle) * up[1]);
    cr.scale(1 - FORESHORTEN * (1 - across1), 1 - FORESHORTEN * (1 - up1));
    cr.rotate(eye.tilt * RAD);
    const open = Math.max(0.12, Math.min(1, eye.open));
    if (open < 0.99) {
      cr.beginPath();
      cr.rect(-w, h / 2 - h * open, 2 * w, h * open + 1);
      cr.clip();
    }
    if (eye.curve < 0.98) {
      const rr = Math.min(w, h) / 2;
      cr.beginPath();
      cr.roundRect(-w / 2, -h / 2, w, h, rr);
      cr.globalAlpha = 1 - Math.max(0, eye.curve);
      cr.fillStyle = color;
      cr.fill();
      cr.globalAlpha = 1;
    }
    if (eye.curve > 0.02) {
      const arc = w / 2;
      cr.strokeStyle = color;
      cr.lineWidth = Math.max(1, w * 0.42);
      cr.lineCap = 'round';
      cr.beginPath();
      cr.arc(0, arc * 0.55 + (1 - lid) * arc * 0.3, arc, Math.PI * 1.18, Math.PI * 1.82);
      cr.globalAlpha = Math.min(1, eye.curve);
      cr.stroke();
      cr.globalAlpha = 1;
    }
    cr.restore();
  }
}
