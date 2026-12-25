'use client';

// The closed island, in every screen and section, desktop and phone alike: the mock music
// banner on the left, the assistant in the middle, the music wave on the right — no clock,
// no date, no timer. Hovering or tapping it opens the assistant (Island.tsx), as in the
// product; the features open from the text buttons below the demo and the tabs once expanded.

import {TRACKS} from './data';
import {useNotchfolk} from './store';
import {BotCanvas} from './BotCanvas';
import {MusicBars} from './widgets';

export function Compact() {
  const shape = useNotchfolk(s => s.bot.shape);
  const color = useNotchfolk(s => s.bot.color);
  const track = useNotchfolk(s => s.track);
  const playing = useNotchfolk(s => s.playing);
  return (
    <div className="notchfolk-compact-row" style={{width: 140, height: 34, display: 'grid', gridTemplateColumns: '1fr auto 1fr', padding: '0 12px'}} aria-label="Assistant">
      <span style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-start'}}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={TRACKS[track].cover} width={21} height={21} alt="Mock album cover" style={{borderRadius: 6, opacity: playing ? 1 : 110 / 255, display: 'block'}} />
      </span>
      <BotCanvas size={22} shape={shape} color={color} form="listening" follow={false} />
      <span style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end'}}>
        <MusicBars playing={playing} height={14} />
      </span>
    </div>
  );
}
