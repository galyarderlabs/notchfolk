'use client';

import {useState} from 'react';
import {Controls} from '../Controls';
import {Reveal} from '../Reveal';
import {Screen, DEMO_SCREEN} from '../Screen';
import {Island} from '../island/Island';
import {useClockDate, useNotchfolkApi, type NotchfolkStore} from '../island/store';
import {useIslandSounds} from '../island/sounds';
import {Icon} from '../island/widgets';

// The feature buttons live down here as text, never inside the notch: every scenario shows on
// every screen, and More opens the grouped panel (pages, alerts, your day, going on, AI).
const TRY: {icon: string; label: string; act: (s: NotchfolkStore) => void}[] = [
  {icon: 'notchfolk-sparkle-symbolic', label: 'Ask it to install', act: s => { s.openVoice(); setTimeout(() => s.ask('Install Mock Player'), 1200); }},
  {icon: 'notchfolk-claude', label: 'Approve Claude Code', act: s => s.showAlert('approval', {project: 'shop', agent: 'Claude Code', command: 'git push origin main'})},
  {icon: 'notchfolk-lyrics', label: 'Sing along', act: s => { if (!s.playing) s.togglePlay(); s.seek(6); s.set({karaoke: true, tab: 'music', musicMode: 'player', presentation: 'compact', locked: false}); }},
  {icon: 'notchfolk-video-symbolic', label: 'Meeting in 5', act: s => s.showAlert('meeting')},
  {icon: 'notchfolk-bolt', label: 'Plug in', act: s => s.showAlert('charging')},
];

/** The island itself, for the visitor to use. */
export function Demo() {
  const api = useNotchfolkApi();
  const showClockDate = useClockDate(s => s.show);
  const toggleClockDate = useClockDate(s => s.toggle);
  const soundOn = useIslandSounds(s => s.on);
  const toggleSound = useIslandSounds(s => s.toggle);
  const [more, setMore] = useState(false);
  const [showWidgets, setShowWidgets] = useState(true);
  const [shape, setShape] = useState<'notch' | 'pill'>('notch');
  const [crystal, setCrystal] = useState(false);
  const act = (fn: (s: NotchfolkStore) => void) => {
    if (api.getState().presentation === 'voice')
      api.getState().closeVoice();
    fn(api.getState());
  };
  return (
    <section id="demo" className="wrap">
      <Reveal><Screen {...DEMO_SCREEN} showWidgets={showWidgets}><Island areaHeight={580} shape={shape} glass={crystal ? {behind: null, amount: 0.8, crystal: true} : undefined} /></Screen></Reveal>
      <Reveal className="mt-7 flex flex-col items-center gap-5 text-center">
        <p data-quiet className="max-w-[19rem] text-[15px] text-soft sm:max-w-none">
          <span className="font-semibold text-foam">Try the top bar, dock, and island with demo data.</span>{' '}
          <span className="[@media(hover:none)]:hidden">Hover it — pin it open if you want to stay.</span><span className="hidden [@media(hover:none)]:inline">Tap it — pin it open if you want to stay.</span>
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <div className="picks" role="group" aria-label="Island shape">
            {(['notch', 'pill'] as const).map(value => <button key={value} type="button" aria-pressed={shape === value} onClick={() => setShape(value)} className={`pick ${shape === value ? '!bg-[#143c5f] !text-foam' : ''}`}>{value === 'pill' ? 'Pill' : 'Notch'}</button>)}
          </div>
          <button type="button" aria-pressed={crystal} onClick={() => setCrystal(value => !value)} className={`btn !px-4 !py-2 !text-[13px] ${crystal ? 'btn-light' : 'btn-dark'}`}>Crystal</button>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {TRY.map(q => <button key={q.label} type="button" onClick={() => act(q.act)} className="btn btn-dark !gap-2 !px-3.5 !py-2 !text-[13px]"><Icon name={q.icon} size={14} /> {q.label}</button>)}
          <button type="button" aria-pressed={showClockDate} onClick={toggleClockDate} className={`btn !gap-2 !px-3.5 !py-2 !text-[13px] ${showClockDate ? 'btn-light' : 'btn-dark'}`}><Icon name="notchfolk-clock-symbolic" size={14} /> Clock &amp; date</button>
          <button type="button" onClick={() => act(s => s.set({presentation: 'hello'}))} className="btn btn-dark !gap-2 !px-3.5 !py-2 !text-[13px]"><Icon name="notchfolk-hello" size={14} /> Hello</button>
          <button type="button" aria-pressed={soundOn} onClick={toggleSound} className={`btn !gap-2 !px-3.5 !py-2 !text-[13px] ${soundOn ? 'btn-light' : 'btn-dark'}`}><Icon name={soundOn ? 'notchfolk-speaker-2-symbolic' : 'notchfolk-speaker-off-symbolic'} size={14} /> Sound</button>
          <button type="button" aria-pressed={showWidgets} onClick={() => setShowWidgets(visible => !visible)} className={`btn !gap-2 !px-3.5 !py-2 !text-[13px] ${showWidgets ? 'btn-light' : 'btn-dark'}`}><Icon name="notchfolk-apps" size={14} /> Widgets</button>
          <button type="button" aria-expanded={more} aria-controls="demo-more" onClick={() => setMore(m => !m)} className="btn btn-dark !gap-2 !px-3.5 !py-2 !text-[13px]">
            {more ? 'Less' : 'More'}
            <span className={`inline-flex transition-transform duration-300 ${more ? 'rotate-180' : ''}`}><Icon name="notchfolk-chevron-down-symbolic" size={10} /></span>
          </button>
        </div>
      </Reveal>
      {more && <div id="demo-more" className="panel swap mt-5 p-5 sm:p-7"><Controls /></div>}
    </section>
  );
}
