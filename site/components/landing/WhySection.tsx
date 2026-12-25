// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import Image from 'next/image';
import {useState} from 'react';
import {assetPath} from '../../lib/paths';
import {SectionHeading} from './SectionHeading';

const PAINS = [
  'Volume blocks your video',
  'Messages cover your work',
  'Music hides a window away',
  'Agents wait in a terminal',
] as const;

export function WhySection() {
  const [withNotchfolk, setWithNotchfolk] = useState(false);
  return (
    <section className="lp-section" id="why">
      <div className="lp-wrap">
        <div className="lp-head-center">
          <SectionHeading
          eyebrow="Why Notchfolk"
          title={<>Everything that needs you, <span className="lp-dim">in one place.</span></>}
          description="No more pop-ups over your work. Notchfolk brings it all to the notch, where you already look."
          />
        </div>
        <div className="lp-why-center">
          <div className="lp-toggle" role="radiogroup" aria-label="Compare with and without Notchfolk">
            <label>
              <input
                type="radio"
                name="why-compare"
                data-landing-id="L060"
                checked={!withNotchfolk}
                onChange={() => setWithNotchfolk(false)}
              />
              <span>Without Notchfolk</span>
            </label>
            <label>
              <input
                type="radio"
                name="why-compare"
                data-landing-id="L061"
                checked={withNotchfolk}
                onChange={() => setWithNotchfolk(true)}
              />
              <span>With Notchfolk</span>
            </label>
          </div>
        </div>

        <div className="lp-desktop lp-why-desktop">
          <div className="lp-topbar" aria-hidden="true">
            <div className="lp-topbar-dots"><i /><b /><b /></div>
            <span>Wed 29 Oct&nbsp;&nbsp;14:20</span>
            <span>60%</span>
          </div>
          {withNotchfolk ? (
            <>
              <div className="lp-why-pill lp-notch-crop">
                <Image
                  src={assetPath('images/notch.png')}
                  alt="Notchfolk at rest: the time, and what is playing, in one slim pill"
                  width={488}
                  height={62}
                />
              </div>
              <div className="lp-browser" aria-hidden="true">
                <div className="lp-browser-bar">
                  <div className="lp-browser-url">youtube.com/watch</div>
                </div>
                <div className="lp-browser-body" />
              </div>
            </>
          ) : (
            <>
              <div className="lp-browser" aria-hidden="true">
                <div className="lp-browser-bar">
                  <div className="lp-browser-url">youtube.com/watch</div>
                </div>
                <div className="lp-browser-body" />
              </div>
              <div className="lp-pop" style={{left: '6%', top: 84}}>
                <span className="lp-pop-num" aria-hidden="true">1</span>
                <b>Volume</b>
                <small>right over the video</small>
              </div>
              <div className="lp-pop" style={{right: '5%', top: 150}}>
                <span className="lp-pop-num" aria-hidden="true">2</span>
                <b>Ana</b> · Lunch at 12? I booked the place by the park.
                <small>now</small>
              </div>
              <div className="lp-pop" style={{left: '8%', bottom: 44}}>
                <span className="lp-pop-num" aria-hidden="true">3</span>
                <b>Low Tide</b> — Harbour Lights
                <small>Spotify, a window away</small>
              </div>
              <div className="lp-pop" style={{right: '7%', bottom: 60}}>
                <span className="lp-pop-num" aria-hidden="true">4</span>
                <b>~/shop — claude</b>
                <small>● Bash(git push origin main) · waiting for you · 23 min</small>
              </div>
            </>
          )}
        </div>

        <div className="lp-why-list">
          {PAINS.map((pain, index) => (
            <div key={pain}><b aria-hidden="true">{index + 1}</b>{pain}</div>
          ))}
        </div>
      </div>
    </section>
  );
}
