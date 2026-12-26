'use client';

// Notchfolk's own pages in the demo, laid out as the product lays them out (docs/images/*.png):
// weather, prayer, water, calories, camera, router, vitals, app usage, terminal and shelf-on-phone.
// Every number is fixture data and says so on the page.

import {useState, type CSSProperties, type ReactNode} from 'react';
import {useNotchfolk} from '../store';
import {DAYS_ID, Icon, Ring, dateID, useNow} from '../widgets';

const card: CSSProperties = {borderRadius: 16, background: 'rgba(255,255,255,.09)',
  boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.12)', padding: '12px 14px'};
const dim: CSSProperties = {color: 'rgba(255,255,255,.72)'};
const heading: CSSProperties = {fontSize: 15, fontWeight: 700, letterSpacing: '-.01em'};
const small: CSSProperties = {fontSize: 12.5, color: 'rgba(255,255,255,.75)', lineHeight: 1.45};

function Demo() {
  return <span style={{fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,.6)',
    border: '1px solid rgba(255,255,255,.22)', borderRadius: 999, padding: '1px 7px', whiteSpace: 'nowrap'}}>Demo data</span>;
}
function Page({children, style}: {children: ReactNode; style?: CSSProperties}) {
  return <div style={{height: '100%', display: 'flex', flexDirection: 'column', ...style}}
    onClick={e => e.stopPropagation()}>{children}</div>;
}
function Bar({share, color = '#0a84ff', height = 5}: {share: number; color?: string; height?: number}) {
  return <span style={{display: 'block', height, borderRadius: 99, background: 'rgba(255,255,255,.2)', overflow: 'hidden'}}>
    <span style={{display: 'block', height: '100%', width: `${Math.round(Math.min(1, share) * 100)}%`,
      background: color, borderRadius: 99, transition: 'width .4s'}} />
  </span>;
}
function Segmented<T extends string>({options, value, onPick}: {options: T[]; value: T; onPick: (v: T) => void}) {
  return (
    <span style={{display: 'inline-flex', gap: 2, padding: 3, borderRadius: 999, background: 'rgba(255,255,255,.1)'}}>
      {options.map(o => (
        <button key={o} type="button" aria-pressed={o === value} onClick={() => onPick(o)}
          style={{fontSize: 12.5, fontWeight: 600, padding: '4px 13px', borderRadius: 999, whiteSpace: 'nowrap',
            background: o === value ? 'rgba(255,255,255,.28)' : 'transparent',
            color: o === value ? '#fff' : 'rgba(255,255,255,.72)'}}>{o}</button>
      ))}
    </span>
  );
}
const Rain = ({size = 18}: {size?: number}) => <Icon name="notchfolk-weather-fill" size={size} style={{color: '#a8c8e8'}} />;

/* ---------- Weather (weather.png) ---------- */

