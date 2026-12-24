// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Image from 'next/image';
import {assetPath} from '../../lib/paths';
import {RELEASE} from '../../lib/release.server';

const PRODUCT = [
  {id: 'L147', label: 'Live demo', href: '#features'},
  {id: 'L148', label: 'What’s new', href: '#new'},
  {id: 'L149', label: 'Features', href: '#features'},
  {id: 'L150', label: 'Assistant', href: '#assistant'},
  {id: 'L151', label: 'Pages', href: '#pages'},
  {id: 'L152', label: 'Install', href: '#install'},
] as const;

const RESOURCES = [
  {id: 'L153', label: 'Installation guide', href: 'https://github.com/galyarderlabs/notchfolk/blob/main/docs/install.md'},
  {id: 'L154', label: 'Releases', href: 'https://github.com/galyarderlabs/notchfolk/releases'},
  {id: 'L155', label: 'Changelog', href: '/notchfolk/changelog/'},
  {id: 'L156', label: 'Privacy', href: 'https://github.com/galyarderlabs/notchfolk/blob/main/SECURITY.md#what-leaves-your-computer'},
  {id: 'L157', label: 'D-Bus API', href: 'https://github.com/galyarderlabs/notchfolk/blob/main/docs/dbus-api.md'},
] as const;

const PROJECT = [
  {id: 'L158', label: 'Source code', href: 'https://github.com/galyarderlabs/notchfolk'},
  {id: 'L159', label: 'Report an issue', href: 'https://github.com/galyarderlabs/notchfolk/issues'},
  {id: 'L160', label: 'Contributing', href: 'https://github.com/galyarderlabs/notchfolk/blob/main/CONTRIBUTING.md'},
  {id: 'L161', label: 'Security', href: 'https://github.com/galyarderlabs/notchfolk/blob/main/SECURITY.md'},
  {id: 'L162', label: 'Licence', href: 'https://github.com/galyarderlabs/notchfolk/blob/main/LICENSE'},
] as const;

function FooterCol({title, items}: {title: string; items: readonly {id: string; label: string; href: string}[]}) {
  return (
    <nav className="lp-footer-col" aria-label={title}>
      <h3>{title}</h3>
      <ul>
        {items.map(item => (
          <li key={item.id}>
            <a href={item.href} data-landing-id={item.id}>{item.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function ClosingFooter() {
  return (
    <>
      <section className="lp-closing">
        <Image
          className="lp-closing-bg"
          src={assetPath('images/footer.png')}
          alt=""
          width={2240}
          height={1120}
          aria-hidden="true"
        />
        <h2>Look up.</h2>
        <p className="lp-sub">
          The best seat on your screen has been holding a clock.
          <br />
          Give it something to do.
        </p>
        <div className="lp-cta-row">
          <a className="lp-btn-white" href="#install" data-landing-id="L143">
            Get Notchfolk free
          </a>
          <a
            className="lp-btn-dark"
            href="https://github.com/galyarderlabs/notchfolk"
            data-landing-id="L144"
          >
            ★ Star on GitHub
          </a>
        </div>
        <div className="lp-closing-notch" aria-hidden="true">Notchfolk.</div>
      </section>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <div className="lp-footer-grid">
            <div>
              <div className="lp-footer-brand">
                <Image src={assetPath('icon.svg')} alt="" width={26} height={26} />
                Notchfolk.
              </div>
              <p className="lp-footer-desc">
                The notch your desktop never had, on Linux with GNOME. Free
                and open source.
              </p>
              <p className="lp-footer-ver">v{RELEASE.version} · 22 Dec 2026</p>
              <div className="lp-footer-pills">
                <a href="https://github.com/galyarderlabs/notchfolk" data-landing-id="L145">
                  galyarderlabs/notchfolk
                </a>
                <a href="https://sociabuzz.com/galyarderlabs/tribe" data-landing-id="L146">
                  Buy me a coffee
                </a>
              </div>
            </div>
            <FooterCol title="Product" items={PRODUCT} />
            <FooterCol title="Resources" items={RESOURCES} />
            <FooterCol title="Project" items={PROJECT} />
          </div>
          <div className="lp-footer-base">
            <span>© 2026</span>
            <a href="https://github.com/galyarderlabs" data-landing-id="L163">galyarderlabs</a>
            <span>· GPL-3.0-or-later</span>
          </div>
        </div>
      </footer>
    </>
  );
}
