'use client';

import {useId, useState} from 'react';
import {DEVICES} from '../data';
import {Scroller} from '../Scroller';
import {Icon} from '../widgets';

const LOW = 20;

/** A battery on its side, the level filling it from the left; the number is dark over the fill and white past it. */
function Battery({percent}: {percent: number}) {
  const id = useId().replace(/:/g, '');
  const width = 30, height = 14, line = 1.5;
  const fill = ((width - 2 * line) * percent) / 100;
  const number = (color: string, part: string) => (
    <text x={width / 2} y={height / 2 + 3.1} textAnchor="middle" fontSize="8.7" fontWeight="700" style={{fill: color, fontFeatureSettings: '"tnum"'}} clipPath={`url(#${id}${part})`}>{percent}</text>
  );
  return (
    <svg role="img" aria-label={`Battery ${percent}%`} width={width + 3} height={height} viewBox={`0 0 ${width + 3} ${height}`} style={{flex: 'none'}}>
      <clipPath id={`${id}in`}><rect x={line} y={line} width={width - 2 * line} height={height - 2 * line} rx="2.7" /></clipPath>
      <clipPath id={`${id}full`}><rect width={line + fill} height={height} /></clipPath>
      <clipPath id={`${id}rest`}><rect x={line + fill} width={width} height={height} /></clipPath>
      <rect x={line / 2} y={line / 2} width={width - line} height={height - line} rx="3.45" fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth={line} />
      <rect x={line} y={line} width={fill} height={height - 2 * line} fill={percent <= LOW ? '#ff453a' : 'rgba(255,255,255,.92)'} clipPath={`url(#${id}in)`} />
      <path d={`M${width + 1} 4.35a1.4 2.65 0 0 1 0 5.3z`} fill="#fff" fillOpacity="0.4" />
      {number('var(--badge-line)', 'full')}
      {number('#fff', 'rest')}
    </svg>
  );
}

export function DevicesPage() {
  const [on, setOn] = useState(true);
  return (
    <div style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 7}} onClick={e => e.stopPropagation()}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 25, flex: 'none'}}>
        <span className="notchfolk-heading">Devices</span>
        <button type="button" aria-label="Bluetooth" title="Bluetooth" aria-pressed={on} className={`notchfolk-btn notchfolk-btn-round notchfolk-btn-small notchfolk-under-gear notchfolk-bluetooth ${on ? '' : 'off'}`} onClick={() => setOn(!on)}>
          <Icon name={on ? 'notchfolk-bluetooth-symbolic' : 'notchfolk-bluetooth-off-symbolic'} size={13} />
        </button>
      </div>
      {on ? (
        <Scroller fade={16} label="Devices" style={{flex: 1}}>
          <ul style={{display: 'flex', flexDirection: 'column', gap: 8}}>
            {DEVICES.map(d => (
              <li key={d.name} className={`notchfolk-device ${d.battery <= LOW ? 'low' : ''}`}>
                <span className="notchfolk-device-tile"><Icon name={d.icon} size={14} /></span>
                <span style={{flex: 1, minWidth: 0}}>
                  <span className="notchfolk-ellipsis" style={{fontSize: 13, fontWeight: 600, lineHeight: '16px'}}>{d.name}</span>
                  <span className="notchfolk-device-status">{d.battery <= LOW ? 'Low battery' : 'Connected'}</span>
                </span>
                <Battery percent={d.battery} />
              </li>
            ))}
          </ul>
        </Scroller>
      ) : (
        <span className="notchfolk-empty" style={{flex: 1, justifyContent: 'center', paddingBottom: 14}}>
          <Icon name="notchfolk-bluetooth-off-symbolic" size={24} className="notchfolk-icon-empty" />
          <span className="notchfolk-empty-title">Bluetooth is off</span>
          <span className="notchfolk-empty-hint">Turn it on to see your devices</span>
        </span>
      )}
    </div>
  );
}
