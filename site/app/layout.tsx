// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import type {Metadata, Viewport} from 'next';
import type {ReactNode} from 'react';
import {assetPath} from '../lib/paths';
import {RELEASE} from '../lib/release.server';
import './globals.css';

const TITLE = 'Notchfolk: the notch your desktop never had';
const DESCRIPTION =
  `Notchfolk ${RELEASE.version} for Linux with GNOME Shell 46–51. Your music, ` +
  'calls and AI agents, alive at the top of your screen. Free and open source.';

export const metadata: Metadata = {
  metadataBase: new URL('https://galyarderlabs.github.io/notchfolk/'),
  title: TITLE,
  description: DESCRIPTION,
  alternates: {canonical: '/notchfolk/'},
  icons: {icon: assetPath('icon.svg')},
  openGraph: {
    type: 'website',
    siteName: 'Notchfolk',
    title: TITLE,
    description: DESCRIPTION,
    url: '/notchfolk/',
    images: [
      {
        url: assetPath('images/banner.png'),
        width: 2240,
        height: 1120,
        alt: 'Notchfolk — the notch your desktop never had',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: [assetPath('images/banner.png')],
  },
};

export const viewport: Viewport = {
  themeColor: '#08090b',
  colorScheme: 'dark',
};

export default function RootLayout({children}: Readonly<{children: ReactNode}>) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href={assetPath('island/real-scoped.css')} />
      </head>
      <body>{children}</body>
    </html>
  );
}
