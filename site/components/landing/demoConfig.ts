// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The observed landing islands. Each entry gets exactly one stable
// createDemoContext instance, shared by its own frame and chips through
// ordinary props; no context is shared between sections. `frameId` is the
// unique DOM id Try-it-live style actions scroll to and focus.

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
    frameId: 'demo-hero',
    label: 'Notchfolk hero demo',
    section: 'hero',
    initialPage: 'music',
  },
  {
    id: 'look',
    frameId: 'demo-look',
    label: 'Notchfolk look demo',
    section: 'look',
    initialPage: 'home',
  },
  {
    id: 'features',
    frameId: 'demo-features',
    label: 'Notchfolk features demo',
    section: 'features',
    initialPage: 'music',
  },
  {
    id: 'pages',
    frameId: 'demo-pages',
    label: 'Notchfolk pages demo',
    section: 'pages',
    initialPage: 'music',
  },
];
