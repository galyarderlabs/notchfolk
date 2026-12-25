'use client';

// The closed island, in every screen and section, desktop and phone alike: the mock music
// banner on the left, the assistant in the middle, the music wave on the right. The clock and
// date beside the assistant are a setting (the toggle below the demo): off by default, and
// when shown the notch widens to fit them, clock left of the assistant, date right of it.
// Hovering or tapping it opens the assistant (Island.tsx), never the expanded island, as in
// the product; the features open from the text buttons below the demo and the tabs once open.

import {TRACKS} from './data';
import {useClockDate, useNotchfolk} from './store';
import {BotCanvas} from './BotCanvas';
import {MusicBars, clock, useNow} from './widgets';

export function Compact() {
  const shape = useNotchfolk(s => s.bot.shape);
  const color = useNotchfolk(s => s.bot.color);
  const track = useNotchfolk(s => s.track);
  const playing = useNotchfolk(s => s.playing);
  const told = useNotchfolk(s => s.clock);
  const showClockDate = useClockDate(s => s.show);
  const date = new Date(useNow(1000));
  const side = {display: 'inline-flex', alignItems: 'center', gap: 10} as const;
  const text = {fontSize: 13, fontWeight: 600, color: '#fff', whiteSpace: 'nowrap'} as const;
  return (
    <div className="notchfolk-compact-row" style={{width: showClockDate ? 232 : 140, height: 34, display: 'grid', gridTemplateColumns: '1fr auto 1fr', padding: '0 12px'}} aria-label="Assistant">
      <span style={{...side, justifyContent: 'flex-start'}}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={TRACKS[track].cover} width={21} height={21} alt="Mock album cover" style={{borderRadius: 6, opacity: playing ? 1 : 110 / 255, display: 'block'}} />
        {showClockDate && <span className="tnum" style={text}>{told ?? clock(date)}</span>}
      </span>
      <BotCanvas size={22} shape={shape} color={color} form="listening" follow={false} />
      <span style={{...side, justifyContent: 'flex-end'}}>
        {showClockDate && (
          <span className="tnum" style={text}>
            {String(date.getDate()).padStart(2, '0')}/{String(date.getMonth() + 1).padStart(2, '0')}
          </span>
        )}
        <MusicBars playing={playing} height={14} />
      </span>
    </div>
  );
}
