'use client';

// The island: a black notch drawn on a canvas whose size, corners and shoulders follow Notchfolk's springs,
// with the view for what it shows (closed, an alert, open, the assistant) cross-faded on top.

import {AnimatePresence, LazyMotion, MotionConfig, domAnimation} from 'motion/react';
import * as m from 'motion/react-m';
import {useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {GENTLE, ISLAND, Spring} from '@/lib/spring';
import {paintRim, type RGB} from '@/lib/glow';
import {traceNotch, traceNotchSides} from '@/lib/notch';
import {paletteFor} from '@/lib/bot';
import {coverColor} from '@/lib/colors';
import {TRACKS, initialEvents} from './data';
import {NotchfolkContext, createNotchfolkStore, useNotchfolk, useNotchfolkApi, type NotchfolkInit, type NotchfolkStore, type Presentation} from './store';
import {Compact} from './Compact';
import {Hello} from './Hello';
import {Peek} from './Peek';
import {Expanded} from './Expanded';
import {VoiceView} from './Voice';

const CANVAS_W = 820;
const SHAPES: Record<Presentation, {radius: number; shoulder: number}> = {
  hello: {radius: 28, shoulder: 18},
  compact: {radius: 10, shoulder: 7},
  peek: {radius: 22, shoulder: 13},
  expanded: {radius: 32, shoulder: 22},
  voice: {radius: 26, shoulder: 13},
};
const HOVER_DELAY = 120;
const HOVER_SLOP = 10;
const CLOSE_DELAY = 300;
const ALERT_LINGER = 1500;
const ASKING_GLOW: RGB[] = [[1, 0.62, 0.04], [1, 0.42, 0.25], [1, 0.8, 0.3]];
const DONE_GLOW: RGB[] = [[0.19, 0.82, 0.35], [0.35, 0.88, 0.75], [0.7, 0.94, 0.35]];

export function NotchfolkProvider({init, children}: {init?: NotchfolkInit; children: ReactNode}) {
  const [store] = useState(() => createNotchfolkStore(init));
  useEffect(() => {
    // Around the visitor's own time, which the page built ahead cannot know.
    store.setState({events: initialEvents()});
    const t = setInterval(() => store.getState().tickTimer(), 1000);
    // The page's main island, for poking at from the console while developing.
    if (process.env.NODE_ENV !== 'production' && !init)
      (window as unknown as {__notchfolk: typeof store}).__notchfolk = store;
    return () => clearInterval(t);
  }, [store, init]);
  return (
    <NotchfolkContext.Provider value={store}>
      <MotionConfig reducedMotion="user"><LazyMotion features={domAnimation} strict>{children}</LazyMotion></MotionConfig>
    </NotchfolkContext.Provider>
  );
}

/** What lights the island's edge now: its colours, how strong, and how loud. */
function auraFor(s: NotchfolkStore, time: number): {colors: RGB[]; strength: number; level: number} | null {
  if (s.presentation === 'voice') {
    const colors = paletteFor(s.bot.color, s.bot.shape).glow;
    const v = s.voice;
    let level = 0.05;
    if (v.phase === 'listening')
      level = v.typing ? 0.12 : 0.18 + 0.14 * Math.abs(Math.sin(time * 2.3) * Math.sin(time * 3.7));
    else if (v.phase === 'thinking' || v.cardState === 'running')
      level = 0.32 + 0.08 * Math.sin(1.8 * time);
    else if (v.phase === 'reply')
      level = 0.12 + 0.03 * Math.sin(1.2 * time);
    return {colors, strength: 1, level};
  }
  if (s.presentation === 'peek' && s.alert) {
    if (s.alert.kind === 'approval' && !s.alert.answered)
      return {colors: ASKING_GLOW, strength: 1, level: 0.3};
    if (s.alert.kind === 'agent-done' || s.alert.kind === 'voice-done')
      return {colors: DONE_GLOW, strength: 1, level: 0.3};
  }
  return null;
}

/** What shows through a glass island: a blurred picture of what is behind its area, and how much of it (0 is black). */
export type Glass = {behind: HTMLCanvasElement | null; amount: number; crystal?: boolean};
const openRadius = (height: number) => height < 60 ? height / 2 : 24;

/** `zoom`: how large it is drawn, at most; it shrinks as it opens where its container is too narrow. */
export function Island({areaHeight = 240, zoom = 1, glass, shape = 'notch'}: {areaHeight?: number; zoom?: number; glass?: Glass; shape?: 'pill' | 'notch'}) {
  const api = useNotchfolkApi();
  const presentation = useNotchfolk(s => s.presentation);
  const alertId = useNotchfolk(s => s.alert?.id);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const blurRef = useRef<HTMLDivElement>(null);
  const hitRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef<HTMLDivElement>(null);
  const look = useRef({zoom, glass, shape});
  look.current = {zoom, glass, shape};
  const springs = useRef({
    w: new Spring(232, ISLAND), h: new Spring(32, ISLAND),
    r: new Spring(10, GENTLE), s: new Spring(7, GENTLE),
    // The zoom, in thousandths, so the springs' own idea of "at rest" fits it.
    z: new Spring(zoom * 1000, GENTLE),
  });
  const tint = useRef({wash: 0, aura: 0, color: [0, 0, 0] as RGB, auraColors: ASKING_GLOW, level: 0});
  const frame = useRef(0);
  const visible = useRef(true);
  const lastRank = useRef(0);
  const [growing, setGrowing] = useState(true);
  const viewKey = presentation === 'peek' ? `peek-${alertId}` : presentation;
  const keyRef = useRef(viewKey);
  keyRef.current = viewKey;

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas)
      return;
    const {w, h, r, s, z} = springs.current;
    const dpr = Math.min(2, window.devicePixelRatio || 1) * Math.max(1, look.current.zoom);
    const cssH = canvas.clientHeight;
    if (canvas.width !== Math.round(CANVAS_W * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(CANVAS_W * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    const cr = canvas.getContext('2d')!;
    cr.setTransform(1, 0, 0, 1, 0, 0);
    cr.clearRect(0, 0, canvas.width, canvas.height);
    cr.setTransform(dpr, 0, 0, dpr, 0, 0);
    const height = Math.max(0, h.value);
    const width = Math.max(0, w.value);
    const margin = Math.max(0, s.value);
    const shoulder = Math.min(margin, Math.max(0, height / 2));
    const left = (CANVAS_W - width) / 2;
    const right = left + width;
    const radius = Math.max(0, Math.min(r.value, height - shoulder, width / 2));
    const pill = look.current.shape === 'pill';
    const outline = () => {
      if (pill) {
        cr.beginPath();
        cr.roundRect(left, 0, width, height, Math.min(height / 2, openRadius(height)));
      } else traceNotch(cr, left, width, height, radius, shoulder);
    };
    outline();
    // The product's own look: the black notch is the default, closed and open alike, hanging from
    // the top edge. Glass is the option the Look slider demonstrates, so only an explicit amount
    // mixes the grey glass in; everywhere else the island stays black like the closed notch.
    const {behind, amount, crystal} = look.current.glass ?? {behind: null, amount: 0, crystal: false};
    const pres = api.getState().presentation;
    const open = pres === 'expanded' || pres === 'voice';
    const mix = crystal || !open ? amount : amount * Math.max(0, Math.min(1, (height - 40) / 90));
    if (blurRef.current) {
      blurRef.current.style.opacity = String(mix);
      const r = Math.round(radius);
      blurRef.current.style.clipPath = pill ? `inset(0 round ${Math.min(height / 2, openRadius(height))}px)` : `path('M0 0 L${Math.round(width)} 0 L${Math.round(width)} ${Math.round(height - r)} A${r} ${r} 0 0 1 ${Math.round(width - r)} ${Math.round(height)} L${r} ${Math.round(height)} A${r} ${r} 0 0 1 0 ${Math.round(height - r)} Z')`;
    }
    if (mix > 0.003) {
      cr.save();
      cr.shadowColor = `rgba(0,0,0,${0.38 * mix})`;
      cr.shadowBlur = 26;
      cr.shadowOffsetY = 10;
      cr.fillStyle = 'rgba(0,0,0,0.01)';
      cr.fill();
      cr.restore();
      outline();
    }
    if (behind && mix > 0) {
      cr.save();
      cr.clip();
      cr.drawImage(behind, 0, 0, CANVAS_W, cssH);
      cr.fillStyle = `rgba(72,84,100,${1 - 0.58 * mix})`;
      cr.fillRect(0, 0, CANVAS_W, height + 1);
      cr.restore();
      outline();
    } else {
      const face = cr.createLinearGradient(0, 0, 0, Math.max(1, height));
      const a = 1 - 0.4 * mix;
      face.addColorStop(0, `rgba(${Math.round(96 * mix)},${Math.round(108 * mix)},${Math.round(124 * mix)},${a})`);
      face.addColorStop(1, `rgba(${Math.round(74 * mix)},${Math.round(86 * mix)},${Math.round(102 * mix)},${Math.min(1, a + 0.07 * mix)})`);
      cr.fillStyle = face;
      cr.fill();
    }
    if (mix > 0.003) {
      // The lit rim down the sides and along the bottom; none along the top, where it grows out of the edge.
      const rim = cr.createLinearGradient(0, 0, 0, Math.max(1, height));
      rim.addColorStop(0, 'rgba(255,255,255,0)');
      rim.addColorStop(Math.min(0.5, shoulder / Math.max(1, height)), 'rgba(255,255,255,0)');
      rim.addColorStop(0.55, `rgba(255,255,255,${0.3 * mix})`);
      rim.addColorStop(1, `rgba(255,255,255,${0.42 * mix})`);
      if (pill) outline(); else traceNotchSides(cr, left, width, height, radius, shoulder);
      cr.lineWidth = 1.6;
      cr.strokeStyle = rim;
      cr.stroke();
      outline();
    }
    const t = tint.current;
    if (t.wash > 0.002) {
      const [cr0, cg, cb] = t.color.map(v => Math.round(v * 255));
      const wash = cr.createLinearGradient(0, 0, 0, height);
      wash.addColorStop(0, `rgba(${cr0},${cg},${cb},0)`);
      wash.addColorStop(1, `rgba(${cr0},${cg},${cb},${0.75 * t.wash})`);
      cr.fillStyle = wash;
      cr.fill();
    }
    if (t.aura > 0.002) {
      cr.save();
      outline();
      cr.clip();
      paintRim(cr, {left, right, top: 0, radius}, height, t.auraColors, performance.now() / 1000, t.level, t.aura);
      cr.restore();
    }
    const hit = hitRef.current;
    if (hit) {
      hit.style.width = `${width}px`;
      hit.style.height = `${height}px`;
    }
    if (scaleRef.current)
      scaleRef.current.style.transform = `scale(${z.value / 1000})`;
  }, [api]);

  const loop = useCallback(() => {
    let last = performance.now();
    const tick = (now: number) => {
      frame.current = 0;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const sp = springs.current;
      let settled = true;
      for (const spring of [sp.w, sp.h, sp.r, sp.s, sp.z])
        settled = spring.step(dt) && settled;
      const s = api.getState();
      const time = now / 1000;
      const t = tint.current;
      const lyrics = s.presentation === 'expanded' && s.tab === 'music' && s.musicMode === 'lyrics';
      const washGoal = lyrics ? 1 : 0;
      t.wash += (washGoal - t.wash) * (1 - Math.exp(-dt / 0.16));
      if (Math.abs(washGoal - t.wash) < 0.003)
        t.wash = washGoal;
      const aura = auraFor(s, time);
      const auraGoal = aura ? aura.strength : 0;
      if (aura) {
        t.auraColors = aura.colors;
        t.level += (aura.level - t.level) * (1 - Math.exp(-dt * 8));
      }
      t.aura += (auraGoal - t.aura) * (1 - Math.exp(-dt / (auraGoal > t.aura ? 0.1 : 0.17)));
      if (Math.abs(auraGoal - t.aura) < 0.003)
        t.aura = auraGoal;
      draw();
      const busy = !settled || t.aura > 0 || (t.wash !== washGoal);
      if (busy && visible.current)
        frame.current = requestAnimationFrame(tick);
    };
    if (!frame.current)
      frame.current = requestAnimationFrame(tick);
  }, [api, draw]);

  // As large as `zoom` allows, and no wider than its container.
  const fit = useCallback(() => {
    // The first view reports its size before this is mounted; the effect below fits it then.
    if (!rootRef.current)
      return;
    const sp = springs.current;
    const room = (rootRef.current.clientWidth - 8) / (sp.w.target + sp.s.target);
    sp.z.setTarget(1000 * Math.min(look.current.zoom, room));
    loop();
  }, [loop]);
  useEffect(() => {
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(rootRef.current!);
    return () => ro.disconnect();
  }, [zoom, fit]);
  useEffect(() => draw(), [glass, shape, draw]);

  // Each view reports its size; the island's springs go there.
  const onSize = useCallback((key: string, w: number, h: number) => {
    if (key !== keyRef.current)
      return;
    const pres = api.getState().presentation;
    const sp = springs.current;
    sp.w.setTarget(w);
    sp.h.setTarget(h);
    sp.r.setTarget(SHAPES[pres].radius);
    sp.s.setTarget(SHAPES[pres].shoulder);
    fit();
  }, [api, fit]);

  // Lyrics: the cover's colour.
  useEffect(() => api.subscribe((s, prev) => {
    if (s.track !== prev.track || (s.musicMode === 'lyrics' && prev.musicMode !== 'lyrics'))
      coverColor(TRACKS[s.track].cover).then(c => {
        if (c)
          tint.current.color = c;
      });
    if (s.presentation !== prev.presentation || s.musicMode !== prev.musicMode || s.voice !== prev.voice || s.alert !== prev.alert || s.tab !== prev.tab)
      loop();
    // Opened from outside (a chip below the island): the pending hover-close must not shut it again.
    if (s.presentation === 'expanded' && (prev.presentation !== 'expanded' || s.tab !== prev.tab))
      clearTimeout(hover.current.close);
  }), [api, loop]);

  useEffect(() => {
    coverColor(TRACKS[api.getState().track].cover).then(c => {
      if (c)
        tint.current.color = c;
    });
    const io = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting;
      if (entry.isIntersecting)
        loop();
    });
    if (canvasRef.current)
      io.observe(canvasRef.current);
    draw();
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [api, draw, loop]);

  // Which way the morph goes, for the views' slide.
  const prevKey = useRef(viewKey);
  if (prevKey.current !== viewKey) {
    prevKey.current = viewKey;
    const rank = {hello: 0, compact: 0, peek: 1, voice: 2, expanded: 3}[presentation];
    const grow = rank >= lastRank.current;
    lastRank.current = rank;
    if (grow !== growing)
      setGrowing(grow);
  }

  // Hover to open, as on the desktop: rest the pointer a moment; passing over leaves it closed.
  const hover = useRef<{timer?: ReturnType<typeof setTimeout>; close?: ReturnType<typeof setTimeout>; x: number; y: number; inside: boolean}>({x: 0, y: 0, inside: false});
  const armOpen = (x: number, y: number) => {
    const hv = hover.current;
    clearTimeout(hv.timer);
    hv.x = x;
    hv.y = y;
    hv.timer = setTimeout(() => {
      const s = api.getState();
      if (!hv.inside)
        return;
      // Hovering the compact notch enters the notch itself: the expanded island.
      // The assistant opens from its sparkle once inside, or the button below the demo.
      // The greeting opens the same way, instead of waiting out its three seconds.
      if (s.presentation === 'compact' || s.presentation === 'hello')
        s.open();
    }, HOVER_DELAY);
  };
  const onEnter = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch')
      return;
    const hv = hover.current;
    hv.inside = true;
    clearTimeout(hv.close);
    const s = api.getState();
    s.set({hold: true});
    if (s.presentation !== 'peek')
      armOpen(e.clientX, e.clientY);
  };
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch')
      return;
    const hv = hover.current;
    // It was already here when the page came alive.
    if (!hv.inside)
      onEnter(e);
    if (Math.hypot(e.clientX - hv.x, e.clientY - hv.y) > HOVER_SLOP && ['compact', 'hello'].includes(api.getState().presentation))
      armOpen(e.clientX, e.clientY);
  };
  const onLeave = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch')
      return;
    const hv = hover.current;
    hv.inside = false;
    clearTimeout(hv.timer);
    const s = api.getState();
    s.set({hold: false});
    if (s.presentation === 'expanded')
      hv.close = setTimeout(() => api.getState().close(), CLOSE_DELAY);
    if (s.presentation === 'peek') {
      const alert = s.alert;
      if (alert && Number.isFinite(alert.duration))
        hv.close = setTimeout(() => {
          if (api.getState().alert?.id === alert.id)
            api.getState().dismissAlert();
        }, ALERT_LINGER);
    }
  };
  const onClick = () => {
    const s = api.getState();
    if (s.presentation === 'compact' || s.presentation === 'hello')
      s.open();
  };
  // A tap enters the notch too; do not rely on the click a touch may or may not synthesise.
  // The click it does synthesise lands where the finger was, which by then is a tab in the
  // open header, so swallow it: the tap opened the notch, it did not pick a page.
  const onPointerUp = (e: React.PointerEvent) => {
    if (e.pointerType !== 'touch')
      return;
    const s = api.getState();
    if (s.presentation === 'compact' || s.presentation === 'hello') {
      s.open();
      const stop = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', stop, {capture: true, once: true});
      setTimeout(() => window.removeEventListener('click', stop, {capture: true}), 350);
    }
  };

  // The greeting says hello once, for three seconds, then rests as the compact notch
  // (controller.js HELLO_MS). Its time starts when it is on screen, not when the page
  // loaded above it, so a visitor who scrolls down to the demo still gets greeted.
  useEffect(() => {
    if (presentation !== 'hello' || !rootRef.current)
      return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || timer)
        return;
      timer = setTimeout(() => {
        if (api.getState().presentation === 'hello')
          api.getState().set({presentation: 'compact'});
      }, 3000);
    }, {threshold: 0.4});
    io.observe(rootRef.current);
    return () => { io.disconnect(); clearTimeout(timer); };
  }, [presentation, api]);

  // Files held over it: it opens where they can be dropped.
  const onDragEnter = (e: React.DragEvent) => {
    const s = api.getState();
    if (!e.dataTransfer.types.includes('Files') || s.presentation === 'voice' || (s.presentation === 'expanded' && s.tab === 'shelf'))
      return;
    s.set({shelf: 'files'});
    s.open('shelf');
  };

  // Taps elsewhere and Escape close it.
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch')
        return;
      // A finger holds it from its first tap on it to the first one elsewhere.
      const on = hitRef.current!.contains(e.target as Node);
      const s = api.getState();
      s.set({hold: on});
      if (!on && s.presentation === 'expanded')
        s.close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape')
        return;
      const s = api.getState();
      if (s.locked)
        return;
      if (s.presentation === 'voice')
        s.closeVoice();
      else if (s.presentation === 'expanded')
        s.close();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [api]);

  const views: Record<Presentation, ReactNode> = {
    hello: <Hello />,
    compact: <Compact />,
    peek: <Peek />,
    expanded: <Expanded />,
    voice: <VoiceView />,
  };

  return (
    <div ref={rootRef} className={`notchfolk-root ${(presentation === 'expanded' || presentation === 'voice') && glass && glass.amount > 0.04 ? 'notchfolk-glass' : ''}`} style={{height: areaHeight}}>
      <div ref={scaleRef} className="notchfolk-scale" style={{top: shape === 'pill' ? 4 : 0}}>
        <canvas ref={canvasRef} aria-hidden
          style={{position: 'absolute', top: 0, left: '50%', width: CANVAS_W, height: areaHeight, transform: 'translateX(-50%)'}} />
        <div ref={hitRef} onPointerEnter={onEnter} onPointerLeave={onLeave} onPointerMove={onMove} onPointerUp={onPointerUp} onDragEnter={onDragEnter} onClick={onClick}
          className="notchfolk-hit" style={{width: 232, height: 32}}>
          {/* What is behind the open island, blurred like GNOME's glass (radius ~22); the canvas
              above it carries the milky fill, so this only softens the wallpaper showing through. */}
          <div ref={blurRef} aria-hidden className="notchfolk-blur" />
          <AnimatePresence initial={false} custom={growing}>
            <ViewFrame key={viewKey} viewKey={viewKey} growing={growing} onSize={onSize}>
              {views[presentation]}
            </ViewFrame>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

const variants = {
  enter: (grow: boolean) => ({opacity: 0, y: grow ? -8 : 8}),
  center: {opacity: 1, y: 0, transition: {opacity: {duration: 0.32, delay: 0.12, ease: [0.5, 1, 0.89, 1] as const},
    y: {duration: 0.4, delay: 0.12, ease: [0.33, 1, 0.68, 1] as const}}},
  exit: (grow: boolean) => ({opacity: 0, y: grow ? 8 : -8, transition: {duration: 0.16, ease: [0.5, 1, 0.89, 1] as const}}),
};

function ViewFrame({viewKey, growing, onSize, children}: {viewKey: string; growing: boolean; onSize: (key: string, w: number, h: number) => void; children: ReactNode}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const report = () => onSize(viewKey, el.offsetWidth, el.offsetHeight);
    report();
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewKey, onSize]);
  return (
    <div style={{position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)'}}>
      <m.div ref={ref} custom={growing} variants={variants} initial="enter" animate="center" exit="exit"
        style={{width: 'max-content'}}>
        {children}
      </m.div>
    </div>
  );
}
