// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import {useId, useState, type ReactNode} from 'react';

// Shared local disclosure used by the hero, Look, Install, and FAQ. The
// button carries the record's data-landing-id and a unique
// aria-expanded/aria-controls relationship; the panel stays in document
// flow and is hidden until opened.
export function Disclosure({landingId, label, heading = false, children}: {
  landingId: string;
  label: string;
  heading?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId().replace(/:/g, '');
  const panel = `disclosure-${id}`;
  const button = <button type="button" data-landing-id={landingId} aria-expanded={open}
    aria-controls={panel} onClick={() => setOpen(value => !value)}>{label}</button>;
  return <div>
    {heading ? <h3>{button}</h3> : button}
    <div id={panel} hidden={!open}>{children}</div>
  </div>;
}
