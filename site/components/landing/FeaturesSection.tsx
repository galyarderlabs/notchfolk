// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Image from 'next/image';
import type {ReactNode} from 'react';
import {assetPath} from '../../lib/paths';
import {SectionHeading} from './SectionHeading';

export function FeaturesSection({demo}: {demo: ReactNode}) {
  return (
    <section className="lp-section" id="features">
      <div className="lp-wrap">
        <div className="lp-head-split">
          <SectionHeading
          eyebrow="Features"
          title={<>Everything Notchfolk does, <span className="lp-dim">playing live.</span></>}
          description="This is the real island, not a video. Watch each part play, or click into the desktop and try it yourself."
          />
        </div>
        {demo}
        <div className="lp-feature-fixtures">
          <article className="lp-card lp-fixture-card" data-landing-id="L072">
            <Image src={assetPath('covers/sunset.webp')} alt="Album cover art in the island's colour" width={600} height={600} />
            <h3>01 · Lyrics, in time</h3>
            <p>Any player. The island widens and takes the cover’s colour.</p>
          </article>
          <article className="lp-card lp-fixture-card" data-landing-id="L073">
            <h3>TELEGRAM-DESKTOP</h3>
            <p><b style={{color: '#fff'}}>galyarder</b> · build-nya udah hijau, cek deh</p>
            <small>09:38 · Illustrative fixture — no provider or desktop is connected</small>
          </article>
          <article className="lp-card lp-fixture-card" data-landing-id="L074">
            <h3>GITHUB</h3>
            <p><b style={{color: '#fff'}}>galyarderlabs/notchfolk</b> · run 42 passed · deploy finished</p>
            <small>09:40 · Illustrative fixture — no provider or desktop is connected</small>
          </article>
          <article className="lp-card lp-fixture-card" data-landing-id="L075">
            <h3>CLAUDE CODE</h3>
            <p>needs you · Allow Bash(git push origin main)?</p>
            <small>now · Illustrative fixture — no provider or desktop is connected</small>
          </article>
          <article className="lp-card lp-fixture-card" data-landing-id="L076">
            <Image src={assetPath('images/music.png')} alt="The music page with cover art and controls" width={1200} height={675} />
            <h3>Music, any player</h3>
            <p>Cover art, controls and output, without leaving the notch.</p>
          </article>
          <article className="lp-card lp-fixture-card" data-landing-id="L077">
            <Image src={assetPath('covers/tide.webp')} alt="A second cover, its colour taken by the island" width={600} height={600} />
            <h3>Your day at a glance</h3>
            <p>Calendar, reminders, usage and vitals — one hover away.</p>
          </article>
        </div>
      </div>
    </section>
  );
}
