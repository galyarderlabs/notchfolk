'use client';

// Music (pages/media.js, pages/lyrics.js): the player, its lyrics in time, and where the sound goes.

import {useEffect, useRef, useState} from 'react';
import {OUTPUTS, TRACKS} from '../data';
import {useNotchfolk, useNotchfolkApi} from '../store';
import {BUILD_TIME, Icon, IconButton, MusicBars, Slider, fmt, useNow} from '../widgets';

function useProgress() {
  const api = useNotchfolkApi();
  const now = useNow(250);
  const s = api.getState();
  const length = TRACKS[s.track].length;
  const pos = now === BUILD_TIME ? s.pos0 : s.position();
  return {pos, length};
}

export function Progress({top = 6}: {top?: number}) {
  const api = useNotchfolkApi();
  // Read again as the track or the place in it changes, not only on the next tick.
  useNotchfolk(s => s.track);
  useNotchfolk(s => s.pos0);
  const {pos, length} = useProgress();
  return (
    <div style={{display: 'flex', alignItems: 'center', gap: 10, paddingTop: top}}>
      <span className="notchfolk-time">{fmt(pos)}</span>
      <Slider value={pos / length} onChange={v => api.getState().seek(v * length)} label="Position" />
      <span className="notchfolk-time" style={{textAlign: 'right'}}>{'−'}{fmt(length - pos)}</span>
    </div>
  );
}

export function Transport({gap = 20, pad = 6}: {gap?: number; pad?: number}) {
  const api = useNotchfolkApi();
  const playing = useNotchfolk(s => s.playing);
  return (
    <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap}}>
      <IconButton icon="notchfolk-backward-symbolic" size={18} pad={pad} label="Previous" onClick={() => api.getState().skip(-1)} />
      <IconButton icon={playing ? 'notchfolk-pause-symbolic' : 'notchfolk-play-symbolic'} size={22} pad={pad} label={playing ? 'Pause' : 'Play'} onClick={() => api.getState().togglePlay()} />
      <IconButton icon="notchfolk-forward-symbolic" size={18} pad={pad} label="Next" onClick={() => api.getState().skip(1)} />
    </div>
  );
}

function Player() {
  const api = useNotchfolkApi();
  const t = TRACKS[useNotchfolk(s => s.track)];
  return (
    <div style={{display: 'flex', gap: 20, alignItems: 'center', height: 144}}>
      <div style={{position: 'relative', flex: 'none'}}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={t.cover} width={104} height={104} alt={`Cover of ${t.title}`} style={{borderRadius: 16, display: 'block'}} />
        <PlayerBadge />
      </div>
      <div style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4}}>
        <div style={{display: 'flex', gap: 8, alignItems: 'flex-start'}}>
          <div style={{flex: 1, minWidth: 0}}>
            <div className="notchfolk-track-title notchfolk-ellipsis">{t.title}</div>
            <div className="notchfolk-ellipsis notchfolk-dim" style={{fontSize: 13}}>{t.artist} {'—'} {t.album}</div>
          </div>
          <div style={{display: 'flex', gap: 2, marginRight: -6}}>
            <IconButton icon="notchfolk-lyrics" size={18} pad={5} label="Lyrics" style={{color: 'rgba(255,255,255,.75)'}} onClick={() => api.getState().set({musicMode: 'lyrics'})} />
            <IconButton icon="notchfolk-output" size={18} pad={5} label="Sound output" style={{color: 'rgba(255,255,255,.75)'}} onClick={() => api.getState().set({musicMode: 'audio'})} />
          </div>
        </div>
        <Progress />
        <Transport />
      </div>
    </div>
  );
}