export function WeatherPage() {
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const framed = useNotchfolk(s => s.framed);
  const today = new Date(useNow(60000));
  const hours: [string, number][] = [['Now', 27.0], ['10', 26.9], ['11', 28.3], ['12', 28.8],
    ['13', 27.7], ['14', 27.7], ['15', 28.6], ['16', 28.6]];
  const shown = framed ? hours.slice(0, 6) : hours;
  const curve = shown.map(([, t], i) => `${i ? 'L' : 'M'}${(i / (shown.length - 1)) * 100} ${44 - (t - 26) * 13}`).join(' ');
  const days = [29, 28, 30, 28, 30].map((t, i) => ({
    day: DAYS_ID[new Date(today.getFullYear(), today.getMonth(), today.getDate() + i).getDay()], t,
  }));
  const stat = (icon: ReactNode, name: string, value: string) => (
    <span style={{display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'center', textAlign: 'center', minWidth: 0}}>
      <span style={{...small, fontSize: framed ? 10.5 : 12.5, display: 'inline-flex', gap: 4, alignItems: 'center', whiteSpace: 'nowrap'}}>{icon}{name}</span>
      <b className="tnum" style={{fontSize: framed ? 11 : 13, whiteSpace: 'nowrap'}}>{value}</b>
    </span>
  );
  return (
    <Page style={{flexDirection: narrow || framed ? 'column' : 'row', gap: narrow ? 8 : framed ? 18 : 26}}>
      <div style={{width: narrow || framed ? '100%' : '41%', flex: 'none', display: 'flex', flexDirection: 'column'}}>
        <span style={{display: 'flex', alignItems: 'center', gap: 8}}>
          <span style={{...small, fontSize: 13.5, fontWeight: 600, flex: 1}}>Bogor, Indonesia</span><Demo />
        </span>
        <span style={{display: 'flex', alignItems: 'center', gap: 14, paddingTop: 8}}>
          <span style={{width: framed ? 44 : 56, height: framed ? 44 : 56, borderRadius: 28, flex: 'none', display: 'flex', alignItems: 'center',
            justifyContent: 'center', background: 'radial-gradient(circle at 35% 30%, #4a90d9, #1d4e79)'}}>
            <Rain size={framed ? 24 : 30} />
          </span>
          <span className="tnum" style={{fontSize: narrow ? 42 : framed ? 38 : 54, fontWeight: 300, letterSpacing: '-.02em', lineHeight: 1}}>27.0 °C</span>
        </span>
        <span style={{fontSize: 15, padding: framed ? '8px 0 12px 58px' : '8px 0 12px 70px'}}>Bogor: Light rain</span>
        <span style={{display: 'flex', justifyContent: 'space-between', padding: '0 6px'}}>
          {stat(<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M3 8h9a3 3 0 1 0-3-3M2 12h13a3 3 0 1 1-3 3M4 16h6" /></svg>, 'Wind', framed ? '22,2 km/h' : 'W 22,2 km/h')}
          {stat(<Icon name="notchfolk-sun-symbolic" size={13} />, 'Daylight', '05:34–18:03')}
          {stat(<Icon name="notchfolk-water-tab" size={13} />, 'Humidity', '94%')}
        </span>
        <span style={{...small, fontWeight: 600, paddingTop: 16}}>5-day forecast</span>
        <span style={{display: 'flex', justifyContent: 'space-between', paddingTop: 6}}>
          {days.map(d => (
            <span key={d.day} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3}}>
              <span style={small}>{d.day}</span><Rain size={17} />
              <b className="tnum" style={{fontSize: 13.5}}>{d.t}°</b>
            </span>
          ))}
        </span>
      </div>
      {!narrow && !framed && (
        <div style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column'}}>
          <span style={{...small, fontWeight: 600, textAlign: 'center'}}>Hourly forecast</span>
          <svg viewBox="0 0 100 48" preserveAspectRatio="none" aria-hidden style={{width: '100%', height: 74, marginTop: 4}}>
            <path d={curve} fill="none" stroke="#5ab0f0" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            {shown.map(([, t], i) => (
              <circle key={i} cx={(i / (shown.length - 1)) * 100} cy={44 - (t - 26) * 13} r="1.6" fill="#5ab0f0" />
            ))}
          </svg>
          <span style={{display: 'flex', justifyContent: 'space-between'}}>
            {shown.map(([h, t]) => (
              <span key={h} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, minWidth: framed ? 27 : 42}}>
                <span style={small}>{h}</span><Rain size={17} />
                <span className="tnum" style={{fontSize: framed ? 11 : 12.5, fontWeight: 600, whiteSpace: 'nowrap'}}>{t.toFixed(1)}°</span>
              </span>
            ))}
          </span>
          <span style={{display: 'flex', alignItems: 'center', gap: 7, paddingTop: 20}}>
            <Icon name="notchfolk-warning-symbolic" size={15} style={{color: '#ff9f0a'}} />
            <span style={heading}>Recent earthquakes</span>
          </span>
          <span style={{...card, display: 'flex', alignItems: 'center', gap: 14, marginTop: 8, padding: '10px 14px'}}>
            <span className="tnum" style={{fontSize: 14, fontWeight: 700, background: 'rgba(255,255,255,.16)',
              borderRadius: 999, padding: '5px 14px'}}>M5.1</span>
            <span style={{minWidth: 0}}>
              <span className="notchfolk-ellipsis" style={{fontSize: 13.5, fontWeight: 600}}>87 km BaratDaya TANGGAMUS-Lampung</span>
              <span className="tnum" style={small}>259 km · 18 km · 22 Des 2026 · 16:30:16 WIB</span>
            </span>
          </span>
        </div>
      )}
    </Page>
  );
}

/* ---------- Prayer (prayer.png) ---------- */

const PRAYERS: [string, string][] = [['Subuh', '04:11'], ['Dzuhur', '11:52'], ['Ashar', '15:19'],
  ['Maghrib', '18:07'], ['Isya', '19:23']];

