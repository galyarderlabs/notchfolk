'use client';

import {useState} from 'react';
import {Controls} from '../Controls';
import {Reveal} from '../Reveal';
import {Screen} from '../Screen';
import {Island} from '../island/Island';
import {useNotchfolkApi, type NotchfolkStore} from '../island/store';
import {Icon} from '../island/widgets';

// The four Notchfolk-only scenarios wait behind More on a phone, so the chips rest in two tidy columns
// like upstream; on a wide window every chip shows.
const TRY: {icon: string; label: string; extra?: boolean; act: (s: NotchfolkStore) => void}[] = [
  {icon: 'notchfolk-sparkle-symbolic', label: 'Ask the assistant', act: s => { s.openVoice(); setTimeout(() => s.ask('Install VLC'), 1200); }},
  {icon: 'notchfolk-claude', label: 'Claude Code asks', act: s => s.showAlert('approval', {project: 'shop', agent: 'Claude Code', command: 'git push origin main'})},
  {icon: 'notchfolk-lyrics', label: 'Sing along', act: s => { s.set({musicMode: 'lyrics', playing: true}); s.open('music'); }},
  {icon: 'notchfolk-video-symbolic', label: 'Meeting in 5', act: s => s.showAlert('meeting')},
  {icon: 'notchfolk-sun-symbolic', label: 'Weather in Bogor', extra: true, act: s => s.open('weather')},
  {icon: 'notchfolk-moon', label: 'Next prayer', extra: true, act: s => s.open('prayer')},
  {icon: 'notchfolk-water-tab', label: 'Log water', extra: true, act: s => s.open('water')},
  {icon: 'notchfolk-globe', label: 'Router & MCP', extra: true, act: s => s.open('router')},
  {icon: 'notchfolk-bolt', label: 'Plug in', act: s => s.showAlert('charging')},
];

/** The island itself, for the visitor to use. */
export function Demo() {
  const api = useNotchfolkApi();
  const [more, setMore] = useState(false);
  const act = (fn: (s: NotchfolkStore) => void) => {
    if (api.getState().presentation === 'voice')
      api.getState().closeVoice();
    fn(api.getState());
  };
  return (
    <section id="demo" className="wrap">
      <Reveal><Screen wallpaper="dawn" framed><Island areaHeight={580} /></Screen></Reveal>
      <Reveal className="mt-7 flex flex-col items-center gap-5 text-center">
        <p data-quiet className="max-w-[19rem] text-[15px] text-soft sm:max-w-none">
          <span className="font-semibold text-foam">This is the real island, with demo data.</span>{' '}
          <span className="[@media(hover:none)]:hidden">Rest your pointer on it.</span><span className="hidden [@media(hover:none)]:inline">Tap it.</span>
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {TRY.map(q => (
            <button key={q.label} type="button" onClick={() => act(q.act)}
              className={`btn btn-dark !gap-2 !px-3.5 !py-2 !text-[13px] ${q.extra && !more ? 'max-sm:hidden' : ''}`}>
              <Icon name={q.icon} size={14} /> {q.label}
            </button>
          ))}
          <button type="button" aria-expanded={more} onClick={() => setMore(m => !m)} className="btn btn-dark !gap-2 !px-3.5 !py-2 !text-[13px]">
            {more ? 'Less' : 'More'}
            <span className={`inline-flex transition-transform duration-300 ${more ? 'rotate-180' : ''}`}><Icon name="notchfolk-chevron-down-symbolic" size={10} /></span>
          </button>
        </div>
      </Reveal>
      {more && <div className="panel swap mt-5 p-5 sm:p-7"><Controls /></div>}
    </section>
  );
}
