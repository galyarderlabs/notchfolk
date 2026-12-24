// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import {useState} from 'react';
import {createDemoContext} from '../../../docs/island/demo/runtime.js';
import {assetPath} from '../../lib/paths';
import type {DemoIslandConfig} from './demoConfig';

// One stable context per config, created once for the lifetime of the
// client boundary that calls this hook. Demo state is memory-only: no
// web storage, cookies, module singleton, window store, or global React
// context, and contexts are never shared between islands.
export function useDemoContexts(configs: readonly DemoIslandConfig[]) {
  const [contexts] = useState(() => configs.map(config => createDemoContext({
    initialState: {page: config.initialPage, ...config.initialState},
    assetUrl: assetPath,
  })));
  return contexts;
}
