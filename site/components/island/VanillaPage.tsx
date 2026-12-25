// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import {useEffect, useRef} from 'react';
import {mount} from '../../../docs/island/real.js';
import {rendererForPage} from '../../../docs/island/demo/pages.js';
import type {IslandContext} from './types';

export function VanillaPage({context, page}: {context: IslandContext; page: string}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    const renderer = rendererForPage(page);
    if (!element || !renderer) return;
    return mount(element, renderer, context);
  }, [context, page]);
  return <div ref={ref} className="nfk-real" data-page={page} />;
}
