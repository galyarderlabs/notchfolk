'use client';

import {useRef, useState} from 'react';
import {asset} from '@/lib/asset';
import {useNotchfolk, useNotchfolkApi, type Tab} from './island/store';
import {clock, Icon, useNow} from './island/widgets';
import {DesktopControlCenter} from './DesktopControlCenter';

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
];

const MENU_LABELS = {file: 'File', edit: 'Edit', go: 'Go', window: 'Window', system: 'System'} as const;
type DesktopMenu = keyof typeof MENU_LABELS;
type Panel = 'logo' | 'focused' | 'search' | 'controls' | 'trash' | 'wifi' | 'bluetooth' | 'battery' | 'notes' | DesktopMenu;
const DESKTOP_MENUS = Object.keys(MENU_LABELS) as DesktopMenu[];
const PANEL_LABELS = {logo: 'Logo Menu', focused: 'Focused app', search: 'Spotlight', controls: 'Control Center', trash: 'Trash', wifi: 'Wi-Fi', bluetooth: 'Bluetooth', battery: 'Battery', notes: 'Desktop Note', ...MENU_LABELS};

const AGENTS = [
  {label: 'Claude Code', icon: 'claude', tone: 'paper'},
  {label: 'Codex', icon: 'openai', tone: 'graphite'},
  {label: 'Mistral Vibe', icon: 'mistral', tone: 'paper'},
] as const;

const DOCK_ART: Partial<Record<Tab, string>> = {
  terminal: 'terminal', music: 'music', calendar: 'calendar', vitals: 'monitor',
  weather: 'weather', reminders: 'reminders', camera: 'camera',
};

