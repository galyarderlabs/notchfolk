// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import { Landing } from '../components/landing/Landing';
import { INSTALL_COMMAND, RELEASE } from '../lib/release.server';
import { assetPath } from '../lib/paths';

// The IslandDemo contexts now live inside Landing (hero/look/features/pages),
// each island with its own createDemoContext instance.
export default function Home() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Notchfolk',
    description: 'Notchfolk 1.9.0 for Linux/GNOME. The notch your desktop never had.',
    operatingSystem: 'Linux (GNOME Shell 46–51)',
    softwareVersion: RELEASE.version,
    downloadUrl: RELEASE.url,
    image: `https://galyarderlabs.github.io${assetPath('images/banner.png')}`,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <link rel="icon" href={assetPath('icon.svg')} />
      <Landing release={RELEASE} installCommand={INSTALL_COMMAND} />
    </>
  );
}
