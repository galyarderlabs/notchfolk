'use client';

// Call (pages/call.js): the call live beside its length, mute and a way back.

import {useNotchfolk, useNotchfolkApi} from '../store';
import {Icon, fmt, useNow} from '../widgets';

export function CallPage() {
  const api = useNotchfolkApi();
  const call = useNotchfolk(s => s.call);
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const now = useNow(1000);
  if (!call)
    return null;
  return (
    <div style={{display: 'flex', flexDirection: narrow ? 'column' : 'row', gap: narrow ? 14 : 22, alignItems: narrow ? 'stretch' : 'center', height: '100%', paddingTop: narrow ? 6 : 0}}>
      <div className="notchfolk-call-preview group" style={{width: narrow ? '100%' : 178, height: narrow ? 150 : '100%', maxHeight: narrow ? undefined : 168, alignSelf: narrow ? undefined : 'center', background: 'rgba(10,12,16,.55)'}}>
        <span style={{position: 'absolute', top: 8, left: 12, letterSpacing: 3, color: 'rgba(255,255,255,.6)', fontSize: 11}}>•••</span>
        <span style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <Icon name="notchfolk-phone-symbolic" size={26} />
        </span>
      </div>
      <div style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2}}>
        <span style={{display: 'flex', alignItems: 'baseline', gap: 10}}>
          <span style={{fontSize: 17, fontWeight: 700, letterSpacing: -0.2, flex: 1}}>{call.app}</span>
          <span className="tnum" style={{fontWeight: 700, color: '#30d158'}}>{fmt((now - call.startedAt) / 1000)}</span>
        </span>
        <span style={{fontSize: 12.5, color: 'rgba(255,255,255,.68)'}}>Voice call</span>
        <span style={{display: 'flex', alignItems: 'center', gap: 10, paddingTop: 16, flexWrap: 'wrap'}}>
          <button type="button" aria-pressed={call.muted}
            onClick={e => { e.stopPropagation(); api.getState().set({call: {...call, muted: !call.muted}}); }}
            style={{display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 600,
              background: call.muted ? '#fff' : 'rgba(255,255,255,.16)', color: call.muted ? '#000' : '#fff',
              borderRadius: 999, padding: '6px 14px'}}>
            <Icon name={call.muted ? 'notchfolk-mic-off-symbolic' : 'notchfolk-mic-symbolic'} size={13} />
            {call.muted ? 'Muted' : 'Mute'}
          </button>
          <span style={{flex: 1}} />
          <button type="button" onClick={e => { e.stopPropagation(); api.getState().endCall(); }}
            style={{display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600,
              color: 'rgba(255,255,255,.75)', background: 'rgba(255,255,255,.1)', borderRadius: 999, padding: '6px 14px'}}>
            <Icon name="notchfolk-open-symbolic" size={12} />Open call
          </button>
        </span>
      </div>
    </div>
  );
}

