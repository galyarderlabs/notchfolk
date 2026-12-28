'use client';

import {useRef, useState} from 'react';
import {asset} from '@/lib/asset';
import {useNotchfolk, useNotchfolkApi, type Tab} from './island/store';
import {clock, Icon, useNow} from './island/widgets';

const LAUNCHERS: {label: string; icon: string; tone: string; page: Tab; extra?: boolean}[] = [
  {label: 'Home', icon: 'home-fill', tone: 'sky', page: 'home', extra: true},
  {label: 'Weather', icon: 'weather-fill', tone: 'blue', page: 'weather', extra: true},
  {label: 'Reminders', icon: 'tasks-fill', tone: 'paper', page: 'reminders', extra: true},
  {label: 'Terminal', icon: 'terminal-symbolic', tone: 'graphite', page: 'terminal'},
  {label: 'Music', icon: 'music-fill', tone: 'rose', page: 'music'},
  {label: 'Calendar', icon: 'calendar-fill', tone: 'paper', page: 'calendar'},
  {label: 'Vitals', icon: 'gauge-fill', tone: 'green', page: 'vitals'},
  {label: 'Camera', icon: 'camera-fill', tone: 'violet', page: 'camera', extra: true},
  {label: 'Devices', icon: 'devices-fill', tone: 'blue', page: 'devices', extra: true},
  {label: 'Files', icon: 'shelf-fill', tone: 'sky', page: 'shelf'},
];

type Panel = 'logo' | 'focused' | 'search' | 'controls';

