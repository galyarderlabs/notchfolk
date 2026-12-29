'use client';

// The closed island, in every screen and section, desktop and phone alike: the mock music
// banner on the left, the assistant in the middle, the music wave on the right. The clock and
// date beside the assistant are a setting (the toggle below the demo): off by default, and
// their room stays either way — the notch keeps its full width with the clock's and the
// date's places left empty, clock left of the assistant, date right of it.
// Hovering or tapping it enters the notch (Island.tsx): the expanded island. The assistant
// opens from its sparkle once inside, or the Ask the assistant button below the demo.

import {TRACKS} from './data';
import {useClockDate, useNotchfolk, useNotchfolkApi} from './store';
import {BotCanvas} from './BotCanvas';
import {MusicBars, clock, useNow} from './widgets';

export function Compact() {
  const api = useNotchfolkApi();
  const shape = useNotchfolk(s => s.bot.shape);
  const color = useNotchfolk(s => s.bot.color);
  const track = useNotchfolk(s => s.track);
  const playing = useNotchfolk(s => s.playing);
  const karaoke = useNotchfolk(s => s.karaoke);
  useNotchfolk(s => s.pos0);
  useNotchfolk(s => s.posAt);
  const told = useNotchfolk(s => s.clock);
  const showClockDate = useClockDate(s => s.show);
  const date = new Date(useNow(250));
  const lines = TRACKS[track].lyrics;
  const pos = api.getState().position() % (lines[lines.length - 1][0] + 4);
  const current = [...lines].reverse().find(([at]) => pos >= at)?.[1] ?? '';
  const line = karaoke && playing ? current : '';
  const side = {display: 'inline-flex', alignItems: 'center', gap: 10} as const;
  const text = {fontSize: 13, fontWeight: 600, color: '#fff', whiteSpace: 'nowrap'} as const;
  if (line) return (
    <div className="notchfolk-compact-row" aria-label="Karaoke" style={{width: 'max-content', maxWidth: 700, height: 34, display: 'flex', gap: 14, padding: '0 12px'}}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={TRACKS[track].cover} width={21} height={21} alt="Mock album cover" style={{borderRadius: 6, display: 'block', flex: 'none'}} />
      <span aria-label="The line being sung" style={{...text, overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'center', minWidth: 0}}>{line}</span>
      <span aria-hidden style={{display: 'flex', flex: 'none'}}><MusicBars playing={playing} height={14} /></span>
    </div>
  );
  return (
    <div className="notchfolk-compact-row" style={{width: 232, height: 34, display: 'grid', gridTemplateColumns: '1fr auto 1fr', padding: '0 12px'}} aria-label="Assistant">
      <span style={{...side, justifyContent: 'flex-start'}}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={TRACKS[track].cover} width={21} height={21} alt="Mock album cover" style={{borderRadius: 6, opacity: playing ? 1 : 110 / 255, display: 'block'}} />
        {showClockDate && <span className="tnum" style={text}>{told ?? clock(date)}</span>}
      </span>
      <BotCanvas size={30} shape={shape} color={color} form="listening" />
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
