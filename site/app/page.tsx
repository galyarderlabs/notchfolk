// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import Image from 'next/image';
import { IslandDemo } from '../components/island/IslandDemo';
import { assetPath } from '../lib/paths';

export default function Home() {
  return (
    <main>
      <Image src={assetPath('icon.svg')} alt="" width={64} height={64} />
      <h1>The notch your desktop never had.</h1>
      <p>Notchfolk 1.9.0 for Linux/GNOME.</p>
      <IslandDemo />
      <a href="/notchfolk/changelog/">Read the changelog</a>
    </main>
  );
}
