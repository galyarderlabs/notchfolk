// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {SectionHeading} from './SectionHeading';

const ITEMS = [
  {
    icon: '🔒',
    bg: 'linear-gradient(180deg, #4da3ff, #0a5cff)',
    title: 'Private',
    body: 'No server, no telemetry. Your data stays on your computer.',
  },
  {
    icon: '>_',
    bg: 'linear-gradient(180deg, #3a3a40, #17181c)',
    title: 'In your control',
    body: 'Nothing changes your computer until you press Run.',
  },
  {
    icon: '⬇',
    bg: 'linear-gradient(180deg, #5ee08a, #1faa4d)',
    title: 'Open source',
    body: 'GPL-3.0. Every line on GitHub, updated almost daily.',
  },
] as const;

export function CraftSection() {
  return (
    <section className="lp-section" id="craft">
      <div className="lp-wrap">
        <div className="lp-head-center">
          <SectionHeading
          eyebrow="Built right"
          title={<>Light enough <span className="lp-dim">to forget it’s there.</span></>}
          />
        </div>
        <div className="lp-stats">
          <div className="lp-stat">
            <b>11 MB</b>
            <span>memory on Linux</span>
          </div>
          <div className="lp-stat">
            <b>0%</b>
            <span>CPU when idle</span>
          </div>
          <div className="lp-stat">
            <b>0</b>
            <span>frames dropped by Notchfolk</span>
          </div>
        </div>
        <p className="lp-measured">
          Measured with Notchfolk 1.8.0 on Linux: the background service on
          GNOME 50, under 0.2% of one core. Frames are over 66 openings,
          closings and page changes at 60 Hz. Closed and idle, Notchfolk draws
          nothing at all.
        </p>
        <div className="lp-craft-grid">
          {ITEMS.map(item => (
            <article className="lp-craft-item" key={item.title}>
              <div className="lp-craft-icon" style={{background: item.bg}} aria-hidden="true">
                {item.icon}
              </div>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
