// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import {useId, useState, type ReactNode} from 'react';
import type {IslandContext} from '../island/types';

export type ReleaseInfo = {
  version: string;
  tag: string;
  name: string;
  published: string;
  url: string;
  deb: string;
  rpm: string;
  tarball: string;
};

export const REPO = 'https://github.com/galyarderlabs/notchfolk';

export function scrollToFrame(frameId: string) {
  const frame = document.getElementById(frameId);
  if (!frame) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  frame.scrollIntoView({block: 'center', behavior: reduced ? 'auto' : 'smooth'});
  frame.focus({preventScroll: true});
}

export function showPage(ctx: IslandContext, page: string) {
  ctx.dispatch({type: 'island/page', page});
}

export function showLyrics(ctx: IslandContext) {
  if (ctx.getState().media.mode !== 'lyrics') {
    ctx.dispatch({type: 'media/mode', mode: 'lyrics'});
  }
  ctx.dispatch({type: 'island/page', page: 'music'});
}

export function Chip({landingId, active, onClick, children}: {
  landingId?: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="nf-chip" data-landing-id={landingId}
      aria-pressed={active === undefined ? undefined : active} onClick={onClick}>
      {children}
    </button>
  );
}

export function SectionHeading({eyebrow, title, lede}: {
  eyebrow: string;
  title: string;
  lede?: string;
}) {
  return (
    <div className="nf-heading">
      <p className="nf-eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {lede ? <p className="nf-lede">{lede}</p> : null}
    </div>
  );
}

export function Disclosure({landingId, label, heading = false, children}: {
  landingId: string;
  label: string;
  heading?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId().replace(/:/g, '');
  const panel = `disclosure-${id}`;
  const button = (
    <button type="button" className="nf-disclosure-btn" data-landing-id={landingId}
      aria-expanded={open} aria-controls={panel}
      onClick={() => setOpen(value => !value)}>
      <span>{label}</span>
      <span aria-hidden="true" className="nf-disclosure-mark">{open ? '−' : '+'}</span>
    </button>
  );
  return (
    <div className="nf-disclosure">
      {heading ? <h3>{button}</h3> : button}
      <div id={panel} className="nf-disclosure-panel" hidden={!open}>{children}</div>
    </div>
  );
}

export function CopyButton({landingId, command}: {landingId: string; command: string}) {
  const [status, setStatus] = useState<'idle' | 'ok' | 'fail'>('idle');
  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(command);
      setStatus('ok');
    } catch {
      setStatus('fail');
    }
  };
  return (
    <span className="nf-copy">
      <button type="button" className="nf-chip" data-landing-id={landingId} onClick={copy}>
        Copy
      </button>
      <span role="status" aria-live="polite" className="nf-copy-status">
        {status === 'ok' ? 'Copied. Paste it in your terminal.' : null}
        {status === 'fail' ? 'Copy failed. Select the command and copy it yourself.' : null}
      </span>
    </span>
  );
}