export function PrayerPage() {
  const framed = useNotchfolk(s => s.framed);
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const now = new Date(useNow(30000));
  const mins = now.getHours() * 60 + now.getMinutes();
  const at = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
  let next = PRAYERS.findIndex(([, t]) => at(t) > mins);
  if (next < 0)
    next = 0;
  const [name, time] = PRAYERS[next];
  const prevAt = next === 0 ? at(PRAYERS[PRAYERS.length - 1][1]) - 1440 : at(PRAYERS[next - 1][1]);
  const nextAt = at(time) + (next === 0 && mins > at(time) ? 1440 : 0);
  const left = Math.max(0, nextAt - mins);
  const share = Math.min(1, Math.max(0, (mins - prevAt) / Math.max(1, nextAt - prevAt)));
  const f = (at(PRAYERS[0][1]) <= mins && mins <= at(PRAYERS[PRAYERS.length - 1][1]))
    ? (mins - at(PRAYERS[0][1])) / (at(PRAYERS[PRAYERS.length - 1][1]) - at(PRAYERS[0][1])) : share;
  const dotX = 12 + f * 576;
  const dotY = (1 - f) * (1 - f) * 88 + 2 * (1 - f) * f * -6 + f * f * 88;
  return (
    <Page>
      <span style={{display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap'}}>
        <Icon name="notchfolk-prayer-fill" size={16} />
        <span style={{...heading, flex: 1}}>Prayer</span>
        <span style={{...small, whiteSpace: 'nowrap'}}>Bogor · {dateID(now)}</span><Demo />
      </span>
      <div style={{display: 'flex', flexDirection: narrow || framed ? 'column' : 'row', gap: narrow ? 10 : framed ? 8 : 30, alignItems: narrow || framed ? 'stretch' : 'center', flex: 1, minHeight: 0, paddingTop: narrow || framed ? 10 : 0}}>
        <div style={{...card, width: narrow || framed ? '100%' : 252, flex: 'none', padding: framed ? '10px 16px' : '14px 16px'}}>
          <span style={{display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700,
            letterSpacing: '.08em', color: '#ffb340'}}>UP NEXT <Icon name="notchfolk-sun-symbolic" size={12} /></span>
          <div style={{fontSize: narrow || framed ? 26 : 32, fontWeight: 700, letterSpacing: '-.02em', padding: '2px 0 4px'}}>{name}</div>
          <span style={{display: 'flex', alignItems: 'baseline', gap: 8, paddingBottom: 10}}>
            <b className="tnum" style={{fontSize: 17, color: '#ffb340'}}>{time}</b>
            <span className="tnum" style={small}>in {Math.floor(left / 60)}h {left % 60}m</span>
          </span>
          <Bar share={share} color="#ff9f0a" height={4} />
        </div>
        <div style={{flex: 1, minWidth: 0}}>
          <svg viewBox="0 0 600 100" aria-hidden style={{width: '100%', display: 'block'}}>
            <defs>
              <linearGradient id="nfk-arc" x1="0" x2="1">
                <stop offset="0" stopColor="#2f7fe0" /><stop offset="1" stopColor="#8b5cf6" />
              </linearGradient>
            </defs>
            <path d="M12 88 Q 300 -6 588 88" fill="none" stroke="url(#nfk-arc)" strokeWidth="3" strokeLinecap="round" />
            {PRAYERS.map(([, t], i) => {
              const p = (at(t) - at(PRAYERS[0][1])) / (at(PRAYERS[PRAYERS.length - 1][1]) - at(PRAYERS[0][1]));
              const y = (1 - p) * (1 - p) * 88 + 2 * (1 - p) * p * -6 + p * p * 88;
              return <circle key={i} cx={12 + p * 576} cy={y} r="3.4" fill="#cfe4ff" />;
            })}
            <circle cx={dotX} cy={dotY} r="9" fill="rgba(255,159,10,.3)" />
            <circle cx={dotX} cy={dotY} r="4.6" fill="#ffb340" />
          </svg>
          <span style={{display: 'flex', justifyContent: 'space-between'}}>
            {PRAYERS.map(([n, t], i) => (
              <span key={n} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, minWidth: framed ? 30 : 40}}>
                <span style={{fontSize: framed ? 10.5 : 12, fontWeight: i === next ? 700 : 500,
                  color: i === next ? '#fff' : 'rgba(255,255,255,.62)'}}>{n}</span>
                <span className="tnum" style={{fontSize: framed ? 10.5 : 12, fontWeight: i === next ? 700 : 500,
                  color: i === next ? '#ffb340' : 'rgba(255,255,255,.62)'}}>{t}</span>
              </span>
            ))}
          </span>
          <div style={{...small, fontSize: 11, textAlign: 'center', paddingTop: 8}}>Aladhan · Asia/Jakarta</div>
        </div>
      </div>
    </Page>
  );
}

/* ---------- Water (water.png) ---------- */

