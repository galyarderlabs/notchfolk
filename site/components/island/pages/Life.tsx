'use client';

// Notchfolk's own pages in the demo, laid out as the product lays them out (docs/images/*.png):
// weather, prayer, water, calories, camera, router, vitals, app usage, terminal and shelf-on-phone.
// Every number is fixture data and says so on the page.

import {useEffect, useId, useState, type CSSProperties, type ReactNode} from 'react';
import {asset} from '@/lib/asset';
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

const PRAYERS = [
  {name: 'Subuh', time: '04:11', color: '#4facff'},
  {name: 'Dzuhur', time: '11:52', color: '#d9e0a6'},
  {name: 'Ashar', time: '15:19', color: '#ffcf7a'},
  {name: 'Maghrib', time: '18:07', color: '#ff9c45'},
  {name: 'Isya', time: '19:23', color: '#ad7dff'},
];
const prayerMinute = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const prayerArcY = (x: number) => 55 - 40 * 4 * x * (1 - x);

export function PrayerPage() {
  const stacked = useNotchfolk(s => s.framed || s.narrow);
  const gradient = useId();
  const [reminders, setReminders] = useState(true);
  const now = new Date(useNow(30000));
  const mins = now.getHours() * 60 + now.getMinutes();
  const upcoming = PRAYERS.findIndex(({time}) => prayerMinute(time) > mins);
  const tomorrow = upcoming < 0;
  const next = tomorrow ? 0 : upcoming;
  const {name, time} = PRAYERS[next];
  const nextAt = prayerMinute(time) + (tomorrow ? 1440 : 0);
  const prevAt = next === 0
    ? prayerMinute(PRAYERS[PRAYERS.length - 1].time) - (tomorrow ? 0 : 1440)
    : prayerMinute(PRAYERS[next - 1].time);
  const left = nextAt - mins;
  const countdown = left >= 60 ? `${Math.floor(left / 60)}h ${left % 60}m` : `${left}m`;
  const share = (mins - prevAt) / (nextAt - prevAt);
  const currentX = (next - 0.5 + share) / PRAYERS.length;

  return (
    <Page>
      <div className="notchfolk-prayer-heading">
        <Icon name="notchfolk-prayer" size={17} />
        <span style={{...heading, flex: 1}}>Prayer</span>
        <span className="notchfolk-prayer-date">Bogor · {dateID(now)}</span><Demo />
      </div>
      <div className={`notchfolk-prayer-layout${stacked ? ' stacked' : ''}`}>
        <div className="notchfolk-prayer-card" style={{'--mosque': `url(${asset('/pictures/prayer-mosque.png')})`} as CSSProperties}>
          <span className="notchfolk-prayer-up-next">UP NEXT <Icon name="notchfolk-prayer" size={12} /></span>
          <div className="notchfolk-prayer-next-name">{name}</div>
          <div className="notchfolk-prayer-details tnum">
            <b>{time}</b>
            <span>{tomorrow ? 'Tomorrow · ' : 'in '}{countdown}</span>
            <span aria-hidden><Ring size={23} value={share} width={2.5} color="#ffcb79" /></span>
          </div>
          <button type="button" className="notchfolk-prayer-reminder" aria-pressed={reminders}
            aria-label="Prayer reminders" onClick={() => setReminders(value => !value)}>
            <span>Adzan {name} · Notification {reminders ? 'on' : 'off'}</span>
            <Icon name={reminders ? 'notchfolk-bell' : 'notchfolk-bell-off'} size={14} />
          </button>
        </div>
        <div className="notchfolk-prayer-timeline">
          <div className="notchfolk-prayer-arc" aria-hidden>
            <svg viewBox="0 0 500 64" preserveAspectRatio="none">
              <defs>
                <linearGradient id={gradient}>
                  {PRAYERS.map(({color}, i) => <stop key={color} offset={(i + 0.5) / PRAYERS.length} stopColor={color} />)}
                </linearGradient>
              </defs>
              <path d="M2 54.36 Q250 -24.36 498 54.36" fill="none" stroke={`url(#${gradient})`}
                strokeWidth="2.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {PRAYERS.map(({name: prayer, color}, i) => {
              const x = (i + 0.5) / PRAYERS.length;
              return <span key={prayer} className={`notchfolk-prayer-stem${i === next ? ' next' : ''}`}
                style={{left: `${x * 100}%`, top: `${prayerArcY(x) / 64 * 100}%`, '--dot': i === next ? '#ffab50' : color} as CSSProperties} />;
            })}
            {next > 0 && share > 0.12 && share < 0.82 && <span className="notchfolk-prayer-current"
              style={{left: `${currentX * 100}%`, top: `${prayerArcY(currentX) / 64 * 100}%`}} />}
          </div>
          <div className="notchfolk-prayer-times">
            {PRAYERS.map(({name: prayer, time: value}, i) => (
              <div key={prayer} aria-current={i === next ? 'true' : undefined}>
                <span>{prayer}</span>
                <time className="tnum" dateTime={value}>{value}</time>
              </div>
            ))}
          </div>
          <div className="notchfolk-prayer-source">Aladhan · Asia/Jakarta</div>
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
  const [range, setRange] = useState<'Today' | '24h' | '7d'>('24h');
  const stats = {Today: ['48', '1.0M', '24K', '$0.03'], '24h': ['97', '2.1M', '53K', '$0.07'], '7d': ['604', '12.4M', '310K', '$0.42']}[range];
  const rows = ['54', '143', '232', '321', '410', '499', '588', '677'];
  const panel: CSSProperties = {...card, borderRadius: 11, padding: '8px 10px', minWidth: 0};
  return (
    <Page style={{gap: 8}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
        <Icon name="notchfolk-router-fill" size={16} /><strong style={heading}>Router</strong>
        <span style={{fontSize: 11, color: '#78dba6', background: 'rgba(255,255,255,.1)', borderRadius: 12, padding: '3px 8px'}}>● Connected</span>
        <Demo /><span style={{flex: 1}} />
        <Segmented options={['Today', '24h', '7d']} value={range} onPick={setRange} />
      </div>
      <div style={{display: 'grid', gridTemplateColumns: '3fr 5fr 5fr', gap: 6, flex: 1, minHeight: 0}}>
        <div style={{...panel, display: 'flex', flexDirection: 'column', justifyContent: 'space-between'}}>
          {[['Requests', stats[0]], ['Tokens in / out', `${stats[1]} / ${stats[2]}`], ['Est. cost', stats[3]]].map(([name, value], i) => (
            <div key={name} style={{borderBottom: i < 2 ? '1px solid rgba(255,255,255,.13)' : undefined, padding: '2px 0 6px'}}>
              <div style={{...small, fontSize: 10}}>{name}</div><b className="tnum" style={{fontSize: 16}}>{value}</b>
              {i === 1 && <div style={{marginTop: 5}}><Bar share={0.95} color="#e6f1ff" height={4} /></div>}
            </div>
          ))}
        </div>
        <div style={{display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0}}>
          <div style={{...panel, flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0}}>
            <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 12}}><b>Activity</b><span style={dim}>Idle · 10h ago</span></div>
            <svg viewBox="0 0 300 80" preserveAspectRatio="none" role="img" aria-label="Demo token activity" style={{width: '100%', flex: 1, minHeight: 0}}>
              <path d="M0 64 L139 64 C147 64 146 8 151 8 C156 8 154 64 163 64 L300 64" fill="none" stroke="#42da99" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </svg>
            <div style={{...small, fontSize: 10, display: 'flex', justifyContent: 'space-between'}}><span>{range === '7d' ? '7d ago' : range === 'Today' ? 'Today' : '24h ago'}</span><span>{range === '7d' ? '3d ago' : '12h ago'}</span><span>Now</span></div>
          </div>
          <div style={panel}><div style={{...small, fontSize: 10}}>TOP MODEL</div><div style={{display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12}}><b className="notchfolk-ellipsis">demo-model</b><b>{stats[1]} tok</b></div></div>
        </div>
        <div style={{...panel, display: 'flex', flexDirection: 'column', overflow: 'hidden'}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12}}><b>Recent Requests</b><span style={{...small, fontSize: 10}}>{stats[0]} total</span></div>
          <div style={{...small, fontSize: 10, display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 8, borderBottom: '1px solid #ffffff25', padding: '4px 0'}}><span>MODEL</span><span>IN → OUT</span><span>AGE</span></div>
          <div aria-label="Recent Router requests" style={{overflowY: 'auto', minHeight: 0}}>{rows.map((out, i) => <div key={out} style={{display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 8, fontSize: 11, padding: '3px 0', borderBottom: '1px solid #ffffff18'}}><span className="notchfolk-ellipsis"><span style={{color: '#30d158'}}>●</span> demo-model</span><span className="tnum">62K → {out}</span><span style={dim}>{i ? '10h' : 'now'}</span></div>)}</div>
        </div>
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
  const [meals, setMeals] = useState<{id: number; name: string; calories: number; time: string}[]>([
    {id: 1, name: 'Ayam', calories: 220, time: '09:00'},
    {id: 2, name: 'Nasi goreng with eggs', calories: 640, time: '08:10'},
    {id: 3, name: 'Kopi', calories: 40, time: '07:35'},
  ]);
  const [draft, setDraft] = useState('');
  const [kcal, setKcal] = useState('');
  const [error, setError] = useState('');
  const now = useNow(60000);
  const total = meals.reduce((sum, meal) => sum + meal.calories, 0);
  const add = (name: string, calories: number) => {
    if (!name.trim() || !Number.isFinite(calories) || calories <= 0) { setError('Enter a food and calories.'); return; }
    setMeals(current => [{id: Date.now() + Math.random(), name: name.trim(), calories, time: new Date().toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'})}, ...current]);
    setDraft(''); setKcal(''); setError('');
  };
  const shortcuts: [string, number][] = [['Ayam', 220], ['Kopi', 40], ['Nasi', 200], ['Telur', 140]];
  const history = [1200, 1400, 1100, 1300, 1250, 1180, total];
  return (
    <Page style={{flexDirection: 'row', gap: 12}}>
      <div style={{width: 110, flex: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 6, borderRight: '1px solid rgba(255,255,255,.14)', paddingRight: 10}}>
        <Ring size={100} width={5} value={total / 2000} color="#ff453a" track={0.2}>
          <span style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}><Icon name="notchfolk-flame-fill" size={13} /><b className="tnum" style={{fontSize: 25, lineHeight: 1.15}}>{total.toLocaleString()}</b><span style={{fontSize: 10, ...dim}}>kcal</span></span>
        </Ring>
        <span className="tnum" style={{fontSize: 11, textAlign: 'center'}}><b>{Math.round(total / 2000 * 100)}% of 2,000 kcal</b><br /><span style={dim}>{total <= 2000 ? `${(2000 - total).toLocaleString()} kcal left` : `${(total - 2000).toLocaleString()} kcal over`}</span></span>
      </div>
      <div style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, borderRight: '1px solid rgba(255,255,255,.14)', paddingRight: 12}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 6}}><b style={{...heading, flex: 1}}>Today’s Intake</b><Demo /><span style={{...small, fontSize: 11}}>{meals.length} meal{meals.length === 1 ? '' : 's'}</span></div>
        <div aria-label="Today's meals" style={{flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4}}>
          {meals.length === 0 && <span style={small}>No meals recorded today yet</span>}
          {meals.map(meal => <div key={meal.id} style={{...card, borderRadius: 7, padding: '5px 8px', display: 'flex', gap: 6, alignItems: 'center', fontSize: 12}}><span className="notchfolk-ellipsis" style={{flex: 1}}>{meal.name} <span style={{...dim, fontSize: 10}}>{meal.time}</span></span><b style={{color: '#ff6961', whiteSpace: 'nowrap'}}>+{meal.calories} kcal</b><button type="button" aria-label={`Remove ${meal.name}`} onClick={() => setMeals(current => current.filter(item => item.id !== meal.id))} style={{padding: '1px 4px', ...dim}}>×</button></div>)}
        </div>
        {error && <span role="alert" style={{color: '#ff6961', fontSize: 11}}>{error}</span>}
        <form onSubmit={event => {event.preventDefault(); add(draft, Number(kcal));}} style={{display: 'flex', alignItems: 'center', gap: 5, borderRadius: 99, background: 'rgba(255,255,255,.09)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.16)', padding: '3px 4px 3px 10px'}}>
          <input value={draft} onChange={event => setDraft(event.target.value)} placeholder="Food item..." aria-label="Food item" style={{flex: 1, minWidth: 0, fontSize: 12}} />
          <input value={kcal} onChange={event => setKcal(event.target.value)} placeholder="kcal" inputMode="numeric" aria-label="Calories (kcal)" style={{width: 43, borderLeft: '1px solid #ffffff30', paddingLeft: 6, fontSize: 12}} />
          <button type="submit" aria-label="Add meal" style={{width: 25, height: 25, borderRadius: 20, background: '#ff453a', flex: 'none'}}>+</button>
        </form>
      </div>
      <div style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6}}>
        <b style={{...small, fontSize: 12}}>Frequent Logs</b>
        <div style={{display: 'flex', gap: 4}}>{shortcuts.map(([name, calories]) => <button key={name} type="button" onClick={() => add(name, calories)} aria-label={`Log ${name}, ${calories} kcal`} style={{flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', borderRadius: 20, background: 'rgba(255,255,255,.12)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.14)', fontSize: 10, padding: '5px 2px'}}>{name} · {calories}</button>)}</div>
        <b style={{...small, fontSize: 12, marginTop: 2}}>7-Day History</b>
        <div role="img" aria-label={`Seven day calorie history, today ${total} kcal`} style={{flex: 1, minHeight: 0, display: 'flex', alignItems: 'end', justifyContent: 'space-around', borderTop: '1px dashed rgba(255,255,255,.2)', gap: 6, padding: '6px 5px 0'}}>{history.map((value, i) => { const day = new Date(now); day.setDate(day.getDate() - 6 + i); return <div key={i} style={{height: '100%', flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'end', gap: 3}}><div style={{width: '42%', minWidth: 7, height: `${Math.min(100, value / 2000 * 100)}%`, borderRadius: 3, background: 'rgba(255,255,255,.16)', border: '1px solid rgba(255,255,255,.25)'}} /><span style={{...small, fontSize: 10}}>{day.toLocaleDateString(undefined, {weekday: 'narrow'})}</span></div>; })}</div>
      </div>
    </Page>
  );
}

/* ---------- Camera ---------- */

const CAMERA_SCENE = asset('/pictures/fuji.webp');
const CAMERA_DELAYS = [0, 3, 10];

export function CameraPage() {
  const [mode, setMode] = useState<'photo' | 'video'>('photo');
  const [grid, setGrid] = useState(true);
  const [mirror, setMirror] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [delayIndex, setDelayIndex] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [lastCapture, setLastCapture] = useState<'photo' | 'video' | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const now = useNow();
  const recording = startedAt !== null;
  const video = recording || mode === 'video';
  const delay = CAMERA_DELAYS[delayIndex];

  useEffect(() => {
    if (countdown === 0) return;
    const tick = setTimeout(() => {
      const remaining = countdown - 1;
      setCountdown(remaining);
      if (remaining === 0) setLastCapture('photo');
    }, 1000);
    return () => clearTimeout(tick);
  }, [countdown]);

  function toggleRecording() {
    setCountdown(0);
    if (recording) {
      setLastCapture('video');
      setStartedAt(null);
    } else {
      setStartedAt(Date.now());
    }
  }

  function activateShutter() {
    if (video) toggleRecording();
    else if (countdown > 0) setCountdown(0);
    else if (delay > 0) setCountdown(delay);
    else setLastCapture('photo');
  }

  const elapsed = recording ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
  const time = [Math.floor(elapsed / 60), elapsed % 60].map(part => String(part).padStart(2, '0')).join(':');
  const shutterLabel = recording ? 'Stop recording' : video ? 'Start recording'
    : countdown ? 'Cancel photo timer' : 'Take a photo';

  if (reviewing) {
    return (
      <div className="notchfolk-demo-camera notchfolk-demo-camera-review" onClick={event => event.stopPropagation()}>
        <img src={CAMERA_SCENE} alt="Mount Fuji at dusk" draggable={false} />
        <div className="notchfolk-demo-camera-header">
          <span className="notchfolk-demo-camera-pill">{lastCapture === 'video' ? 'Demo video still' : 'Demo photo'}</span>
          <button type="button" className="notchfolk-demo-camera-pill" onClick={() => setReviewing(false)}>Back to camera</button>
        </div>
      </div>
    );
  }

  return (
    <div className="notchfolk-demo-camera" onClick={event => event.stopPropagation()}>
      <img className="notchfolk-demo-camera-scene" src={CAMERA_SCENE} alt=""
        style={{transform: `scale(${mirror ? -zoom : zoom}, ${zoom})`}} draggable={false} />
      {grid && <div className="notchfolk-demo-camera-grid" aria-hidden="true" />}
      <div className="notchfolk-demo-camera-header">
        <span className="notchfolk-demo-camera-pill">Demo preview</span>
        {recording && <span className="notchfolk-demo-camera-pill notchfolk-demo-camera-time"
          aria-label={`Recording, ${time} elapsed`}><span aria-hidden="true" />{time}</span>}
        <button type="button" className="notchfolk-demo-camera-pill notchfolk-demo-camera-round"
          title="Composition grid" aria-label="Composition grid" aria-pressed={grid} onClick={() => setGrid(!grid)}>
          <span className="notchfolk-demo-camera-grid-icon" aria-hidden="true" />
        </button>
      </div>
      {countdown > 0 && <span role="status" className="notchfolk-demo-camera-pill notchfolk-demo-camera-countdown"
        aria-label={`Photo in ${countdown} seconds`}>{countdown}</span>}
      <div className="notchfolk-demo-camera-controls">
        <div className="notchfolk-demo-camera-pill notchfolk-demo-camera-zoom" role="group" aria-label="Preview zoom">
          <span>Preview zoom</span>
          {[1, 1.5, 2].map(value => (
            <button type="button" key={value} aria-pressed={zoom === value}
              onClick={() => setZoom(value)}>{value}×</button>
          ))}
        </div>
        <div className="notchfolk-demo-camera-deck">
          <div className="notchfolk-demo-camera-modes" role="group" aria-label="Capture mode">
            {(['video', 'photo'] as const).map(value => (
              <button type="button" key={value} disabled={recording} aria-pressed={value === (video ? 'video' : 'photo')}
                onClick={() => {setMode(value); setCountdown(0);}}>{value === 'video' ? 'Video' : 'Photo'}</button>
            ))}
          </div>
          <div className="notchfolk-demo-camera-row">
            <button type="button" className="notchfolk-demo-camera-thumb"
              title="Open the last capture" aria-label="Open the last capture"
              disabled={!lastCapture || recording} onClick={() => setReviewing(true)}>
              {lastCapture ? <img src={CAMERA_SCENE} alt="" draggable={false} /> : <Icon name="notchfolk-image" size={19} />}
            </button>
            <div className="notchfolk-demo-camera-actions">
              <button type="button" className="notchfolk-demo-camera-pill notchfolk-demo-camera-round"
                title="Mirror preview" aria-label="Mirror preview" aria-pressed={mirror} onClick={() => setMirror(!mirror)}>
                <span className="notchfolk-demo-camera-mirror-icon" aria-hidden="true" />
              </button>
              <button type="button" className={`notchfolk-demo-camera-shutter${recording ? ' recording' : video ? ' video' : countdown ? ' counting' : ''}`}
                title={shutterLabel} aria-label={shutterLabel} onClick={activateShutter}><span /></button>
              <button type="button" className="notchfolk-demo-camera-pill notchfolk-demo-camera-round notchfolk-demo-camera-record"
                title="Record a video" aria-label="Record a video" style={{visibility: video ? 'hidden' : 'visible'}}
                onClick={toggleRecording}><span /></button>
            </div>
            <button type="button" className="notchfolk-demo-camera-pill notchfolk-demo-camera-delay"
              aria-label={`Photo timer, ${delay ? `${delay} seconds` : 'off'}`} disabled={video || countdown > 0}
              onClick={() => setDelayIndex((delayIndex + 1) % CAMERA_DELAYS.length)}>
              <Icon name="notchfolk-timer-symbolic" size={14} /><span>{delay ? `${delay} s` : 'Off'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Apps (apps.png / glass.png) ---------- */

export function AppsPage() {
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const [range, setRange] = useState<'Today' | '7 days' | '30 days'>('7 days');
  const rows: [string, string, string, number][] = [
    ['Mock Browser', 'notchfolk-globe', '25h 7m', 1],
    ['Mock Terminal', 'notchfolk-terminal-fill', '6h 31m', 0.26],
    ['Mock Assistant', 'notchfolk-sparkle-symbolic', '2h 53m', 0.12],
    ['Mock Extensions', 'notchfolk-settings', '2h 22m', 0.1],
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
