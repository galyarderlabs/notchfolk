// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Image from 'next/image';
import type {ReactNode} from 'react';
import {assetPath} from '../../lib/paths';
import {RELEASE} from '../../lib/release.server';
import {SectionHeading} from './SectionHeading';

export function LookSection({island, caption, chips}: {island: ReactNode; caption: ReactNode; chips: ReactNode}) {
  return (
    <section className="lp-section" id="new">
      <div className="lp-wrap">
        <div className="lp-head-center">
          <SectionHeading
          eyebrow="Black or glass"
          title={<>Notchfolk, made <span className="lp-dim">of glass.</span></>}
          description="Your wallpaper shows through, and the edge catches the light. Every picture here is Notchfolk itself, on a real desktop."
          />
        </div>
        <div style={{textAlign: 'center', marginTop: 34, marginBottom: 4}}>
          <span className="lp-badge-plain">
            Notchfolk {RELEASE.version} · out 22 Dec 2026
          </span>
        </div>
        <div className="lp-desktop" data-landing-id="L051" style={{marginTop: 48}}>
          <Image
            className="lp-desktop-bg"
            src={assetPath('shots/desktop-rest.webp')}
            alt="Notchfolk at rest on a real desktop, a slim pill over the wallpaper"
            width={1600}
            height={900}
          />
          <div className="lp-desktop-shade" aria-hidden="true" />
          <div className="lp-topbar" aria-hidden="true">
            <div className="lp-topbar-dots"><i /><b /><b /></div>
            <span>10:52</span>
            <span>60%</span>
          </div>
          <div className="lp-island-slot">{island}</div>
        </div>
        <p className="lp-caption" data-landing-id="L052">{caption}</p>
        {chips}
        <div className="lp-mini-grid">
          <article className="lp-card lp-mini">
            <Image src={assetPath('shots/desktop-lyrics.webp')} alt="Notchfolk in clear glass over a forest wallpaper, showing lyrics" width={1600} height={900} />
            <h3>Clear glass</h3>
            <p>
              The island shows what’s behind it, softly blurred, and bends the
              light at its edge. White text stays sharp on any wallpaper.
            </p>
          </article>
          <article className="lp-card lp-mini">
            <div className="lp-notch-crop">
              <Image src={assetPath('images/notch.png')} alt="Notchfolk as a floating pill below the top of the screen" width={488} height={62} />
            </div>
            <h3>A pill, if you like</h3>
            <p>
              Round all over, floating just below the top. Alerts grow down out
              of it. The notch stays the default.
            </p>
          </article>
          <article className="lp-card lp-mini">
            <h3>A Large size</h3>
            <p>
              The open island 720 px wide and every page taller. More fits at
              once; the text keeps its size.
            </p>
            <div className="lp-size-pills" aria-hidden="true">
              <span><b>Regular</b> 600 px</span>
              <span><b>Large</b> 720 px</span>
            </div>
          </article>
          <article className="lp-card lp-mini">
            <Image src={assetPath('shots/desktop-devices.webp')} alt="The Devices page listing Bluetooth batteries on a real desktop" width={1600} height={900} />
            <h3>Your Bluetooth batteries</h3>
            <p>
              A Devices page with each connected device and its battery, and an
              alert when earbuds, a mouse or a keyboard runs low.
            </p>
          </article>
          <article className="lp-card lp-mini">
            <h3>On every display</h3>
            <p>
              Each display shows the island and its alerts. Point at one, and
              the island comes to you.
            </p>
          </article>
          <article className="lp-card lp-mini">
            <h3>A shortcut for every page</h3>
            <p>
              Give any page keys of its own. In the open island, Ctrl+Tab moves
              on and Ctrl+1 to 9 picks a page.
            </p>
            <p style={{marginTop: 16}} aria-hidden="true">
              <span className="lp-kbd">Ctrl</span>+<span className="lp-kbd">Tab</span>
              &nbsp;&nbsp;
              <span className="lp-kbd">Ctrl</span>+<span className="lp-kbd">1–9</span>
            </p>
          </article>
          <article className="lp-card lp-mini">
            <h3>The date by the clock</h3>
            <p>
              “Fri 6” before the time, if you want it. It steps aside for
              music, a call or the timer.
            </p>
            <div className="lp-date-visual" aria-hidden="true">
              <span className="lp-date-pill">
                <span className="lp-date-day">Fri 6</span>
                <span className="lp-date-clock">10:54</span>
                <span className="lp-date-bars"><i /><i /><i /><i /></span>
              </span>
              <span className="lp-date-note">steps aside for music, a call or the timer</span>
            </div>
          </article>
          <article className="lp-card lp-mini">
            <Image src={assetPath('shots/desktop-charging.webp')} alt="A charging alert growing out of the island" width={1600} height={900} />
            <h3>Alerts that grow out of it</h3>
            <p>
              Charging, volume, a message — each one swells out of the notch
              and settles back, instead of covering your work.
            </p>
          </article>
          <article className="lp-card lp-mini">
            <Image src={assetPath('shots/desktop-assistant.webp')} alt="The assistant open in the island on a real desktop" width={1600} height={900} />
            <h3>Make it yours</h3>
            <p>
              Black or glass, notch or pill, regular or large — the island
              takes the shape of your desktop, and stays out of the way.
            </p>
          </article>
        </div>
        <div className="lp-look-foot">
          <p data-landing-id="L056">
            <b>Make it yours.</b> Twenty-five shapes, from a circle to a cat or
            a rocket, in their own colours or any of yours.
          </p>
          <a className="lp-text-link" href="/notchfolk/changelog/" data-landing-id="L059">
            Full changelog ›
          </a>
        </div>
      </div>
    </section>
  );
}
