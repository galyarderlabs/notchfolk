import type {Metadata, Viewport} from 'next';
import localFont from 'next/font/local';
import {JetBrains_Mono} from 'next/font/google';
import './globals.css';
import {asset} from '@/lib/asset';
import {SITE} from '@/lib/site';

const inter = localFont({
  src: '../public/fonts/Inter.woff2',
  variable: '--font-inter',
  display: 'swap',
  weight: '100 900',
});

// Commands, and everything set in type; downloaded at build time and served with the site.
const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

// The picture link previews show (Threads, X, Reddit, Discord, WhatsApp, ...): 1200×630, a JPEG small enough for WhatsApp.
const preview = {
  url: `${SITE}og.png`, width: 2240, height: 1010,
  alt: 'Notchfolk: your day, your body and your agents in the GNOME top bar. Free and open source, for Linux with GNOME',
};
// Says GNOME up front, so search engines tell this Notchfolk from other apps of the same name.
const title = 'Notchfolk for GNOME: your day, your body, your agents in the top bar';
const description = 'Free, open-source island for GNOME Shell 46 to 51 on Linux: prayer, weather, water and calories beside music and calls, vitals and router costs while you work, and AI agents that ask before they act.';
const short = 'Prayer, weather, water, vitals, router costs and AI agents that ask first — one glance at the top bar. Free and open source.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title,
  description,
  // The page itself, ahead of copies of the repository in search results.
  alternates: {canonical: SITE},
  openGraph: {
    title,
    description: short,
    url: SITE,
    siteName: 'Notchfolk',
    type: 'website',
    images: [preview],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description: short,
    images: [preview],
  },
  icons: {icon: asset('/favicon.png')},
};

export const viewport: Viewport = {
  themeColor: '#04070d',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`}>
      <body className="font-sans antialiased">
        {/* Without script nothing would ever arrive into view: show it all as it is. */}
        <noscript>
          <style>{'.words .w,.rise{opacity:1!important}'}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
