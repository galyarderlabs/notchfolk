// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import {useState, useSyncExternalStore} from 'react';
import {createDemoContext} from '../../../docs/island/demo/runtime.js';
import {assetPath} from '../../lib/paths';
import {IslandFrame} from './IslandFrame';

export function IslandDemo() {
  const [first] = useState(() => createDemoContext({
    initialState: {page: 'music'},
    assetUrl: assetPath,
  }));
  const [second] = useState(() => createDemoContext({
    initialState: {page: 'focus'},
    assetUrl: assetPath,
  }));
  const firstState = useSyncExternalStore(first.subscribe, first.getState, first.getState);
  const callActive = firstState.call.active;

  return <section className="nfk-demo" aria-label="Island runtime demos">
    <div className="nfk-demo-actions">
      <button type="button" className="nfk-scenario"
        onClick={() => first.dispatch({type: 'call/set-active', active: !callActive, openPage: true})}>
        {callActive ? 'End demo call' : 'Start demo call'}
      </button>
      <p className="nfk-fixture-note">Memory-only fixtures. Reloading restores them; no desktop, account, or network state changes.</p>
    </div>
    <div className="nfk-demo-grid">
      <IslandFrame context={first} label="Music island" />
      <IslandFrame context={second} label="Focus island" />
    </div>
  </section>;
}
