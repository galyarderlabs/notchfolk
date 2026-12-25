// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import type {IslandContext} from '../island/types';

// Explicit actions for landing chips. Every helper dispatches only to the
// context it is handed, so a chip can never target a hidden second store.

// Scroll a demo frame into view and focus it, so a chip click always
// has a visible effect even when the island is already on the target
// page. Reduced motion is read at gesture time.
export function focusFrame(frameId: string) {
  const frame = document.getElementById(frameId);
  frame?.scrollIntoView({block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  frame?.focus({preventScroll: true});
}

// Open (or page-select) the island, then scroll its frame into view and
// focus it. Every chip click dispatches its target page, every time.
export function openIsland(context: IslandContext, frameId: string, page?: string) {
  if (page) context.dispatch({type: 'island/page', page});
  else context.dispatch({type: 'island/open'});
  focusFrame(frameId);
}

// Lyrics helpers read current state before dispatch because media/mode
// toggles. Sing along (restore) uses media/restore with openPage; other
// Lyrics chips dispatch media/mode only when the mode is not already
// lyrics, then select Music. openIsland is called without a page so no
// second page action is dispatched after Music was selected.
export function showLyrics(context: IslandContext, frameId: string, restore = false) {
  if (restore) context.dispatch({type: 'media/restore', openPage: true});
  else {
    if (context.getState().media.mode !== 'lyrics') context.dispatch({type: 'media/mode', mode: 'lyrics'});
    context.dispatch({type: 'island/page', page: 'music'});
  }
  openIsland(context, frameId);
}
