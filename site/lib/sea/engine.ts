// Draws the sea on a canvas that fills the window, and keeps it in step with the page: the waterline comes up over
// the window as `[data-sea="under"]` scrolls in and falls away again with `[data-sea="out"]`, the view sinks onto the
// water with `[data-sea="foot"]`, and the picture calms down behind every `[data-quiet]`, where words are. The isle's
// letters are as tall as the sky left under each `[data-sky]` allows.

import {DAWN, FACES, LAMP, NIGHT} from './palette';
import {PRINT, SCENE, VERTEX} from './shaders';

/** One cell of the picture and one character, in CSS pixels; finer in a window narrower than NARROW. */
const WIDE = {cell: 3, box: [6, 10]}, FINE = {cell: 2, box: [5, 8]};
const NARROW = 700;
/** The isle's letters: how long they are for their height, and how thick their strokes. */
const LONG = 11.6, STROKE = 0.235;
/** On a narrow window the whole word stands on one line, centred and fitted across the screen: the same
 *  length for its height as on a wide window, drawn at its natural letter proportions, only heavier.
 *  Squeezing it sideways to fit more width crushed the first letter past reading. */
const LONG_NARROW = LONG;
/** The sky over the horizon (HORIZON in SCENE), in windows. */
const SKY = 0.73;
/** How large the moon gets, at most, in windows, and the room it leaves around it, in CSS pixels. */
const MOON = {size: 0.19, room: 22, narrowRoom: 12};
/** What the page's navigation covers at the top, in CSS pixels. */
const NAV = 72;
/** The smallest the isle's letters are drawn, in CSS pixels tall; with less sky than that left, there is only sea.
 *  In pixels, not windows: a tall narrow phone fits the whole word across its width at a small share of its
 *  height, and a share-of-window floor would erase the name there altogether. */
const SMALLEST = 24;
/** Where words are, at most, in one window. */
const QUIETS = 10;
/** How often it is drawn while nothing scrolls, in ms; a computer too slow for one goes on to the next. */
const PACES = [32, 66, Infinity];

/** The same while it scrolls, when frames come late: every one, every other, every third. */
const SCROLLING = [0, 30, 46];
/** How light the first drawing is, and how long until it is all there, in ms. */
const ARRIVAL = {from: 0.45, ms: 600};

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

type Program = {handle: WebGLProgram; use: () => void; at: (name: string) => WebGLUniformLocation | null};

function build(gl: WebGL2RenderingContext, source: string): Program {
  const program = gl.createProgram()!;
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, source]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'at');
  gl.linkProgram(program);
  const found = new Map<string, WebGLUniformLocation | null>();
  return {
    handle: program,
    use: () => gl.useProgram(program),
    at: name => {
      if (!found.has(name))
        found.set(name, gl.getUniformLocation(program, name));
      return found.get(name)!;
    },
  };
}

/** The characters, side by side in white on black. */
function setType(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w * FACES.length;
  canvas.height = h;
  const cr = canvas.getContext('2d')!;
  cr.fillRect(0, 0, canvas.width, h);
  cr.fillStyle = '#fff';
  cr.font = `600 ${h * 0.95}px ${getComputedStyle(document.documentElement).getPropertyValue('--mono') || 'monospace'}`;
  cr.textAlign = 'center';
  cr.textBaseline = 'middle';
  [...FACES].forEach((face, i) => cr.fillText(face, (i + 0.5) * w, h * 0.54));
  return canvas;
}

/** NOTCHFOLK in plain strokes, white on black, after the lighthouse: the wide drawing in the top half,
 *  and under it the narrow one, heavier but at the same natural proportions, so every letter still
 *  reads as itself on a phone. The shader picks the half for the window it is on. */
function drawLetters() {
  const canvas = document.createElement('canvas');
  const tall = 200;
  canvas.width = Math.round(LONG * tall);
  canvas.height = tall * 2;
  const cr = canvas.getContext('2d')!;
  cr.fillRect(0, 0, canvas.width, canvas.height);
  cr.fillStyle = '#fff';
  const mono = getComputedStyle(document.documentElement).getPropertyValue('--mono') || 'monospace';
  cr.font = `800 ${tall * 1.05}px ${mono}`;
  cr.textAlign = 'center';
  cr.textBaseline = 'middle';
  (cr as any).letterSpacing = `${tall * 0.18}px`;
  cr.fillText('NOTCHFOLK', canvas.width / 2, tall * 0.54);
  cr.save();
  cr.translate(canvas.width / 2, tall * 1.54);
  cr.font = `800 ${tall * 0.82}px ${mono}`;
  cr.fillText('NOTCHFOLK', 0, 0);
  cr.restore();
  return canvas;
}

