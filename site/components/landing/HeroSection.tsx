// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import type {ReactNode} from 'react';
import Image from 'next/image';
import {assetPath} from '../../lib/paths';
import {Disclosure} from './Disclosure';
import {INSTALL_COMMAND, RELEASE} from '../../lib/release.server';

const AI_TILES = [
  {name: 'Claude Code', icon: 'icons/notchfolk-claude.svg'},
  {name: 'Codex', icon: 'icons/notchfolk-openai.svg'},
  {name: 'Antigravity', icon: 'icons/notchfolk-gemini.svg'},
  {name: 'Grok', icon: 'icons/notchfolk-grok.svg'},
  {name: 'opencode', icon: 'icons/notchfolk-opencode.svg'},
  {name: 'Pi', icon: 'icons/notchfolk-pi.svg'},
] as const;

export function HeroSection({demo}: {demo: ReactNode}) {
  return (
    <section className="lp-hero">
      <div className="lp-wrap">
        <a className="lp-badge" href="/notchfolk/changelog/" data-landing-id="L017">
          <span className="lp-badge-ver">{RELEASE.version}</span>
          See what’s new <span aria-hidden="true">›</span>
        </a>
        <h1 className="lp-h1">
          The notch your desktop <span className="lp-dim">never had.</span>
        </h1>
        <p className="lp-sub">
          Your music, calls and AI agents, alive at the top of your screen. Hover
          to see everything. Ask, and it gets it done.
        </p>
        <div className="lp-cta-row">
          <div className="lp-split-cta">
            <a href="#install" data-landing-id="L018">Get Notchfolk free</a>
            <div className="lp-hero-disclosure">
              <Disclosure landingId="L019" label="⌄">
                <code>$ {INSTALL_COMMAND}</code>
                <p>
                  Run this in your own terminal; this page does not install
                  anything. One command, no root, no compiler — then log out
                  and back in so GNOME loads the extension.
                </p>
              </Disclosure>
            </div>
          </div>
          <a className="lp-btn-dark" href="#features" data-landing-id="L020">
            See it in action <span aria-hidden="true">⌄</span>
          </a>
        </div>
        <p className="lp-avail">
          <span>Available on Linux with GNOME 46 to 51</span>
          <span aria-hidden="true">·</span>
          <span>Free and open source</span>
          <span aria-hidden="true">·</span>
          <a href="https://github.com/galyarderlabs/notchfolk" data-landing-id="L021">
            <span aria-hidden="true" style={{color: '#ffd60a'}}>★</span> Star on GitHub
          </a>
        </p>
        <p className="lp-works">Works with the AI you already use.</p>
        <div className="lp-ai-row" aria-hidden="true">
          {AI_TILES.map(tile => (
            <div className="lp-ai-tile" key={tile.name} title={tile.name}>
              <Image src={assetPath(tile.icon)} alt="" width={34} height={34} />
            </div>
          ))}
        </div>
        {demo}
      </div>
    </section>
  );
}