/** Which app plays, on the cover's corner: the demo's own, so none is a real one. */
function PlayerBadge() {
  return (
    <span aria-hidden style={{position: 'absolute', right: -5, bottom: -5, width: 24, height: 24, borderRadius: 8, border: '2px solid var(--badge-line)',
      background: 'linear-gradient(#ff7d96, #e8194a)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
      <Icon name="notchfolk-music-fill" size={12} />
    </span>
  );
}

function Lyrics() {
  const api = useNotchfolkApi();
  const s = {track: useNotchfolk(st => st.track), playing: useNotchfolk(st => st.playing)};
  const t = TRACKS[s.track];
  const narrow = useNotchfolk(st => st.narrow);
  const {pos} = useProgress();
  const loopAt = t.lyrics[t.lyrics.length - 1][0] + 4;
  const p = pos % loopAt;
  let current = 0;
  t.lyrics.forEach(([at], i) => {
    if (p >= at)
      current = i;
  });
  const listRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const line = lineRefs.current[current];
    const list = listRef.current;
    if (!line || !list)
      return;
    setOffset(line.offsetTop + line.offsetHeight / 2 - list.clientHeight * 0.36);
  }, [current, s.track]);

  return (
    <div style={{display: 'flex', gap: narrow ? 16 : 26, height: 144}}>
      <div style={{width: narrow ? 200 : 248, flex: 'none', display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 6}}>
        <div style={{display: 'flex', gap: 12, alignItems: 'center'}}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={t.cover} width={64} height={64} alt={`Cover of ${t.title}`} style={{borderRadius: 12, flex: 'none'}} />
          <div style={{minWidth: 0}}>
            <div className="notchfolk-ellipsis" style={{fontSize: 15, fontWeight: 700, letterSpacing: -0.2}}>{t.title}</div>
            <div className="notchfolk-ellipsis" style={{fontSize: 12, color: 'rgba(255,255,255,.6)'}}>{t.artist}</div>
            <div style={{paddingTop: 5}}><MusicBars playing={s.playing} height={11} /></div>
          </div>
        </div>
        <Progress top={0} />
        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4}}>
          <IconButton icon="notchfolk-lyrics-fill" size={18} pad={5} label="Hide lyrics" active onClick={() => api.getState().set({musicMode: 'player'})} />
          <Transport gap={narrow ? 2 : 14} />
          <IconButton icon="notchfolk-output" size={18} pad={5} label="Sound output" style={{color: 'rgba(255,255,255,.75)'}} onClick={() => api.getState().set({musicMode: 'audio'})} />
        </div>
      </div>
      <div ref={listRef} className="notchfolk-lyrics-pane">
        <div style={{transform: `translateY(${-offset}px)`, transition: 'transform 520ms cubic-bezier(0.33,1,0.68,1)'}}>
          {t.lyrics.map(([at, text], i) => {
            const d = i - current;
            const opacity = d === 0 ? 1 : d < 0 ? 75 / 255 : [150, 115, 90][Math.min(2, d - 1)] / 255;
            return (
              <div key={`${s.track}-${i}`} ref={el => { lineRefs.current[i] = el; }} className="notchfolk-lyric-line"
                onClick={e => { e.stopPropagation(); api.getState().seek(at); }}
                style={{opacity, transform: `scale(${d === 0 ? 1 : 0.93})`}}>
                {text || <PauseDots active={d === 0} />}
              </div>
            );
          })}
          <div style={{height: 72}} />
        </div>
      </div>
    </div>
  );
}

function PauseDots({active}: {active: boolean}) {
  return (
    <span style={{display: 'inline-flex', gap: 6, padding: '9px 2px'}}>
      {[0, 1, 2].map(i => (
        <span key={i} className={active ? 'notchfolk-breathe' : undefined}
          style={{width: 7, height: 7, borderRadius: 4, background: '#fff', display: 'block', animationDelay: `${i * 180}ms`}} />
      ))}
    </span>
  );
}

function Audio() {
  const api = useNotchfolkApi();
  const volume = useNotchfolk(s => s.volume);
  const output = useNotchfolk(s => s.output);
  const speaker = volume <= 0 ? 'notchfolk-speaker-off-symbolic' : `notchfolk-speaker-${Math.min(3, Math.ceil(volume * 3))}-symbolic`;
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
        <IconButton icon={speaker} size={18} label="Mute" onClick={() => api.getState().setVolume(volume > 0 ? 0 : 0.5)} />
        <Slider value={volume} onChange={v => api.getState().setVolume(v)} label="Volume" />
        <span className="tnum" style={{fontSize: 12, fontWeight: 600, minWidth: 46, color: 'rgba(255,255,255,.85)', textAlign: 'right'}}>{Math.round(volume * 100)}%</span>
        <IconButton icon="notchfolk-output-fill" size={18} pad={5} label="Back to the player" active onClick={() => api.getState().set({musicMode: 'player'})} />
      </div>
      <div style={{display: 'flex', flexDirection: 'column', gap: 4}}>
        {OUTPUTS.map((o, i) => (
          <button key={o.name} type="button" className={`notchfolk-output-row ${i === output ? 'on' : ''}`} aria-pressed={i === output} onClick={e => { e.stopPropagation(); api.getState().set({output: i}); }}>
            <Icon name={o.icon} size={18} />
            <span style={{flex: 1, textAlign: 'left'}}>
              <span style={{fontSize: 13, fontWeight: 600, display: 'block'}}>{o.name}</span>
              <span style={{fontSize: 12, color: 'rgba(255,255,255,.5)'}}>{o.detail}</span>
            </span>
            <Icon name="notchfolk-check-symbolic" size={14} style={{opacity: i === output ? 1 : 0}} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function MusicPage() {
  const mode = useNotchfolk(s => s.musicMode);
  if (mode === 'lyrics')
    return <Lyrics />;
  if (mode === 'audio')
    return <Audio />;
  return <Player />;
}
