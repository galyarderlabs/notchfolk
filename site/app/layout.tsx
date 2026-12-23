// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { assetPath } from '../lib/paths';
import './globals.css';

export const metadata: Metadata = {
  title: 'Notchfolk: a dynamic island for GNOME',
  description: 'Notchfolk 1.9.0 for Linux with GNOME. Free and open source.',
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
