'use client';

// The closed island, in every screen and section, desktop and phone alike: compact only,
// the assistant alone in the middle — no clock, no date, no timer, no cover, no bars.
// Hovering or tapping it opens the assistant (Island.tsx), as in the product; the features
// open from the text buttons below the demo and the tabs once it is expanded.

import {useNotchfolk} from './store';
import {BotCanvas} from './BotCanvas';

export function Compact() {
  const shape = useNotchfolk(s => s.bot.shape);
  const color = useNotchfolk(s => s.bot.color);
  return (
    <div className="notchfolk-compact-row" style={{width: 92, height: 34, justifyContent: 'center', padding: 0}} aria-label="Assistant">
      <BotCanvas size={22} shape={shape} color={color} form="listening" follow={false} />
    </div>
  );
}
