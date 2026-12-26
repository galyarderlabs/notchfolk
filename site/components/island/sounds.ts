'use client';

// The island's movement sounds, ported from the product (gnome-extension/src/sounds.js and
// docs/island-sounds-plan.md): the same synthesised files, soft and short, never stacked.
// A browser only lets audio start after the visitor has clicked or tapped, so nothing is
// heard until then; after that first gesture the demo island answers in audio as it moves.

import {create} from 'zustand';
import {asset} from '@/lib/asset';

export type IslandSound = 'open' | 'close' | 'tab';

/** Two sounds never overlap: one within this many ms of the last is dropped (the product's rule). */
const STACK_MS = 80;

/** The product's master switch (Settings → Island sounds, on by default), shared by the page;
 *  the demo's Sound toggle below the island flips it. */
export const useIslandSounds = create<{on: boolean; toggle: () => void}>(set => ({
  on: true,
  toggle: () => set(s => ({on: !s.on})),
}));

let ctx: AudioContext | null = null;
const buffers: Partial<Record<IslandSound, AudioBuffer>> = {};
const decoded: Partial<Record<IslandSound, Promise<AudioBuffer | null>>> = {};
let lastAt = 0;

/** The files, fetched and decoded ahead: neither needs a gesture, only playing does. The
 *  context starts suspended, as a browser insists, and stays silent until the first click
 *  or tap resumes it — so by then there is nothing left to wait for. */
if (typeof window !== 'undefined') {
  try {
    ctx = new AudioContext();
    for (const name of ['open', 'close', 'tab'] as IslandSound[]) {
      decoded[name] = fetch(asset(`/sounds/${name}.wav`))
        .then(res => (res.ok ? res.arrayBuffer() : null))
        .then(data => (data ? ctx!.decodeAudioData(data) : null))
        .then(buffer => {
          if (buffer)
            buffers[name] = buffer;
          return buffer;
        })
        .catch(() => null); // A missing file is silence, never an error.
    }
  } catch {
    ctx = null;
  }
}

/** Wakes the context. Only ever called from a visitor's gesture, which is what a browser
 *  requires before it will make a sound. */
function unlock() {
  try {
    if (ctx?.state === 'suspended')
      void ctx.resume();
  } catch {
    // Silence is safer than failing the interaction that asked for a sound.
  }
}

function play(buffer: AudioBuffer) {
  try {
    const source = ctx!.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx!.destination);
    source.start();
    // Started into a suspended context, it sounds the moment the gesture resumes it. If no
    // gesture comes, it is cancelled instead of ambushing the visitor at some later click.
    if (ctx!.state !== 'running')
      setTimeout(() => {
        if (ctx?.state !== 'running') {
          try { source.stop(); } catch { /* Already done. */ }
        }
      }, 600);
  } catch {
    // Best-effort, as in the product: a player failure never interrupts the island.
  }
}

// The first click, tap or key anywhere on the page is the gesture that lets audio start;
// later ones only wake a context the browser put back to sleep.
if (typeof window !== 'undefined') {
  const wake = () => unlock();
  window.addEventListener('pointerdown', wake, {capture: true});
  window.addEventListener('keydown', wake, {capture: true});
}

/** Plays the island sound `name`, if its moment allows: the switch on, audio unlocked by a
 *  gesture, and nothing of ours within the last 80 ms. Before the first gesture there is no
 *  context at all, so the island moves in silence, as a browser insists. */
export function islandSound(name: IslandSound) {
  if (!useIslandSounds.getState().on || !ctx)
    return;
  const now = Date.now();
  if (now - lastAt < STACK_MS)
    return;
  lastAt = now;
  const buffer = buffers[name];
  if (buffer) {
    play(buffer);
    return;
  }
  // Its file has not decoded yet (the first moments of the page): that one sound waits for
  // the buffer instead of being dropped, as long as the moment is still fresh and the
  // switch is still on when it lands.
  void decoded[name]?.then(ready => {
    if (ready && useIslandSounds.getState().on && Date.now() - now < 800)
      play(ready);
  });
}