export function WaterPage() {
  const framed = useNotchfolk(s => s.framed);
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const [ml, setMl] = useState(500);
  const [goal, setGoal] = useState(2000);
  const pct = Math.round((ml / goal) * 100);
  return (
    <Page style={{flexDirection: narrow || framed ? 'column' : 'row', gap: narrow ? 14 : framed ? 10 : 34}}>
      <div style={{width: narrow || framed ? '100%' : 272, flex: 'none', display: 'flex', flexDirection: 'column'}}>
        <span style={{display: 'flex', alignItems: 'center', gap: 8}}>
          <Icon name="notchfolk-water-fill" size={16} style={{color: '#5ac8fa'}} />
          <span style={{...heading, flex: 1, whiteSpace: 'nowrap', fontSize: narrow ? 14 : 15}}>Water Reminder</span><Demo />
        </span>
        <span className="tnum" style={{paddingTop: 10, lineHeight: 1}}>
          <b style={{fontSize: 40, fontWeight: 700, letterSpacing: '-.03em'}}>{(ml / 1000).toFixed(1)}</b>
          <span style={{fontSize: 16, ...dim}}> / {(goal / 1000).toFixed(1)} L</span>
        </span>
        <span className="tnum" style={{...small, padding: '8px 0'}}>
          Today · {pct}% · {Math.max(0, (goal - ml) / 1000).toFixed(1)} L left
        </span>
        <Bar share={ml / goal} color="#0a84ff" height={6} />
        <span style={{display: 'flex', gap: 8, marginTop: narrow || framed ? 12 : 'auto', paddingBottom: 2, flexWrap: 'wrap'}}>
          <button type="button" onClick={() => setMl(m => Math.min(goal, m + 250))}
            style={{display: 'inline-flex', alignItems: 'center', gap: 7, background: '#0a84ff', color: '#fff',
              fontSize: 13.5, fontWeight: 700, borderRadius: 999, padding: '8px 16px', whiteSpace: 'nowrap'}}>
            <Icon name="notchfolk-water-fill" size={14} />Drink · 250 ml
          </button>
          <button type="button" aria-label="Water goal" onClick={() => setGoal(g => (g === 2000 ? 2500 : 2000))}
            style={{display: 'inline-flex', alignItems: 'center', gap: 7, background: 'rgba(10,10,12,.72)', color: '#fff',
              fontSize: 13.5, fontWeight: 700, borderRadius: 999, padding: '8px 16px', whiteSpace: 'nowrap'}}>
            <Icon name="notchfolk-settings" size={14} />Settings
          </button>
        </span>
      </div>
      <div style={{flex: 1, minWidth: 0, minHeight: narrow ? 104 : framed ? 72 : undefined, position: 'relative', marginBottom: 22}}>
        {[600, 300, 0].map(v => (
          <span key={v} style={{position: 'absolute', left: 0, right: 34, bottom: `${(v / 650) * 100}%`,
            borderTop: '1px solid rgba(255,255,255,.16)'}}>
            <span className="tnum" style={{position: 'absolute', right: -34, top: -8, fontSize: 11, ...dim}}>
              {v === 0 ? '0 ml' : v}
            </span>
          </span>
        ))}
        <span aria-hidden style={{position: 'absolute', left: '56%', bottom: 0, width: 11, borderRadius: 6,
          height: `${Math.min(92, (ml / 650) * 100)}%`, background: '#3aa0e8', transition: 'height .4s'}} />
        {['03', '06', '09', '12'].map((h, i) => (
          <span key={h} className="tnum" style={{position: 'absolute', bottom: -22, fontSize: 11, ...dim,
            left: `${6 + i * 27}%`}}>{h}</span>
        ))}
      </div>
    </Page>
  );
}

/* ---------- Router (router.png) ---------- */

