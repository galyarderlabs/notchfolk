// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import type {ReactNode} from 'react';
import {RELEASE} from '../../lib/release.server';
import {SectionHeading} from './SectionHeading';

export function InstallSection({actions}: {actions: ReactNode}) {
  return (
    <section className="lp-section" id="install">
      <div className="lp-wrap">
        <div className="lp-head-center">
          <SectionHeading
          eyebrow="Get Notchfolk"
          title={<>Up and running <span className="lp-dim">in a minute.</span></>}
          description="On Linux with GNOME 46 to 51, on 64-bit Intel or AMD."
          />
        </div>
        <div style={{textAlign: 'center', marginTop: 36}}>
          <span className="lp-badge-plain" data-landing-id="L123">
            Linux · GNOME Shell 46–51 · x86_64
          </span>
        </div>
        <div className="lp-install-card lp-install-wide">
          <div className="lp-install-num" aria-hidden="true">1</div>
          <h3>Run one command</h3>
          <p>No root, no compiler, nothing to clone.</p>
          {actions}
        </div>
        <div className="lp-install-grid">
          <div className="lp-install-card">
            <div className="lp-install-num" aria-hidden="true">2</div>
            <h3>Log out and back in</h3>
            <p>GNOME loads new extensions at login.</p>
          </div>
          <div className="lp-install-card">
            <div className="lp-install-num" aria-hidden="true">3</div>
            <h3>Look up</h3>
            <p>Hover the clock. Super+I to ask, Super+V for your calendar.</p>
          </div>
        </div>
        <div className="lp-also">
          <span>Also as</span>
          <a href={RELEASE.deb} data-landing-id="L126">.deb <small>· Ubuntu, Debian</small></a>
          <a href={RELEASE.rpm} data-landing-id="L127">.rpm <small>· Fedora</small></a>
          <a
            href="https://github.com/galyarderlabs/notchfolk/tree/main/packaging/aur"
            data-landing-id="L128"
          >
            PKGBUILD <small>· Arch (not published to AUR)</small>
          </a>
          <a href={RELEASE.tarball} data-landing-id="L129">From source <small>· tarball</small></a>
        </div>
      </div>
    </section>
  );
}
