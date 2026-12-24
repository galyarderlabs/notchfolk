// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import type {ReactNode} from 'react';

// Shared semantic section header: hairline eyebrow, then the title. The
// title is a ReactNode so a section can render the observed white heading
// with its grey tail (for example <>Black or <span>glass</span></>).
export function SectionHeading({eyebrow, title, description}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
}) {
  return (
    <header>
      <p className="flex items-center gap-3 text-xs font-semibold tracking-[0.18em] text-zinc-400 uppercase">
        <span aria-hidden="true" className="h-px w-8 bg-zinc-700" />
        {eyebrow}
      </p>
      <h2 className="mt-5 text-5xl font-semibold tracking-[-0.045em] text-white sm:text-7xl">
        {title}
      </h2>
      {description ? (
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-zinc-400">{description}</p>
      ) : null}
    </header>
  );
}