export function RouterPage() {
  const narrow = useNotchfolk(s => s.narrow);
  const framed = useNotchfolk(s => s.framed);
  const [range, setRange] = useState<'Today' | '24h' | '7d'>('24h');
  const [scope, setScope] = useState<'read' | 'write'>('read');
  const stats = {
    Today: ['96', '0.9M / 11K', '$0.08'],
    '24h': ['193', '1.7M / 19K', '$0.16'],
    '7d': ['1,204', '10.4M / 121K', '$0.97'],
  }[range];
  const rows: [string, string, string][] = [['3K → 53', 'OK', 'now'], ['3K → 8', 'OK', '3h ago'],
    ['3K → 10', 'OK', '3h ago'], ['3K → 9', 'OK', '3h ago'], ['3K → 10', 'OK', '3h ago'], ['3K → 6', 'OK', '4h ago']];
  return (
    <Page>
      <span style={{display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', rowGap: 8}}>
        <Icon name="notchfolk-router-fill" size={17} />
        <span style={heading}>Router</span>
        <span style={{display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12, fontWeight: 600,
          background: 'rgba(255,255,255,.1)', borderRadius: 999, padding: '4px 12px 4px 9px'}}>
          <span style={{width: 4, height: 14, borderRadius: 2, background: '#30d158'}} />Connected
        </span>
        <span style={{flex: 1}} /><Demo />
        <Segmented options={['Today', '24h', '7d']} value={range} onPick={setRange} />
      </span>
      <span style={{display: 'grid', gridTemplateColumns: '1fr 1.5fr 1fr', gap: 8, paddingTop: 10}}>
        {[['Requests', stats[0]], ['Tokens in / out', stats[1]], ['Est. cost', stats[2]]].map(([n, v]) => (
          <span key={n} style={{...card, padding: '8px 13px', display: 'block'}}>
            <span style={{...small, display: 'block'}}>{n}</span>
            <b className="tnum" style={{fontSize: narrow ? 15 : 17, whiteSpace: 'nowrap'}}>{v}</b>
          </span>
        ))}
      </span>
      <div style={{display: 'flex', gap: 26, flex: 1, minHeight: 0, paddingTop: 10}}>
        <div style={{flex: 1.15, minWidth: 0, display: 'flex', flexDirection: 'column'}}>
          <span style={{display: 'flex', justifyContent: 'space-between'}}>
            <span style={{fontSize: 13, fontWeight: 700}}>Activity</span>
            <span style={small}>10 recent</span>
          </span>
          <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden style={{width: '100%', flex: 1, marginTop: 4}}>
            <path d="M0 8 L100 8 L100 40 L0 40 Z" fill="rgba(48,209,88,.22)" />
            <path d="M0 8 L100 8" stroke="#3ddc74" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <circle cx="18" cy="8" r="2" fill="#3ddc74" />
          </svg>
          <span className="tnum notchfolk-ellipsis" style={{fontSize: 11.5, paddingTop: 5, lineHeight: 1.45}}>
            <b style={{color: '#3ddc74'}}>TOP</b> <span style={dim}>deepseek-v4.1-flash (codebuddy-intl) · 1.7M</span>
          </span>
          <span style={{display: 'flex', alignItems: 'center', gap: 6, paddingTop: 5}}>
            <span style={{fontSize: 11.5, ...dim}}>MCP · 150 tools ·</span>
            {(['read', 'write'] as const).map(s => (
              <button key={s} type="button" aria-pressed={scope === s} onClick={() => setScope(s)}
                style={{fontSize: 11, fontWeight: 700, borderRadius: 999, padding: '2px 9px',
                  background: scope === s ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.1)',
                  color: scope === s ? '#fff' : 'rgba(255,255,255,.7)'}}>{s}</button>
            ))}
          </span>
        </div>
        {!narrow && (
          <div style={{flex: 1, minWidth: 0}}>
            <span style={{display: 'flex', justifyContent: 'space-between'}}>
              <span style={{fontSize: 13, fontWeight: 700}}>Recent requests</span>
              <span className="tnum" style={small}>193 total</span>
            </span>
            {rows.map(([tok, ok, when], i) => (
              <span key={i} className="tnum" style={{display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5, paddingTop: 5}}>
                <span className="notchfolk-ellipsis" style={{flex: 1, minWidth: 0, ...dim}}>deepseek-v4.1-flash</span>
                <span style={dim}>{tok}</span>
                <span style={{width: 4, height: 13, borderRadius: 2, background: '#30d158'}} />
                <b style={{color: '#3ddc74', fontSize: 11.5}}>{ok}</b>
                <span style={{...dim, minWidth: 44, textAlign: 'right'}}>{when}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </Page>
  );
}

/* ---------- Vitals (vitals.png) ---------- */

export function VitalsPage() {
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const framed = useNotchfolk(s => s.framed);
  const spark = (pts: string) => (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden style={{width: '100%', height: 26, marginTop: 'auto'}}>
      <polyline points={pts} fill="none" stroke="rgba(255,255,255,.75)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
  const tile = (name: string, value: string, detail: string, pts: string) => (
    <span style={{...card, display: 'flex', flexDirection: 'column', minHeight: 92}}>
      <span style={small}>{name}</span>
      <b className="tnum" style={{fontSize: framed ? 16 : 19, paddingTop: 1, whiteSpace: 'nowrap'}}>{value}</b>
      <span className="tnum" style={{...small, fontSize: 11.5}}>{detail}</span>
      {spark(pts)}
    </span>
  );
  const more = (name: string, share: number, color: string, right: string) => (
    <span style={{display: 'grid', gridTemplateColumns: narrow ? '56px 1fr auto' : '92px 1fr auto', gap: narrow ? 9 : 12, alignItems: 'center', paddingTop: 7}}>
      <span style={small}>{name}</span>
      <Bar share={share} color={color} height={5} />
      <span className="tnum" style={{fontSize: 12, whiteSpace: 'nowrap', ...dim}}>{right}</span>
    </span>
  );
  return (
    <Page>
      <span style={{display: 'flex', justifyContent: 'flex-end'}}><Demo /></span>
      <span style={{display: 'grid', gridTemplateColumns: narrow ? '1fr 1fr' : 'repeat(4, 1fr)', gap: 8, paddingTop: 2}}>
        {tile('CPU', '8%', '8 cores · 52°C', '0,8 30,10 55,24 75,26 100,25')}
        {tile('Memory', '47%', '7.1 of 15.2 GB', '0,28 40,28 40,14 100,14')}
        {tile('GPU', '25%', '', '0,24 35,24 55,19 80,23 100,22')}
        {tile('Network', '↓ 1.7 KB/s', '↑ 1.4 KB/s', '0,26 25,12 45,25 70,8 100,24')}
      </span>
      <span style={{...small, paddingTop: 12}}>More</span>
      {more('Disk', 0.72, '#ff9f0a', '72%  171 / 238 GB')}
      {more('Swap', 0.06, '#ff9f0a', '6%  1.0 / 15.2 GB')}
      <span className="tnum" style={{display: 'flex', justifyContent: 'space-between', paddingTop: 9, fontSize: 12}}>
        <span style={dim}>Load</span><span>2.08 · 2.01 · 1.99 · 346 proc</span>
      </span>
      <span className="tnum" style={{display: 'flex', justifyContent: 'space-between', paddingTop: 4, fontSize: 12}}>
        <span style={dim}>CPU frequency</span><span>0.75 GHz</span>
      </span>
      <span className="tnum" style={{...small, paddingTop: 4}}>61% &nbsp;Up 4d 14h 38m</span>
    </Page>
  );
}

/* ---------- Calories (calories.png) ---------- */

export function CaloriesPage() {
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const [meals, setMeals] = useState<[string, number][]>([['nasi goreng with eggs', 1359]]);
  const [draft, setDraft] = useState('');
  const total = meals.reduce((a, [, k]) => a + k, 0);
  const add = () => {
    setMeals(m => [...m.slice(-1), [draft.trim() || 'snack', 120]]);
    setDraft('');
  };
  return (
    <Page style={{flexDirection: narrow ? 'column' : 'row', gap: narrow ? 12 : 22}}>
      <div style={{width: narrow ? '100%' : 128, flex: 'none', display: 'flex', flexDirection: narrow ? 'row' : 'column', alignItems: 'center', justifyContent: narrow ? 'center' : undefined, gap: narrow ? 18 : 6}}>
        <Ring size={104} width={6} value={total / 2000} color="#ff453a" track={0.16}>
          <span style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
            <Icon name="notchfolk-flame-fill" size={13} style={{color: '#ff6961'}} />
            <b className="tnum" style={{fontSize: 24, lineHeight: 1.1}}>{total.toLocaleString('id-ID')}</b>
            <span style={{fontSize: 10.5, ...dim}}>kcal</span>
          </span>
        </Ring>
        <span className="tnum" style={{fontSize: 11.5, textAlign: 'center'}}>
          <b>{Math.round((total / 2000) * 100)}% of 2,000 kcal</b><br />
          <span style={dim}>{Math.max(0, 2000 - total)} kcal left</span>
        </span>
      </div>
      <div style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column'}}>
        <span style={{display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap'}}>
          <span style={{...heading, fontSize: 13.5, flex: 1, whiteSpace: 'nowrap'}}>Today&rsquo;s Intake</span>
          <Demo />
          <span className="tnum" style={{fontSize: 11, fontWeight: 600, background: 'rgba(255,255,255,.14)',
            borderRadius: 999, padding: '2px 9px'}}>{meals.length} meal{meals.length > 1 ? 's' : ''}</span>
        </span>
        {meals.map(([n, k], i) => (
          <span key={i} style={{...card, display: 'flex', alignItems: 'center', gap: 10, marginTop: 8, padding: '9px 13px'}}>
            <span style={{flex: 1, fontSize: 13, lineHeight: 1.35}}>{n}</span>
            <b className="tnum" style={{fontSize: 12.5, color: '#ff6961'}}>+{k} kcal</b>
          </span>
        ))}
        <span style={{display: 'flex', gap: 8, marginTop: narrow ? 12 : 'auto', paddingBottom: 4}}>
          <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Food item..."
            aria-label="Food item" onKeyDown={e => e.key === 'Enter' && add()}
            style={{flex: 1, minWidth: 0, background: 'rgba(255,255,255,.09)', borderRadius: 999,
              padding: '8px 15px', fontSize: 13, color: '#fff'}} />
          <button type="button" aria-label="Log food" onClick={add}
            style={{width: 34, height: 34, borderRadius: 17, background: '#ff453a', color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none'}}>
            <Icon name="notchfolk-plus-symbolic" size={15} />
          </button>
        </span>
      </div>
    </Page>
  );
}

/* ---------- Camera (camera.png) ---------- */

export function CameraPage() {
  const [shots, setShots] = useState(0);
  const [rec, setRec] = useState(false);
  return (
    <Page>
      <div style={{position: 'relative', flex: 1, borderRadius: 16, overflow: 'hidden',
        background: 'repeating-linear-gradient(90deg, #6b6f7d 0 34px, #4c4f63 34px 52px, #83879a 52px 78px)'}}>
        <span style={{position: 'absolute', top: 10, left: 12, display: 'flex', gap: 8, alignItems: 'center'}}>
          <Demo />
          <span style={{fontSize: 11.5, color: 'rgba(255,255,255,.85)'}}>This demo never opens your camera</span>
        </span>
        {rec && <span style={{position: 'absolute', top: 10, right: 14, color: '#ff6961', fontWeight: 700, fontSize: 12}}>● REC</span>}
        <span style={{position: 'absolute', left: 12, bottom: 12, fontSize: 12, color: 'rgba(255,255,255,.9)'}}>
          {shots ? `Last shot kept · ${shots} taken in this demo` : 'Camera'}
        </span>
        <span style={{position: 'absolute', left: '50%', bottom: 12, transform: 'translateX(-50%)',
          display: 'flex', alignItems: 'center', gap: 16}}>
          <button type="button" aria-label="Take photo" onClick={() => setShots(s => s + 1)}
            style={{width: 44, height: 44, borderRadius: 22, border: '3px solid #fff', background: 'rgba(255,255,255,.25)'}} />
          <button type="button" aria-label={rec ? 'Stop recording' : 'Record'} onClick={() => setRec(r => !r)}
            style={{width: 20, height: 20, borderRadius: rec ? 5 : 10, background: '#ff453a',
              boxShadow: '0 0 0 2px rgba(255,255,255,.7)'}} />
        </span>
      </div>
    </Page>
  );
}

/* ---------- Apps (apps.png / glass.png) ---------- */

export function AppsPage() {
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const [range, setRange] = useState<'Today' | '7 days' | '30 days'>('7 days');
  const rows: [string, string, string, number][] = [
    ['Brave Origin (nightly)', 'notchfolk-globe', '25h 7m', 1],
    ['Ghostty', 'notchfolk-terminal-fill', '6h 31m', 0.26],
    ['OpenBot', 'notchfolk-sparkle-symbolic', '2h 53m', 0.12],
    ['Extensions', 'notchfolk-settings', '2h 22m', 0.1],
  ];
  const total = {'Today': '6h 32m today', '7 days': '40h 40m in 7 days', '30 days': '151h 9m in 30 days'}[range];
  return (
    <Page>
      <span style={{display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', rowGap: 8}}>
        <span style={{...heading, flex: 1, whiteSpace: 'nowrap'}}>App Usage</span>
        <span className="tnum" style={{...small, whiteSpace: 'nowrap'}}>{total}</span><Demo />
        <Segmented options={['Today', '7 days', '30 days']} value={range} onPick={setRange} />
      </span>
      <span style={{display: 'flex', flexDirection: 'column', gap: 13, paddingTop: 14}}>
        {rows.map(([n, icon, t, share]) => (
          <span key={n} style={{display: 'grid', gridTemplateColumns: narrow ? '1fr 58px' : 'minmax(120px,190px) 1fr 58px', gap: narrow ? '5px 12px' : 14, alignItems: 'center'}}>
            <span style={{display: 'inline-flex', alignItems: 'center', gap: 9, fontSize: 13.5, minWidth: 0}}>
              <span style={{width: 22, height: 22, borderRadius: 6, flex: 'none', display: 'inline-flex',
                alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,.16)'}}>
                <Icon name={icon} size={13} />
              </span>
              <span className="notchfolk-ellipsis">{n}</span>
            </span>
            <span className="tnum" style={{fontSize: 12.5, textAlign: 'right', order: narrow ? 2 : 3}}>{t}</span>
            <span style={{order: narrow ? 3 : 2, gridColumn: narrow ? '1 / -1' : undefined}}><Bar share={share} color="#fff" height={4} /></span>
          </span>
        ))}
      </span>
    </Page>
  );
}

/* ---------- Terminal (terminal.png) ---------- */

export function TerminalPage() {
  const [lines, setLines] = useState<string[]>([]);
  if (!lines.length)
    return (
      <Page style={{alignItems: 'center', justifyContent: 'center', gap: 5}}>
        <Icon name="notchfolk-terminal-fill" size={26} style={{color: 'rgba(255,255,255,.75)'}} />
        <span style={{fontSize: 14, fontWeight: 600, paddingTop: 4}}>Opening terminal…</span>
        <span style={small}>Your shell, here or in an external terminal</span>
        <button type="button" onClick={() => setLines(['$ gnome-shell --version', 'GNOME Shell 51.0'])}
          style={{display: 'inline-flex', alignItems: 'center', gap: 7, marginTop: 8, fontSize: 12.5, fontWeight: 600,
            background: 'rgba(255,255,255,.16)', borderRadius: 999, padding: '6px 15px'}}>
          <Icon name="notchfolk-terminal-symbolic" size={13} />Open terminal
        </button>
        <span style={{paddingTop: 6}}><Demo /></span>
      </Page>
    );
  return (
    <Page>
      <div style={{...card, flex: 1, background: 'rgba(8,10,14,.55)', fontFamily: 'var(--mono, monospace)',
        display: 'flex', flexDirection: 'column', gap: 4}}>
        <span style={{alignSelf: 'flex-end'}}><Demo /></span>
        {lines.map((l, i) => (
          <span key={i} style={{fontSize: 12.5, color: l.startsWith('$') ? '#7ee787' : 'rgba(255,255,255,.85)'}}>{l}</span>
        ))}
        <button type="button" onClick={() => setLines(l => [...l.slice(-4), '$ notchfolkd --doctor',
          'assistant: ready · speech: local Whisper'])}
          style={{marginTop: 'auto', alignSelf: 'flex-start', fontSize: 12.5, fontWeight: 600,
            background: 'rgba(255,255,255,.16)', borderRadius: 999, padding: '6px 15px'}}>Run doctor (demo)</button>
      </div>
    </Page>
  );
}

/* ---------- Phone (phone.png) ---------- */

export function PhonePage() {
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const [on, setOn] = useState(true);
  return (
    <Page>
      <span style={{display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', rowGap: 8}}>
        <Segmented options={['Clipboard', 'Files', 'Phone']} value="Phone" onPick={() => {}} />
        <span style={{flex: 1}} /><Demo />
        <button type="button" onClick={() => setOn(o => !o)}
          style={{fontSize: 12.5, fontWeight: 600, background: 'rgba(255,255,255,.16)',
            borderRadius: 999, padding: '5px 15px'}}>{on ? 'Stop' : 'Start sharing'}</button>
      </span>
      <div style={{display: 'flex', flexDirection: narrow ? 'column' : 'row', gap: narrow ? 14 : 24, flex: 1, minHeight: 0, paddingTop: 12}}>
        <div style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5}}>
          <span style={heading}>Scan with your phone</span>
          <span style={small}><b>1</b>&nbsp; <span style={{color: '#ffb340'}}>Open Wi-Fi: others nearby could see the files · try a hotspot</span></span>
          <span style={small}><b>2</b>&nbsp; Scan the code with the camera</span>
          <span style={small}><b>3</b>&nbsp; Allow it here with the code it shows</span>
          <span style={{...small, marginTop: 'auto'}}>Can&rsquo;t scan? Send the link another way</span>
        </div>
        <div style={{flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, paddingBottom: narrow ? 4 : 0}}>
          {on
            ? <svg viewBox="0 0 10 10" style={{width: 104, height: 104, background: '#fff', borderRadius: 10, padding: 6}} aria-label="Demo QR code">
                {Array.from({length: 100}, (_, i) => (i * 37 + Math.floor(i / 10) * 11) % 3 === 0
                  ? <rect key={i} x={i % 10} y={Math.floor(i / 10)} width="1" height="1" fill="#111" /> : null)}
              </svg>
            : <Icon name="notchfolk-smartphone-symbolic" size={64} style={{color: 'rgba(255,255,255,.6)'}} />}
          <span style={{fontSize: 12, fontWeight: 600, background: 'rgba(255,255,255,.14)',
            borderRadius: 999, padding: '4px 13px'}}>{on ? 'Copy link' : 'Sharing is off'}</span>
        </div>
      </div>
    </Page>
  );
}
