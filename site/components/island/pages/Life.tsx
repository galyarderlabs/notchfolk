'use client';

// Notchfolk's own pages in the demo: weather, prayer, water, calories, camera, router, vitals,
// app usage, terminal and shelf-on-phone. Every number is fixture data and says so on the page.

import {useState, type CSSProperties, type ReactNode} from 'react';
import {Icon} from '../widgets';

const wrap: CSSProperties = {display: 'flex', gap: 8, height: 144, padding: '2px 4px'};
const tile: CSSProperties = {flex: 1, minWidth: 0, borderRadius: 18, background: 'rgba(255,255,255,.07)', padding: '12px 14px', color: '#f5f5f7', display: 'flex', flexDirection: 'column', gap: 4, overflow: 'hidden'};
const label: CSSProperties = {fontSize: 11, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', color: 'rgba(245,245,247,.55)'};
const big: CSSProperties = {fontSize: 30, fontWeight: 700, letterSpacing: '-.03em', lineHeight: 1.05};
const small: CSSProperties = {fontSize: 12.5, color: 'rgba(245,245,247,.72)', lineHeight: 1.45};
const btn: CSSProperties = {marginTop: 'auto', alignSelf: 'flex-start', border: 0, borderRadius: 999, padding: '6px 12px', background: '#f5f5f7', color: '#111', fontSize: 12.5, fontWeight: 650, cursor: 'pointer'};

function Demo() {
  return <span style={{...label, color: '#ffd60a'}}>Demo data</span>;
}
function Page({children}: {children: ReactNode}) {
  return <div style={wrap} onClick={e => e.stopPropagation()}>{children}</div>;
}
function Bar({share, color = '#0a84ff'}: {share: number; color?: string}) {
  return <div style={{height: 6, borderRadius: 99, background: 'rgba(255,255,255,.14)', overflow: 'hidden'}}>
    <div style={{height: '100%', width: `${Math.round(share * 100)}%`, background: color, borderRadius: 99, transition: 'width .4s'}} />
  </div>;
}

export function WeatherPage() {
  const hours = [26, 27, 28, 27, 26, 25];
  return <Page>
    <div style={tile}><Demo /><span style={label}>Bogor · light rain</span><span style={big}>27.0°</span>
      <span style={small}>Feels 29° · humidity 84%</span>
      <div style={{display: 'flex', gap: 6, marginTop: 'auto'}}>{hours.map((h, i) =>
        <span key={i} style={{flex: 1, textAlign: 'center', fontSize: 11.5, color: 'rgba(245,245,247,.75)'}}>
          <span style={{display: 'block', height: (h - 23) * 3, background: 'rgba(90,200,250,.55)', borderRadius: 4, marginBottom: 3}} />{h}°
        </span>)}</div></div>
    <div style={tile}><span style={label}>Five days</span>
      {[['Today', '24–28° rain'], ['Fri', '24–29° storms'], ['Sat', '25–30° sun'], ['Sun', '24–28° rain'], ['Mon', '25–29° cloud']].map(([d, v]) =>
        <span key={d} style={{...small, display: 'flex', justifyContent: 'space-between'}}><b style={{color: '#f5f5f7'}}>{d}</b>{v}</span>)}
      <span style={{...small, marginTop: 'auto'}}>Latest quake M4.1 · 86 km away (fixture)</span></div>
  </Page>;
}

export function PrayerPage() {
  const times: [string, string][] = [['Subuh', '04:38'], ['Dzuhur', '11:52'], ['Ashar', '15:14'], ['Maghrib', '18:09'], ['Isya', '19:24']];
  return <Page>
    <div style={tile}><Demo /><span style={label}>Next · Bogor</span><span style={big}>Dzuhur 11:52</span>
      <span style={small}>in about 2h 21m</span>
      <svg viewBox="0 0 200 60" style={{marginTop: 'auto', width: '100%'}} aria-hidden>
        <path d="M8 54 A 96 96 0 0 1 192 54" fill="none" stroke="rgba(255,214,10,.5)" strokeWidth="2" strokeDasharray="3 5" />
        <circle cx="74" cy="17" r="7" fill="#ffd60a" /></svg></div>
    <div style={tile}><span style={label}>Today</span>
      {times.map(([n, t]) => <span key={n} style={{...small, display: 'flex', justifyContent: 'space-between', color: n === 'Dzuhur' ? '#ffd60a' : undefined}}>
        <b style={{color: n === 'Dzuhur' ? '#ffd60a' : '#f5f5f7'}}>{n}</b><span className="tnum">{t}</span></span>)}</div>
  </Page>;
}

export function WaterPage() {
  const [ml, setMl] = useState(500);
  return <Page>
    <div style={tile}><Demo /><span style={label}>Water today</span>
      <span style={big}>{(ml / 1000).toFixed(1)} <span style={{fontSize: 16, color: 'rgba(245,245,247,.6)'}}>of 2.0 L</span></span>
      <Bar share={ml / 2000} color="#5ac8fa" /><span style={small}>{Math.round(ml / 20)}% of the day&rsquo;s goal</span>
      <button type="button" style={btn} onClick={() => setMl(m => Math.min(2000, m + 250))}>Drink 250 ml</button></div>
    <div style={tile}><span style={label}>Intake</span>
      <div style={{display: 'flex', alignItems: 'flex-end', gap: 6, flex: 1, paddingTop: 8}}>
        {[250, 0, 250, 0, 0, 0].map((v, i) => <span key={i} style={{flex: 1, height: `${18 + v / 4}%`, minHeight: 8, background: v ? '#5ac8fa' : 'rgba(255,255,255,.14)', borderRadius: 5}} />)}
      </div><span style={small}>A nudge in the notch when you fall behind.</span></div>
  </Page>;
}

export function CaloriesPage() {
  const [extra, setExtra] = useState(0);
  const total = 1359 + extra;
  return <Page>
    <div style={tile}><Demo /><span style={label}>Calories today</span>
      <span style={big}>{total.toLocaleString()} <span style={{fontSize: 16, color: 'rgba(245,245,247,.6)'}}>of 2,000 kcal</span></span>
      <Bar share={total / 2000} color="#30d158" />
      <button type="button" style={btn} onClick={() => setExtra(e => e + 120)}>Log a snack · 120 kcal</button></div>
    <div style={tile}><span style={label}>Logged</span>
      {[['Nasi goreng + egg', '640'], ['Kopi susu', '180'], ['Ayam geprek', '539']].map(([n, v]) =>
        <span key={n} style={{...small, display: 'flex', justifyContent: 'space-between'}}><span>{n}</span><b style={{color: '#f5f5f7'}}>{v}</b></span>)}
      <span style={{...small, marginTop: 'auto'}}>Ask the assistant to log a meal by voice.</span></div>
  </Page>;
}

export function CameraPage() {
  const [shots, setShots] = useState(0);
  const [rec, setRec] = useState(false);
  return <Page>
    <div style={{...tile, flex: 1.6, background: 'linear-gradient(160deg,#123a5c,#7a3b2e 70%,#d98a4b)', position: 'relative'}}>
      <Demo /><span style={{...small, color: '#fff'}}>Live preview lives here on your desktop. This demo never opens your camera.</span>
      {rec && <span style={{position: 'absolute', top: 12, right: 14, color: '#ff6961', fontWeight: 700, fontSize: 12}}>● REC</span>}
      <span style={{marginTop: 'auto', fontSize: 12, color: 'rgba(255,255,255,.85)'}}>{shots ? `Last shot kept · ${shots} taken in this demo` : 'No shot yet'}</span></div>
    <div style={tile}><span style={label}>Camera</span>
      <button type="button" style={{...btn, marginTop: 8}} onClick={() => setShots(s => s + 1)}>Take photo</button>
      <button type="button" style={{...btn, marginTop: 8, background: rec ? '#ff453a' : 'rgba(255,255,255,.16)', color: '#fff'}} onClick={() => setRec(r => !r)}>{rec ? 'Stop recording' : 'Record'}</button>
      <span style={{...small, marginTop: 'auto'}}>Privacy dot shows while it runs.</span></div>
  </Page>;
}

export function RouterPage() {
  const [scope, setScope] = useState<'read' | 'write'>('read');
  return <Page>
    <div style={tile}><Demo /><span style={label}>Router · connected</span><span style={big}>193 <span style={{fontSize: 16, color: 'rgba(245,245,247,.6)'}}>requests</span></span>
      <span style={small}>1.7M in · 19K out tokens</span><span style={small}>≈ $0.16 estimated cost</span>
      <Bar share={0.62} color="#bf5af2" /></div>
    <div style={tile}><span style={label}>MCP server · 150 tools</span>
      <span style={small}>55 island + 95 world tools, each behind its own scope. A key without the scope never sees the tool.</span>
      <div style={{display: 'flex', gap: 6, marginTop: 'auto'}}>
        {(['read', 'write'] as const).map(s => <button key={s} type="button" onClick={() => setScope(s)}
          style={{...btn, marginTop: 0, background: scope === s ? '#f5f5f7' : 'rgba(255,255,255,.16)', color: scope === s ? '#111' : '#fff'}}>{s} scope</button>)}
      </div><span style={small}>{scope === 'read' ? 'Reads: calendar, prayer, water, media…' : 'Writes need the scope on the key, plus audit.'}</span></div>
  </Page>;
}

export function VitalsPage() {
  const rows: [string, number, string][] = [['CPU', 8, '48 °C'], ['Memory', 47, '7.3 of 15.5 GB'], ['GPU', 25, ''], ['Disk', 61, 'swap 12%'], ['Network', 34, '↓ 2.1 MB/s']];
  return <Page>
    <div style={tile}><Demo /><span style={label}>Vitals · sampled every 2 s</span>
      {rows.map(([n, v, d]) => <span key={n} style={{display: 'grid', gridTemplateColumns: '64px 1fr 74px', gap: 8, alignItems: 'center', fontSize: 12.5}}>
        <b>{n}</b><Bar share={v / 100} color={v > 55 ? '#ff9f0a' : '#30d158'} /><span className="tnum" style={{color: 'rgba(245,245,247,.72)'}}>{v}% {d}</span></span>)}</div>
    <div style={tile}><span style={label}>Machine</span><span style={big}>3d 7h</span><span style={small}>uptime · load 0.82</span>
      <span style={{...small, marginTop: 'auto'}}>From /proc and sysfs, published over D-Bus. Fixture numbers here.</span></div>
  </Page>;
}

export function AppsPage() {
  const apps: [string, string, number][] = [['Brave Origin', '25h 7m', 0.62], ['Ghostty', '8h 12m', 0.2], ['OpenBot', '4h 3m', 0.1], ['Extensions', '1h 18m', 0.04]];
  return <Page>
    <div style={tile}><Demo /><span style={label}>App usage · 7 days</span><span style={big}>40h 40m</span>
      {apps.map(([n, t, s]) => <span key={n} style={{display: 'grid', gridTemplateColumns: '92px 1fr 52px', gap: 8, alignItems: 'center', fontSize: 12.5}}>
        <span style={{overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>{n}</span><Bar share={s} /><span className="tnum">{t}</span></span>)}</div>
    <div style={tile}><span style={label}>Stays home</span>
      <span style={small}>Time in the app in front, kept on this computer. Off until you turn the Apps page on.</span></div>
  </Page>;
}

export function TerminalPage() {
  const [lines, setLines] = useState<string[]>(['$ gnome-shell --version', 'GNOME Shell 51.0']);
  return <Page>
    <div style={{...tile, flex: 1.7, background: '#0b0e14', fontFamily: 'ui-monospace, monospace'}}>
      <Demo />
      {lines.map((l, i) => <span key={i} style={{fontSize: 12.5, color: l.startsWith('$') ? '#7ee787' : 'rgba(245,245,247,.85)'}}>{l}</span>)}
      <button type="button" style={{...btn, marginTop: 'auto'}} onClick={() => setLines(l => [...l.slice(-3), '$ notchfolkd --doctor', 'assistant: ready · speech: local Whisper'])}>Run doctor (demo)</button></div>
    <div style={tile}><span style={label}>Terminal</span>
      <span style={small}>Your shell in the island, or open it in your terminal app. Needs tmux + GTK 4 VTE.</span></div>
  </Page>;
}

export function PhonePage() {
  const [on, setOn] = useState(false);
  return <Page>
    <div style={tile}><Demo /><span style={label}>Shelf on your phone</span>
      <span style={small}>{on ? 'Scan the QR code with your phone to open the shelf on your Wi-Fi.' : 'Share the shelf to your phone over your own Wi-Fi, only while you say so.'}</span>
      <button type="button" style={btn} onClick={() => setOn(o => !o)}>{on ? 'Stop sharing' : 'Start sharing'}</button></div>
    <div style={{...tile, alignItems: 'center', justifyContent: 'center'}}>
      {on
        ? <svg viewBox="0 0 10 10" style={{width: 92, height: 92, background: '#fff', borderRadius: 10, padding: 6}} aria-label="Demo QR code">
            {Array.from({length: 100}, (_, i) => (i * 37 + Math.floor(i / 10) * 11) % 3 === 0
              ? <rect key={i} x={i % 10} y={Math.floor(i / 10)} width="1" height="1" fill="#111" /> : null)}
          </svg>
        : <Icon name="notchfolk-smartphone-symbolic" size={44} />}
      <span style={small}>{on ? 'Demo QR · open Wi-Fi warning shows first' : 'GSConnect devices live on Devices'}</span></div>
  </Page>;
}
