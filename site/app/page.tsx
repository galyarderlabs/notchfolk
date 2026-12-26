import {Sea} from '@/components/Sea';
import {NotchfolkProvider} from '@/components/island/Island';
import {Nav} from '@/components/sections/Nav';
import {Hero} from '@/components/sections/Hero';
import {Demo} from '@/components/sections/Demo';
import {Look} from '@/components/sections/Look';
import {Stage} from '@/components/sections/Stage';
import {Assistant} from '@/components/sections/Assistant';
import {Pages} from '@/components/sections/Pages';
import {Light} from '@/components/sections/Light';
import {Install} from '@/components/sections/Install';
import {Faq} from '@/components/sections/Faq';
import {Closing} from '@/components/sections/Closing';
import {Footer} from '@/components/sections/Footer';
import {RELEASE, REPO, SITE} from '@/lib/site';

/** What Notchfolk is, for search engines: a free app for GNOME on Linux . No ratings or reviews, as there are none to give. */
const SOFTWARE = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Notchfolk',
  alternateName: ['Notchfolk for GNOME'],
  description: 'Free, open-source island for GNOME Shell 46 to 51 on Linux: prayer, weather, water and calories beside music and calls, vitals and router costs while you work, and AI agents that ask before they act.',
  applicationCategory: 'UtilitiesApplication',
  operatingSystem: 'Linux (GNOME Shell 46–51)',
  softwareVersion: RELEASE.version,
  offers: {'@type': 'Offer', price: '0', priceCurrency: 'USD'},
  license: 'https://www.gnu.org/licenses/gpl-3.0.html',
  url: SITE,
  downloadUrl: RELEASE.download,
  image: `${SITE}og.png`,
  screenshot: `${SITE}og.png`,
  author: {'@type': 'Organization', name: 'Galyarder Labs', url: 'https://github.com/galyarderlabs'},
  sameAs: [REPO],
};

export default function Page() {
  return (
    // The demo island greets first, as the product does on load.
    <NotchfolkProvider init={{presentation: 'hello', sounds: true}}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(SOFTWARE).replace(/</g, '\\u003c')}} />
      <Sea />
      <Nav />
      <main className="overflow-x-clip">
        <Hero />
        <Demo />
        <Look />
        <Stage />
        <Assistant />
        <Pages />
        <Light />
        <Install />
        <Faq />
        <Closing />
      </main>
      <Footer />
    </NotchfolkProvider>
  );
}
