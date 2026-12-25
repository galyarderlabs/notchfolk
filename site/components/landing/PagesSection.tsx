// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Image from 'next/image';
import type {ReactNode} from 'react';
import {assetPath} from '../../lib/paths';
import {SectionHeading} from './SectionHeading';

/* Static page cards, interleaved with the live ones by PagesDemo. */
export const STATIC_PAGE_CARDS = {
  assistant: (
    <article className="lp-card lp-page-card" data-landing-id="L081">
      <h3>Assistant</h3>
      <p>Type, or ask aloud on Linux. Every command waits for Run.</p>
      <small>Super+I · Voice · Run or Deny</small>
    </article>
  ),
  reminders: (
    <article className="lp-card lp-page-card" data-landing-id="L084">
      <h3>Reminders</h3>
      <p>A plain list. Tick it off, it’s gone.</p>
      <small>Rename · Tick off</small>
    </article>
  ),
  clipboard: (
    <article className="lp-card lp-page-card" data-landing-id="L086">
      <h3>Clipboard</h3>
      <p>Everything you copied, searchable and pinned.</p>
      <small>Search · Pins · Images</small>
    </article>
  ),
  files: (
    <article className="lp-card lp-page-card" data-landing-id="L087">
      <h3>Files tray</h3>
      <p>A shelf in the island for the files you keep reaching for.</p>
      <small>Shelf · Pins</small>
    </article>
  ),
  usage: (
    <article className="lp-card lp-page-card" data-landing-id="L089">
      <span className="lp-new-tag">New</span>
      <h3>AI usage</h3>
      <p>Your AI plans’ limits at a glance, in your order.</p>
      <small>Claude · ChatGPT · Grok · Antigravity</small>
    </article>
  ),
  screenTime: (
    <article className="lp-card lp-page-card" data-landing-id="L090">
      <h3>Screen time</h3>
      <p>Where your time goes. Stays on your computer.</p>
      <small>Today · 7 days · 30 days</small>
    </article>
  ),
} as const;

export function PagesSection({demo}: {demo: ReactNode}) {
  return (
    <section className="lp-section" id="pages">
      <div className="lp-wrap">
        <div className="lp-head-split">
          <SectionHeading
          eyebrow="Every page"
          title={<>Every page, <span className="lp-dim">one hover away.</span></>}
          description="Turn on the ones you need, and the island fits what’s left."
          />
        </div>
        {demo}
        <div className="lp-card lp-make">
          <div>
            <h3>Make it yours.</h3>
            <p>
              Twenty-five shapes, from a circle to a cat or a rocket, in their
              own colours or any of yours. Black or glass, notch or pill —
              set it once in Settings, and the island keeps your shape.
            </p>
          </div>
          <div className="lp-notch-crop lp-notch-crop-wide">
            <Image
              src={assetPath('images/notch.png')}
              alt="The Notchfolk pill in its own colours"
              width={488}
              height={62}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
