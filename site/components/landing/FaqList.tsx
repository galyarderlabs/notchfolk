// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import type {ReactNode} from 'react';
import {Disclosure} from './Disclosure';

export type FaqItem = {id: string; question: string; answer: ReactNode};

export function FaqList({items}: {items: readonly FaqItem[]}) {
  return (
    <div className="lp-card lp-faq-list">
      {items.map(item => (
        <Disclosure key={item.id} landingId={item.id} label={item.question} heading>
          {item.answer}
        </Disclosure>
      ))}
    </div>
  );
}
