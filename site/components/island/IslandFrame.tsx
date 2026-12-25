// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import Image from 'next/image';
import {useEffect, useId, useRef, useSyncExternalStore, type KeyboardEvent} from 'react';
import {availablePages} from '../../../docs/island/demo/pages.js';
import {VanillaPage} from './VanillaPage';
import type {IslandContext} from './types';

const TAB_DETAILS = {
  call: {label: 'Call', icon: 'notchfolk-phone'},
  home: {label: 'Home', icon: 'notchfolk-home'},
  music: {label: 'Music', icon: 'notchfolk-music'},
  notifications: {label: 'Notifications', icon: 'notchfolk-bell'},
  focus: {label: 'Timer', icon: 'notchfolk-timer'},
  reminders: {label: 'Reminders', icon: 'notchfolk-tasks'},
  shelf: {label: 'Shelf', icon: 'notchfolk-shelf'},
  terminal: {label: 'Terminal', icon: 'notchfolk-terminal'},
  calendar: {label: 'Calendar', icon: 'notchfolk-calendar'},
  calories: {label: 'Calories', icon: 'notchfolk-flame'},
  water: {label: 'Water', icon: 'notchfolk-water-tab'},
  prayer: {label: 'Prayer', icon: 'notchfolk-prayer'},
  weather: {label: 'Weather', icon: 'notchfolk-weather'},
  usage: {label: 'Usage', icon: 'notchfolk-gauge'},
  router: {label: 'Router', icon: 'notchfolk-router'},
  apps: {label: 'Apps', icon: 'notchfolk-apps'},
  phone: {label: 'Phone', icon: 'notchfolk-devices'},
  devices: {label: 'Devices', icon: 'notchfolk-headphones'},
  vitals: {label: 'Vitals', icon: 'notchfolk-heartbeat'},
  camera: {label: 'Camera', icon: 'notchfolk-camera'},
} as const;

export function IslandFrame({context, label, frameId}: {context: IslandContext; label: string; frameId?: string}) {
  const frameRef = useRef<HTMLElement>(null);
  const state = useSyncExternalStore(context.subscribe, context.getState, context.getState);
  const reactId = useId();
  const id = frameId ?? `nfk${reactId.replace(/:/g, '')}`;
  const pages = availablePages(state);
  // The island is a desktop-width surface. On narrow screens it scales
  // down whole, like the old landing, instead of clipping its tabs.
  useEffect(() => {
    const frame = frameRef.current;
    const shell = frame?.querySelector<HTMLElement>('.nfk-shell');
    if (!frame || !shell) return;
    let raf = 0;
    const fit = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        shell.style.transform = '';
        frame.style.height = '';
        const natural = shell.scrollWidth;
        const avail = frame.clientWidth;
        if (natural > avail && avail > 0) {
          const scale = avail / natural;
          shell.style.transformOrigin = 'top left';
          shell.style.transform = `scale(${scale})`;
          frame.style.height = `${Math.ceil(shell.scrollHeight * scale)}px`;
        }
      });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(frame);
    const mo = new MutationObserver(fit);
    mo.observe(shell, {childList: true, subtree: true});
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); };
  }, [state.open, state.page]);
  const tabId = (page: string) => `${id}-${page}-tab`;
  const panelId = (page: string) => `${id}-${page}-panel`;
  const selectPage = (page: string) => context.dispatch({type: 'island/page', page});
  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = Math.max(0, pages.indexOf(state.page));
    let next: number | null = null;
    if (event.key === 'ArrowLeft') next = (current - 1 + pages.length) % pages.length;
    else if (event.key === 'ArrowRight') next = (current + 1) % pages.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = pages.length - 1;
    if (next === null) return;
    event.preventDefault();
    const page = pages[next];
    selectPage(page);
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-tab-page="${page}"]`)?.focus();
  };

  if (!state.open) {
    // At rest the island is a slim pill: the time, and what's playing.
    const clock = new Date(state.nowMs);
    const time = `${String(clock.getHours()).padStart(2, '0')}:${String(clock.getMinutes()).padStart(2, '0')}`;
    const track = state.media.available && !state.media.dismissed
      ? state.media.tracks[state.media.trackIndex]
      : null;
    return <section id={id} ref={frameRef} tabIndex={-1} data-demo-island={frameId} className="nfk-i nfk-i-closed" aria-label={label}>
      <div className="nfk-shell nfk-real" data-frame={label}>
        <button type="button" className="nfk-compact" aria-label={`Open ${label}`}
          title={`Open ${label}`}
          onClick={() => context.dispatch({type: 'island/open'})}>
          <Image src={context.assetUrl('icons/notchfolk-home.svg')} alt="" width={16} height={16} />
          <span className="nfk-compact-clock">{time}</span>
          {track ? <>
            <Image src={context.assetUrl('icons/notchfolk-music.svg')} alt="" width={14} height={14} />
            <span className="nfk-compact-title">{track.title}</span>
          </> : null}
        </button>
      </div>
    </section>;
  }

  return <section id={id} ref={frameRef} tabIndex={-1} data-demo-island={frameId} className="nfk-i" aria-label={label}>
    <div className="nfk-shell nfk-real" data-frame={label}>
      <header className="notchfolk-header nfk-bar">
        <span className="notchfolk-header-clock">Notchfolk</span>
        <div id={`${id}-tabs`} className="notchfolk-tabs nfk-tabs" role="tablist" aria-label={`${label} pages`}
          onKeyDown={onTabKeyDown}>
          {pages.map(page => {
            const detail = TAB_DETAILS[page as keyof typeof TAB_DETAILS];
            if (!detail) return null;
            const selected = state.page === page;
            return <button type="button" id={tabId(page)} key={page} data-tab-page={page}
              className="notchfolk-tab nfk-tab" role="tab" aria-selected={selected}
              title={detail.label} aria-label={detail.label}
              aria-controls={panelId(page)} tabIndex={selected ? 0 : -1}
              onClick={() => selectPage(page)}>
              <Image src={context.assetUrl(`icons/${detail.icon}.svg`)} alt="" width={14} height={14} />
              <span>{detail.label}</span>
            </button>;
          })}
        </div>
        <button type="button" className="nfk-close" aria-label={`Close ${label}`}
          onClick={() => context.dispatch({type: 'island/close'})}>Close</button>
      </header>
      <div className="nfk-page" role="tabpanel" id={panelId(state.page)} aria-labelledby={tabId(state.page)} tabIndex={0}>
        <VanillaPage key={state.page} context={context} page={state.page} />
      </div>
    </div>
  </section>;
}
