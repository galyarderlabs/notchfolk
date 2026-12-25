'use client';

import type {CSSProperties, ReactNode} from 'react';
import {useSeen} from '@/lib/useSeen';

/** A headline whose words come in one after another; `dim` is the rest of the thought, in the sea's blue. */
export function Headline({lead, dim, as: Tag = 'h2', className = ''}: {lead: string; dim?: string; as?: 'h1' | 'h2'; className?: string}) {
  const [ref, seen] = useSeen<HTMLHeadingElement>({margin: '0px 0px -8% 0px'});
  let i = 0;
  const words = (text: string) => text.split(' ').flatMap((word, n) => [
    n ? ' ' : '', <span key={word + n} className="w" style={{'--i': i++} as CSSProperties}>{word}</span>,
  ]);
  return (
    <Tag ref={ref} data-quiet className={`display words mx-auto w-fit text-center ${seen ? 'in' : ''} ${className}`}>
      {words(lead)}
      {dim && <> <span className="text-tide">{words(dim)}</span></>}
    </Tag>
  );
}

/** A section's opening: its headline, and under it what it is about. */
export function Opening({lead, dim, children}: {lead: string; dim?: string; children: ReactNode}) {
  return (
    <div>
      <Headline lead={lead} dim={dim} className="max-w-[15em] text-[clamp(2.6rem,6.2vw,5.4rem)]" />
      <div data-quiet className="mx-auto mt-6 w-fit max-w-[34em] text-pretty text-center text-[17px] leading-[1.6] text-soft sm:text-[18px]">{children}</div>
    </div>
  );
}