export function DesktopChrome({compactBar, reserveBar, brightness, onBrightness, showWidgets, onAbout}: {
  compactBar: boolean; reserveBar: boolean; brightness: number; onBrightness: (value: number) => void;
  showWidgets: boolean; onAbout: (trigger: HTMLButtonElement) => void;
}) {
  const api = useNotchfolkApi();
  const tab = useNotchfolk(s => s.tab);
  const presentation = useNotchfolk(s => s.presentation);
  const locked = useNotchfolk(s => s.locked);
  const now = new Date(useNow());
  const [panel, setPanel] = useState<Panel | null>(null);
  const [menuLeft, setMenuLeft] = useState(0);
  const [query, setQuery] = useState('');
  const [wifi, setWifi] = useState(true);
  const [bluetooth, setBluetooth] = useState(false);
  const [workspace, setWorkspace] = useState(0);
  const [powerMode, setPowerMode] = useState('Balanced');
  const [note, setNote] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  const tight = compactBar || (!reserveBar && (presentation === 'expanded' || presentation === 'voice'));
  const focused = presentation === 'expanded' || tab !== 'home' ? LAUNCHERS.find(app => app.page === tab) : undefined;
  const results = LAUNCHERS.filter(app => app.label.toLowerCase().includes(query.trim().toLowerCase()));

  function toggle(next: Panel, button: HTMLButtonElement) {
    trigger.current = button;
    setMenuLeft(button.offsetLeft);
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
  const dockArt = (name: string) => <img src={asset(`/dock/${name}.svg`)} alt="" width={44} height={44} draggable={false} />;
  const isDesktopMenu = panel !== null && Object.hasOwn(MENU_LABELS, panel);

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
          <span className="desktop-app-name">{focused?.label ?? (presentation === 'expanded' && tab === 'shelf' ? 'Downloads' : 'Desktop')}</span>
          <div className="desktop-app-menus" role="group" aria-label="Desktop menus">
            {DESKTOP_MENUS.map(menu => (
              <button key={menu} type="button" className="desktop-bar-action"
                aria-expanded={panel === menu} onClick={event => toggle(menu, event.currentTarget)}>
                {MENU_LABELS[menu]}
              </button>
            ))}
          </div>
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
          <button type="button" className="desktop-bar-action" aria-label="Battery"
            aria-expanded={panel === 'battery'} onClick={event => toggle('battery', event.currentTarget)}>
            {icon('battery-symbolic', 24)}
          </button>
          <button type="button" className="desktop-bar-action" aria-label="Bluetooth"
            aria-expanded={panel === 'bluetooth'} onClick={event => toggle('bluetooth', event.currentTarget)}>
            {icon(bluetooth ? 'bluetooth-symbolic' : 'bluetooth-off-symbolic', 16)}
          </button>
          <button type="button" className="desktop-bar-action" aria-label="Wi-Fi"
            aria-expanded={panel === 'wifi'} onClick={event => toggle('wifi', event.currentTarget)}>
            {icon(wifi ? 'wifi-symbolic' : 'wifi-off-symbolic', 16)}
          </button>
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
      {showWidgets && <div className="desktop-widgets" aria-label="Desktop widgets">
        <button type="button" className="desktop-widget desktop-widget-calendar" onClick={() => open('calendar')}>
          <small>{now.toLocaleDateString('en-US', {weekday: 'long'})} · {now.toLocaleDateString('en-US', {month: 'short'})}</small>
          <strong>{now.getDate()}</strong>
          <span>No events today</span>
        </button>
        <button type="button" className="desktop-widget desktop-widget-weather" onClick={() => open('weather')}>
          <small>Bogor</small>
          <div className="desktop-widget-reading"><strong>29°</strong>{icon('weather', 19)}</div>
          <div className="desktop-widget-weather-detail"><b>Partly cloudy</b><span>High 31° · Low 23°</span></div>
        </button>
        <div className="desktop-widget desktop-widget-clock" aria-label="Clock">
          <svg className="desktop-clock-face" viewBox="-62 -62 124 124" aria-hidden>
            <circle r="61" fill="rgba(255,255,255,.11)" />
            {Array.from({length: 60}, (_, i) => {
              const major = i % 5 === 0;
              const a = Math.PI * 2 * i / 60 - Math.PI / 2;
              const inner = major ? 53 : 56;
              return <line key={i} x1={inner * Math.cos(a)} y1={inner * Math.sin(a)}
                x2={58 * Math.cos(a)} y2={58 * Math.sin(a)}
                stroke="#fff" strokeOpacity={major ? .9 : .36} strokeWidth={major ? 2 : 1} strokeLinecap="round" />;
            })}
            {Array.from({length: 12}, (_, i) => {
              const n = i + 1;
              const angle = Math.PI * 2 * n / 12 - Math.PI / 2;
              return <text key={n} x={44 * Math.cos(angle)} y={44 * Math.sin(angle)}
                textAnchor="middle" dominantBaseline="central" fill="#fff" fontSize="10" fontWeight="700">{n}</text>;
            })}
            <line x1="0" y1="0" stroke="#fff" strokeWidth="5" strokeLinecap="round"
              x2={29 * Math.cos(Math.PI * 2 * ((now.getHours() % 12) + now.getMinutes() / 60) / 12 - Math.PI / 2)}
              y2={29 * Math.sin(Math.PI * 2 * ((now.getHours() % 12) + now.getMinutes() / 60) / 12 - Math.PI / 2)} />
            <line x1="0" y1="0" stroke="#fff" strokeWidth="3" strokeLinecap="round"
              x2={47 * Math.cos(Math.PI * 2 * now.getMinutes() / 60 - Math.PI / 2)}
              y2={47 * Math.sin(Math.PI * 2 * now.getMinutes() / 60 - Math.PI / 2)} />
            <line x1="0" y1="8" x2="0" y2="-52" stroke="#fff" strokeWidth="1.25"
              transform={`rotate(${now.getSeconds() * 6})`} />
            <circle r="4" fill="#fff" />
          </svg>
        </div>
        <button type="button" className="desktop-widget desktop-widget-battery" aria-label="Battery & Devices, 79%" onClick={() => open('vitals')}>
          <div className="desktop-widget-battery-ring" aria-hidden>
            <svg viewBox="0 0 48 48">
              <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="4" opacity=".24" />
              <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="4" pathLength="100"
                strokeDasharray="79 100" strokeLinecap="round" transform="rotate(-90 24 24)" />
            </svg>
            {icon('devices', 21)}
          </div>
          <strong>79%</strong>
        </button>
        <button type="button" className="desktop-widget desktop-widget-notes" aria-label="Edit note"
          aria-expanded={panel === 'notes'} onClick={event => toggle('notes', event.currentTarget)}>
          <small>Notes</small><span>{note || 'Click to write a note'}</span>
        </button>
      </div>}
      <div className="screen-dock" role="group" aria-label="Notchfolk Dock">
        <button type="button" className="desktop-dock-item desktop-dock-item-themed" aria-label="Files" title="Files"
          onClick={() => open('shelf')}>{dockArt('files')}</button>
        <button type="button" className="desktop-dock-item desktop-dock-item-themed" aria-label="App Grid" title="App Grid"
          aria-expanded={panel === 'search'} onClick={event => toggle('search', event.currentTarget)}>
          {dockArt('apps')}
        </button>
        {LAUNCHERS.map(app => {
          const artwork = DOCK_ART[app.page];
          return (
            <button key={app.page} type="button"
              className={`desktop-dock-item${app.extra ? ' desktop-dock-extra' : ''}${artwork ? ' desktop-dock-item-themed' : ''}`}
              data-tone={app.tone} aria-label={app.label} title={app.label}
              aria-pressed={presentation === 'expanded' && tab === app.page} onClick={() => open(app.page)}>
              {artwork ? dockArt(artwork) : icon(app.icon, 23)}
            </button>
          );
        })}
        {AGENTS.map(agent => (
          <button key={agent.label} type="button" className="desktop-dock-item desktop-dock-extra" data-tone={agent.tone}
            aria-label={agent.label} title={agent.label} onClick={() => {
              setPanel(null);
              api.getState().set({engine: agent.label});
              api.getState().openVoice();
            }}>
            {icon(agent.icon, 25)}
          </button>
        ))}
        <button type="button" className="desktop-dock-item desktop-dock-item-themed desktop-dock-files" aria-label="Downloads" title="Downloads"
          aria-pressed={presentation === 'expanded' && tab === 'shelf'} onClick={() => open('shelf')}>
          {dockArt('downloads')}
        </button>
        <button type="button" className="desktop-dock-item desktop-dock-item-themed" aria-label="Trash" title="Trash"
          aria-expanded={panel === 'trash'} onClick={event => toggle('trash', event.currentTarget)}>{dockArt('trash')}</button>
      </div>
      {panel && panel !== 'controls' && <section className={`desktop-popover desktop-popover-${panel}`}
        style={isDesktopMenu ? {left: menuLeft, right: 'auto'} : undefined}
        aria-label={PANEL_LABELS[panel]}>
        {panel === 'notes' && showWidgets && <form onSubmit={event => {
          event.preventDefault();
          setNote(String(new FormData(event.currentTarget).get('note') ?? '').trim());
          setPanel(null);
          trigger.current?.focus();
        }}>
          <textarea name="note" aria-label="Note" placeholder="Write a note" defaultValue={note} maxLength={4096} autoFocus />
          <button type="submit">Save</button>
        </form>}
        {panel === 'logo' && <>
          <button type="button" aria-haspopup="dialog" onClick={() => {
            if (!trigger.current) return;
            setPanel(null);
            onAbout(trigger.current);
          }}>About This System</button>
          <button type="button" onClick={() => setPanel('search')}>App Grid</button>
          <button type="button" onClick={() => open('vitals')}>System Monitor</button>
          <button type="button" onClick={() => open('terminal')}>Terminal</button>
          <button type="button" onClick={() => setPanel(null)}>Extensions</button>
          <button type="button" onClick={() => setPanel(null)}>Sleep</button>
          <button type="button" onClick={() => setPanel(null)}>Restart…</button>
          <button type="button" onClick={() => setPanel(null)}>Shut Down…</button>
          <button type="button" onClick={() => setPanel(null)}>Lock Screen</button>
          <button type="button" onClick={() => setPanel(null)}>Log Out…</button>
        </>}
        {panel === 'focused' && focused && <button type="button" onClick={() => open(focused.page)}>
          {icon(focused.icon)} Open {focused.label}
        </button>}
        {panel === 'file' && <>
          <button type="button" onClick={() => open('shelf')}>{icon('shelf')} Open Files</button>
          <button type="button" onClick={() => setPanel('search')}>{icon('apps')} App Grid</button>
        </>}
        {panel === 'edit' && <>
          <button type="button" onClick={() => open('reminders')}>{icon('tasks')} Edit reminders</button>
          <button type="button" onClick={() => open('focus')}>{icon('timer')} Edit focus timer</button>
        </>}
        {panel === 'go' && <>
          <button type="button" onClick={() => open('home')}>{icon('home')} Home</button>
          <button type="button" onClick={() => open('calendar')}>{icon('calendar')} Calendar</button>
          <button type="button" onClick={() => open('music')}>{icon('music')} Music</button>
        </>}
        {panel === 'window' && <>
          <button type="button" onClick={() => setPanel(null)}>Minimize</button>
          <button type="button" onClick={() => setPanel(null)}>Maximize</button>
          <button type="button" onClick={() => setPanel(null)}>Tile Left</button>
          <button type="button" onClick={() => setPanel(null)}>Tile Right</button>
          <button type="button" onClick={() => { setPanel(null); api.getState().close(); }}>Close</button>
        </>}
        {panel === 'system' && <>
          <button type="button" onClick={() => setPanel('controls')}>{icon('settings')} Control Center</button>
          <button type="button" onClick={() => open('vitals')}>{icon('gauge')} System Monitor</button>
        </>}
        {panel === 'search' && <div className="desktop-spot-wrap">
          <div className="desktop-spot-main">
            <div className="desktop-spot-head">{icon('search', 18)}
              <input type="search" autoFocus aria-label="Spotlight Search" placeholder="Spotlight Search" value={query} onChange={event => setQuery(event.target.value)} />
              {query.trim() && <span className="desktop-spot-ghost">— Open</span>}
            </div>
            {query.trim() && <>
              <div className="desktop-spot-chips">
                {['All', 'Applications', 'Actions', 'Settings', 'Characters'].map((chip, i) => (
                  <button key={chip} type="button" className={i === 0 ? 'on' : ''}>{chip}</button>
                ))}
              </div>
              <div className="desktop-spot-results">
                {results.map(app => <button key={app.page} type="button" onClick={() => open(app.page)}>
                  {icon(app.icon, 22)}<span>{app.label}<small>Applications</small></span>
                </button>)}
                {results.length === 0 && <p>No results</p>}
              </div>
            </>}
          </div>
          {!query.trim() && <div className="desktop-spot-circles">
            <button type="button" aria-label="Applications" title="Applications">{icon('apps-fill', 22)}</button>
            <button type="button" aria-label="Files" title="Files" onClick={() => open('shelf')}>{icon('shelf', 22)}</button>
            <button type="button" aria-label="Actions" title="Actions">{icon('settings', 22)}</button>
            <button type="button" aria-label="Clipboard" title="Clipboard">{icon('tasks', 22)}</button>
          </div>}
        </div>}
        {panel === 'wifi' && <>
          <div className="desktop-glyph-head"><strong>Wi-Fi</strong>
            <button type="button" role="switch" aria-checked={wifi} aria-label="Wi-Fi" className={`desktop-switch${wifi ? ' on' : ''}`} onClick={() => setWifi(!wifi)} /></div>
          <p>Wi-Fi: {wifi ? 'Demo network' : 'Off'}</p>
          <hr />
          {wifi && <button type="button" onClick={() => setPanel(null)}>{icon('wifi-symbolic')} Demo network <span className="desktop-check">✓</span></button>}
          <button type="button" onClick={() => setPanel(null)}>Network Settings…</button>
          <button type="button" onClick={() => setPanel(null)}>Wi-Fi Settings…</button>
        </>}
        {panel === 'bluetooth' && <>
          <div className="desktop-glyph-head"><strong>Bluetooth</strong>
            <button type="button" role="switch" aria-checked={bluetooth} aria-label="Bluetooth" className={`desktop-switch${bluetooth ? ' on' : ''}`} onClick={() => setBluetooth(!bluetooth)} /></div>
          <p>Bluetooth: {bluetooth ? 'On' : 'Off'}</p>
          <hr />
          <p>{bluetooth ? 'No devices connected' : 'Bluetooth is off'}</p>
          <button type="button" onClick={() => setPanel(null)}>Bluetooth Settings…</button>
        </>}
        {panel === 'battery' && <>
          <div className="desktop-glyph-head"><strong>Battery</strong><strong>79%</strong></div>
          <p>Power Source: Battery</p>
          <hr />
          <p><strong>Power Mode</strong></p>
          {['Power Saver', 'Balanced', 'Performance'].map(mode => (
            <button key={mode} type="button" className={powerMode === mode ? 'desktop-mode-on' : ''}
              onClick={() => setPowerMode(mode)}>{mode}{powerMode === mode && <span className="desktop-check">✓</span>}</button>
          ))}
          <hr />
          <button type="button" onClick={() => setPanel(null)}>Battery Settings…</button>
        </>}
        {panel === 'trash' && <p>Trash is empty.</p>}
      </section>}
      <section className="desktop-popover desktop-popover-controls" aria-label="Control Center" hidden={panel !== 'controls'}>
        <DesktopControlCenter wifi={wifi} bluetooth={bluetooth} brightness={brightness}
          onWifi={() => setWifi(!wifi)} onBluetooth={() => setBluetooth(!bluetooth)}
          onBrightness={onBrightness} open={open} />
      </section>
    </div>
  );
}