export function DesktopChrome({compactBar}: {compactBar: boolean}) {
  const api = useNotchfolkApi();
  const tab = useNotchfolk(s => s.tab);
  const presentation = useNotchfolk(s => s.presentation);
  const now = new Date(useNow());
  const [panel, setPanel] = useState<Panel | null>(null);
  const [query, setQuery] = useState('');
  const [wifi, setWifi] = useState(true);
  const [bluetooth, setBluetooth] = useState(true);
  const trigger = useRef<HTMLButtonElement>(null);
  const tight = compactBar || presentation === 'expanded' || presentation === 'voice';
  const focused = presentation === 'expanded' || tab !== 'home' ? LAUNCHERS.find(app => app.page === tab) : undefined;
  const results = LAUNCHERS.filter(app => app.label.toLowerCase().includes(query.trim().toLowerCase()));

  function toggle(next: Panel, button: HTMLButtonElement) {
    trigger.current = button;
    setQuery('');
    setPanel(panel === next ? null : next);
  }

  function open(page: Tab) {
    setPanel(null);
    if (api.getState().presentation === 'voice')
      api.getState().closeVoice();
    api.getState().open(page);
  }

  const icon = (name: string, size = 17) => <Icon name={`notchfolk-${name}`} size={size} />;

  return (
    <div className={`desktop-chrome${tight ? ' desktop-chrome-compact' : ''}`}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setPanel(null);
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && panel) {
          event.stopPropagation();
          setPanel(null);
          trigger.current?.focus();
        }
      }}>
      <div className="screen-topbar">
        <div className="desktop-bar-group">
          <button type="button" className="desktop-bar-action" aria-label="Logo Menu" aria-expanded={panel === 'logo'}
            onClick={event => toggle('logo', event.currentTarget)}>
            <img src={asset('/logo.png')} width={22} height={22} alt="" />
          </button>
          <span className="desktop-app-name">{focused?.label ?? 'Desktop'}</span>
        </div>
        <div className="desktop-bar-group">
          {focused && <button type="button" className="desktop-bar-action desktop-focused-app" aria-label={`Focused app: ${focused.label}`}
            aria-expanded={panel === 'focused'} onClick={event => toggle('focused', event.currentTarget)}>
            {icon(focused.icon, 15)}
          </button>}
          <button type="button" className="desktop-bar-action" aria-label="Assistant"
            onClick={() => { setPanel(null); api.getState().openVoice(); }}>
            {icon('sparkle-symbolic', 16)}
          </button>
          <span className="desktop-bar-divider" aria-hidden />
          <span className="desktop-bar-indicators" aria-hidden>
            {icon('battery-symbolic', 19)}
            {icon(wifi ? 'wifi-symbolic' : 'wifi-off-symbolic')}
          </span>
          <button type="button" className="desktop-bar-action" aria-label="Spotlight" aria-expanded={panel === 'search'}
            onClick={event => toggle('search', event.currentTarget)}>{icon('search')}</button>
          <button type="button" className="desktop-bar-action" aria-label="Control Center" aria-expanded={panel === 'controls'}
            onClick={event => toggle('controls', event.currentTarget)}><span aria-hidden className="desktop-control-glyph" /></button>
          <button type="button" className="desktop-bar-action desktop-bar-clock" aria-label="Open calendar" onClick={() => open('calendar')}>
            <span className="desktop-bar-date">{now.toLocaleDateString('en-US', {weekday: 'short', day: 'numeric', month: 'short'}).replaceAll(',', '')}</span>
            {clock(now)}
          </button>
        </div>
      </div>
      <div className="screen-dock" role="group" aria-label="Notchfolk Dock">
        <button type="button" className="desktop-dock-item" data-tone="graphite" aria-label="App Grid" title="App Grid"
          aria-expanded={panel === 'search'} onClick={event => toggle('search', event.currentTarget)}>
          {icon('apps-fill', 23)}
        </button>
        {LAUNCHERS.map(app => (
          <button key={app.page} type="button" className={`desktop-dock-item${app.extra ? ' desktop-dock-extra' : ''}${app.page === 'shelf' ? ' desktop-dock-files' : ''}`} data-tone={app.tone} aria-label={app.label} title={app.label}
            aria-pressed={presentation === 'expanded' && tab === app.page} onClick={() => open(app.page)}>
            {icon(app.icon, 23)}
          </button>
        ))}
      </div>
      {panel && <section className={`desktop-popover desktop-popover-${panel}`}
        aria-label={{logo: 'Logo Menu', focused: 'Focused app', search: 'Spotlight', controls: 'Control Center'}[panel]}>
        {panel === 'logo' && <>
          <button type="button" onClick={() => open('home')}>{icon('home')} Home</button>
          <button type="button" onClick={() => setPanel('search')}>{icon('apps')} App Grid</button>
          <button type="button" onClick={() => open('vitals')}>{icon('gauge')} System Monitor</button>
          <button type="button" onClick={() => open('terminal')}>{icon('terminal')} Terminal</button>
        </>}
        {panel === 'focused' && focused && <button type="button" onClick={() => open(focused.page)}>
          {icon(focused.icon)} Open {focused.label}
        </button>}
        {panel === 'search' && <>
          <input type="search" autoFocus aria-label="Search apps" placeholder="Search apps" value={query} onChange={event => setQuery(event.target.value)} />
          {results.map(app => <button key={app.page} type="button" onClick={() => open(app.page)}>
            {icon(app.icon)} {app.label}
          </button>)}
          {results.length === 0 && <p>No apps found</p>}
        </>}
        {panel === 'controls' && <>
          <button type="button" aria-pressed={wifi} onClick={() => setWifi(!wifi)}>
            {icon(wifi ? 'wifi-symbolic' : 'wifi-off-symbolic')} Wi-Fi <span>{wifi ? 'On' : 'Off'}</span>
          </button>
          <button type="button" aria-pressed={bluetooth} onClick={() => setBluetooth(!bluetooth)}>
            {icon(bluetooth ? 'bluetooth-symbolic' : 'bluetooth-off-symbolic')} Bluetooth <span>{bluetooth ? 'On' : 'Off'}</span>
          </button>
          <button type="button" onClick={() => open('devices')}>{icon('battery-symbolic')} Devices</button>
        </>}
      </section>}
    </div>
  );
}
