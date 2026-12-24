// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {assetPath} from '../lib/paths';
import {RELEASE} from '../lib/release.server';
import {SiteHeader} from '../components/landing/SiteHeader';
import {HeroSection} from '../components/landing/HeroSection';
import {HeroDemo} from '../components/landing/HeroDemo';
import {LookFeaturesDemo} from '../components/landing/LookFeaturesDemo';
import {AssistantSection} from '../components/landing/AssistantSection';
import {PagesSection} from '../components/landing/PagesSection';
import {PagesDemo} from '../components/landing/PagesDemo';
import {CraftSection} from '../components/landing/CraftSection';
import {InstallSection} from '../components/landing/InstallSection';
import {InstallActions} from '../components/landing/InstallActions';
import {FaqSection} from '../components/landing/FaqSection';
import {ClosingFooter} from '../components/landing/ClosingFooter';

const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Notchfolk',
  applicationCategory: 'UtilitiesApplication',
  operatingSystem: 'Linux (GNOME Shell 46–51)',
  softwareVersion: RELEASE.version,
  datePublished: RELEASE.published,
  downloadUrl: RELEASE.url,
  image: `https://galyarderlabs.github.io${assetPath('images/banner.png')}`,
  offers: {'@type': 'Offer', price: '0', priceCurrency: 'USD'},
  license: 'https://www.gnu.org/licenses/gpl-3.0.html',
};

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="landing-main">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{__html: JSON.stringify(JSON_LD)}}
        />
        <HeroSection demo={<HeroDemo />} />
        <LookFeaturesDemo />
        <AssistantSection />
        <PagesSection demo={<PagesDemo />} />
        <CraftSection />
        <InstallSection actions={<InstallActions />} />
        <FaqSection />
        <ClosingFooter />
      </main>
    </>
  );
}