/** Starts the sea on `canvas`; without WebGL 2 the canvas stays clear and the still picture under it shows. Returns its end. */
export function startSea(canvas: HTMLCanvasElement): () => void {
  const context = canvas.getContext('webgl2', {alpha: false, antialias: false, depth: false, powerPreference: 'low-power'});
  if (!context)
    return () => {};
  const gl = context;
  const long = () => canvas.clientWidth < NARROW ? LONG_NARROW : LONG;
  /** The isle stands in the middle of the window, its word centred on the screen at every width. */
  const shift = (_word: number) => 0;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');

  let scene: Program, print: Program;
  let target: WebGLFramebuffer | null = null;
  let ratio = 1, cell = 0, box = WIDE.box, grid = [1, 1];
  let under = Infinity, out = Infinity, foot = [Infinity, 1];
  let words: number[] = [];
  let moon = [0, 0, 0];
  let quiets: number[][] = [];
  // Below zero there is nothing to draw with, yet or any more.
  let frame = -1, last = 0, drawn = 0, moved = true;
  let line = -1, time = 1.5, light = 0;
  let pace = 0, late = 0, step = 0, behind = 0;
  let begun = 0, ended = false;

  /** Everything that lives on the graphics card. The programs are made beside the page's own work where the browser
   * can, so nothing waits for them; `then` once they are ready, and not at all where they cannot be made. */
  function set(then: () => void) {
    const sized = (s: string) => s.replaceAll('QUIETS', String(QUIETS)).replaceAll('TONES', String(NIGHT.length)).replaceAll('FACES', String(FACES.length));
    const beside = gl.getExtension('KHR_parallel_shader_compile');
    scene = build(gl, sized(SCENE));
    print = build(gl, sized(PRINT));
    const made = [scene.handle, print.handle];
    const check = () => {
      if (ended || gl.isContextLost())
        return;
      if (beside && !made.every(p => gl.getProgramParameter(p, beside.COMPLETION_STATUS_KHR)))
        requestAnimationFrame(check);
      else if (made.every(p => gl.getProgramParameter(p, gl.LINK_STATUS))) {
        load();
        then();
      }
    };
    check();
  }

  function load() {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (const unit of [gl.TEXTURE2, gl.TEXTURE1, gl.TEXTURE0]) {
      gl.activeTexture(unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, key, value);
    }
    target = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawLetters());
    gl.activeTexture(gl.TEXTURE0);
    scene.use();
    gl.uniform1i(scene.at('uLetters'), 2);
    print.use();
    gl.uniform1i(print.at('uCells'), 0);
    gl.uniform1i(print.at('uType'), 1);
    gl.uniform3fv(print.at('uNight'), NIGHT.flatMap(rgb));
    gl.uniform3fv(print.at('uDawn'), DAWN.flatMap(rgb));
    gl.uniform3fv(print.at('uLamp'), rgb(LAMP));
  }

  function size() {
    // Whole screen pixels to a cell keep the dither even; a very dense screen is drawn at half its density.
    const density = window.devicePixelRatio || 1;
    ratio = density > 2 ? density / 2 : density;
    const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    const print = canvas.clientWidth < NARROW ? FINE : WIDE;
    const next = Math.max(2, Math.round(print.cell * ratio));
    if (w === canvas.width && h === canvas.height && next === cell)
      return;
    canvas.width = w;
    canvas.height = h;
    cell = next;
    box = print.box.map(v => Math.round(v * ratio));
    fill();
  }

  function fill() {
    grid = [Math.ceil(canvas.width / cell), Math.ceil(canvas.height / cell)];
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, setType(box[0], box[1]));
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, grid[0], grid[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D), 0);
  }

  /** Where the page's marks are, from its top; read only when the page changes, never while it scrolls. */
  function measure() {
    size();
    const top = (el: Element | null) => (el ? el.getBoundingClientRect().top + window.scrollY : Infinity);
    under = top(document.querySelector('[data-sea="under"]'));
    out = top(document.querySelector('[data-sea="out"]'));
    const footer = document.querySelector('[data-sea="foot"]');
    foot = [top(footer), footer?.clientHeight ?? 1];
    const tall = canvas.clientHeight, room = canvas.clientWidth / tall;
    // The clear sky the letters need under the words: a share of the window on a wide one, but only a few
    // pixels on a narrow phone, where that share is most of the sky the hero leaves and would erase the name.
    const clear = canvas.clientWidth < NARROW ? 18 / tall : 0.055;
    words = [...document.querySelectorAll('[data-sky]')].map(el => {
      const below = SKY - (top(el) + el.clientHeight - top(el.closest('section'))) / tall - clear;
      // The lamp stands a quarter over the letters, and the bank and its palms reach past them. On a narrow
      // window the whole word is centred at a little over half the width, with clear room left and right
      // for the lighthouse and the palms to stand whole beside it, as upstream's composition has them:
      // at natural proportions its ink is about 0.505 of its length, so this fits that ink to that share.
      // The word keeps most of its width-driven size even when the words above it run tall (the hero's
      // two-line headline): shrinking it to the leftover sky alone leaves a small, lost isle.
      const word = canvas.clientWidth < NARROW ? Math.min(0.075, below / 1.32, room * 0.54 / (0.505 * long()))
        : Math.min(0.32, below / 1.12, room / (long() + 0.2));
      return word * tall < SMALLEST ? 0 : word;
    });
    // On a narrow window the moon hangs big at the right, between the buttons and the word, as upstream's does;
    // the search would only find it a small place up by the badge, where the words leave it room.
    moon = canvas.clientWidth < NARROW ? [room / 2 - 0.062, 0.458, 0.046] : hangMoon(tall, room / 2);
    quiets = [...document.querySelectorAll('[data-quiet]')].map(el => {
      const r = el.getBoundingClientRect();
      return [r.left, r.top + window.scrollY, r.right, r.bottom + window.scrollY];
    });
    stir();
  }

  /** The largest place left in the first window's sky by its words and the isle's letters, right of the middle. */
  function hangMoon(tall: number, wide: number) {
    const sky = document.querySelector('[data-sky]');
    const above = [...sky?.children ?? document.querySelectorAll('[data-quiet]')].map(el => {
      const r = el.getBoundingClientRect(), y = r.top + window.scrollY;
      return [r.left / tall - wide, 1 - (y + r.height) / tall, r.right / tall - wide, 1 - y / tall];
    });
    const word = words[0] ?? 0, half = (long() / 2 + 0.05) * word, at = shift(word);
    const around = (wide * 2 * tall < NARROW ? MOON.narrowRoom : MOON.room) / tall;
    // The letters, the lighthouse, which stands taller, and the palms after them.
    const taken = [...above, [at - half, 1 - SKY, at + half, 1 - SKY + 1.08 * word], [at - half, 1 - SKY, at - half + 0.6 * word, 1 - SKY + 1.35 * word],
      [at + half, 1 - SKY, at + half + 0.82 * word, 1 - SKY + 1.2 * word]];
    let best = [0, 0, 0];
    for (let x = 0; x < wide; x += 0.01)
      for (let y = 1 - SKY; y < 1; y += 0.01) {
        let free = Math.min(MOON.size + around, wide - x, 1 - NAV / tall - y, y - 1 + SKY + around);
        for (const [left, foot, right, top] of taken)
          free = Math.min(free, Math.hypot(Math.max(left - x, 0, x - right), Math.max(foot - y, 0, y - top)));
        // Between places as good, the higher one, and the one farther to the side.
        if (free + 0.02 * (x + y) > best[2] + 0.02 * (best[0] + best[1]))
          best = [x, y, free];
      }
    return [best[0], best[1], Math.max(0, best[2] - around)];
  }

  function draw(dt: number) {
    const tall = canvas.clientHeight, y = window.scrollY;
    const dive = clamp((y + tall - under) / tall), rise = clamp((y + tall - out) / tall);
    const goal = dive * (1 - rise);
    line = line < 0 || still.matches ? goal : line + (goal - line) * (1 - Math.exp(-dt * 14));
    if (Math.abs(goal - line) < 0.0005)
      line = goal;
    const sunk = under < Infinity ? clamp((y - under) / Math.max(1, out - tall - under)) : 0;
    const depth = sunk < 0.84 ? sunk / 0.84 : 1 - (sunk - 0.84) / 0.16;
    // It arrives with the page's first window; a visitor who comes back farther down finds it as they left it.
    begun ||= performance.now();
    if (light < 1)
      light = still.matches || y > tall / 4 ? 1 : clamp(ARRIVAL.from + (1 - ARRIVAL.from) * (performance.now() - begun) / ARRIVAL.ms);

    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, grid[0], grid[1]);
    scene.use();
    gl.uniform2f(scene.at('uGrid'), grid[0], grid[1]);
    gl.uniform1f(scene.at('uTime'), time);
    gl.uniform1f(scene.at('uLine'), line);
    gl.uniform1f(scene.at('uDepth'), smooth(depth));
    gl.uniform1f(scene.at('uDawn'), smooth(clamp((sunk - 0.84) / 0.16)));
    const sink = clamp((y + tall - foot[0]) / foot[1]);
    // A page that never goes under scrolls its sky away with it, until there is only dark water behind its words.
    const lift = under < Infinity ? 0.16 * clamp(y / under) : clamp(y / tall);
    // The waterline never falls behind the foot's words: under a tall one the isle leaves with the page.
    const clear = (y + tall - foot[0]) / tall + 0.03 - (1 - SKY);
    gl.uniform1f(scene.at('uDrift'), rise > 0 ? Math.max(0.42 * sink, clear) : lift);
    gl.uniform1f(scene.at('uWord'), words[rise > 0 ? 1 : 0] ?? 0);
    gl.uniform1f(scene.at('uLong'), long());
    gl.uniform1f(scene.at('uShift'), shift(words[rise > 0 ? 1 : 0] ?? 0));
    gl.uniform1f(scene.at('uNarrow'), canvas.clientWidth < NARROW ? 1 : 0);
    gl.uniform3fv(scene.at('uMoon'), moon);
    const here = quiets.filter(r => r[3] - y > -130 && r[1] - y < tall + 130).slice(0, QUIETS);
    const rects = new Float32Array(QUIETS * 4);
    here.forEach((r, i) => rects.set([r[0] * ratio, (tall - r[3] + y) * ratio, r[2] * ratio, (tall - r[1] + y) * ratio], i * 4));
    gl.uniform4fv(scene.at('uQuiet'), rects);
    gl.uniform1f(scene.at('uCell'), cell);
    gl.uniform1f(scene.at('uFade'), 130 * ratio);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    print.use();
    gl.uniform2f(print.at('uGrid'), grid[0], grid[1]);
    gl.uniform1f(print.at('uCell'), cell);
    gl.uniform2f(print.at('uBox'), box[0], box[1]);
    gl.uniform1f(print.at('uCalm'), 0.7);
    gl.uniform1f(print.at('uLight'), light);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.style.visibility = 'visible';
  }

  function tick(now: number) {
    frame = 0;
    if (ended)
      return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const resting = !moved && light >= 1;
    if (resting && now - drawn < PACES[pace] - 4) {
      if (PACES[pace] < Infinity)
        wake();
      return;
    }
    if (moved && light >= 1) {
      // The page goes first: when its frames come late while it scrolls, the sea leaves some of them to it.
      behind = Math.max(0, behind + (dt > 0.026 ? 1 : -0.25));
      if (behind > 6 && step < SCROLLING.length - 1) {
        step++;
        behind = 0;
      }
      if (now - drawn < SCROLLING[step]) {
        wake();
        return;
      }
    }
    // Frames that keep coming late at rest: draw less often.
    late = Math.max(0, late + (dt > 0.045 ? 1 : -0.5));
    if (late > 24 && pace < PACES.length - 1) {
      pace++;
      late = 0;
    }
    const since = Math.min(0.1, (now - drawn) / 1000);
    drawn = now;
    if (!still.matches)
      time += since;
    moved = false;
    const before = line;
    draw(since);
    moved ||= Math.abs(line - before) > 0;
    if (moved || (!still.matches && PACES[pace] < Infinity))
      wake();
  }

  function wake() {
    if (ended || frame || document.hidden)
      return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  const stir = () => {
    moved = true;
    wake();
  };
  const lost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(frame);
    frame = -1;
  };
  const watch = new ResizeObserver(measure);
  const start = () => set(() => {
    frame = 0;
    cell = 0;
    measure();
    watch.observe(document.body);
    watch.observe(canvas);
  });

  start();
  // The characters, once their own typeface is here.
  void document.fonts.ready.then(() => {
    if (frame >= 0) {
      cell = 0;
      measure();
    }
  });
  window.addEventListener('scroll', stir, {passive: true});
  document.addEventListener('visibilitychange', stir);
  still.addEventListener('change', stir);
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', start);
  return () => {
    ended = true;
    cancelAnimationFrame(frame);
    watch.disconnect();
    window.removeEventListener('scroll', stir);
    document.removeEventListener('visibilitychange', stir);
    still.removeEventListener('change', stir);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', start);
  };
}
