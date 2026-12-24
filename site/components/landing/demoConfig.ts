// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// Evidence-backed island map for landing parity (Task 1). Each entry is one
// independent demo context: its frame and its chips share that context only,
// never a global store. See docs/island/demo/landing-baseline.md for the
// section/chip mapping behind these entries.

export type DemoIslandConfig = {
  id: string;
  frameId: string;
  label: string;
  section: 'hero' | 'look' | 'features' | 'pages';
  initialPage: string;
  initialState?: Record<string, unknown>;
};

export const DEMO_ISLANDS: readonly DemoIslandConfig[] = [
  {
    id: 'hero',
    frameId: 'landing-hero-island',
    label: 'Hero island demo',
    section: 'hero',
    initialPage: 'music',
  },
  {
    id: 'look',
    frameId: 'landing-look-island',
    label: 'Look island demo',
    section: 'look',
    initialPage: 'music',
  },
  {
    id: 'features',
    frameId: 'landing-features-island',
    label: 'Features island demo',
    section: 'features',
    initialPage: 'music',
  },
  {
    id: 'pages',
    frameId: 'landing-pages-island',
    label: 'Pages island demo',
    section: 'pages',
    initialPage: 'home',
  },
];
