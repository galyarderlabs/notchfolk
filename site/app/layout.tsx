// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { assetPath } from '../lib/paths';
import './globals.css';

const banner = `https://galyarderlabs.github.io${assetPath('images/banner.png')}`;

export const metadata: Metadata = {
  metadataBase: new URL('https://galyarderlabs.github.io/notchfolk/'),
  title: 'Notchfolk 1.9.0: a dynamic island for Linux/GNOME',
  description:
    'Notchfolk 1.9.0 for Linux with GNOME Shell 46–51. Your music, calls and AI agents, alive at the top of your screen. Free and open source.',
  alternates: { canonical: 'https://galyarderlabs.github.io/notchfolk/' },
  openGraph: {
    title: 'Notchfolk: the notch your desktop never had',
    description:
      'Notchfolk 1.9.0 for Linux with GNOME Shell 46–51. Free and open source.',
    url: 'https://galyarderlabs.github.io/notchfolk/',
    siteName: 'Notchfolk',
    type: 'website',
    images: [{ url: banner, width: 2240, height: 1120, alt: 'Notchfolk banner' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Notchfolk: the notch your desktop never had',
    description:
      'Notchfolk 1.9.0 for Linux with GNOME Shell 46–51. Free and open source.',
    images: [{ url: banner, width: 2240, height: 1120, alt: 'Notchfolk banner' }],
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href={assetPath('island/real-scoped.css')} />
      </head>
      <body>{children}</body>
    </html>
  );
}
