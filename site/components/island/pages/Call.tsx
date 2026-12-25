'use client';

// Call (pages/call.js): the call live beside its length, mute and a way back.

import {useNotchfolk, useNotchfolkApi} from '../store';
import {Icon, fmt, useNow} from '../widgets';

export function CallPage() {
  const api = useNotchfolkApi();
  const call = useNotchfolk(s => s.call);
  const now = useNow(1000);
  if (!call)
    return null;
  return (
    <div style={{display: 'flex', gap: 22, alignItems: 'center', height: 140}}>
      <div className="notchfolk-call-preview group">
        <div style={{position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, padding: 4}}>
          <div className="notchfolk-call-tile" style={{background: 'linear-gradient(160deg,#3b3f6b,#1b1d33)'}}><Avatar letter="A" hue="#ff9f0a" /></div>
          <div className="notchfolk-call-tile" style={{background: 'linear-gradient(160deg,#21493f,#10221d)'}}><Avatar letter="Y" hue="#30d158" /></div>
        </div>
        <span className="notchfolk-call-chip opacity-0 group-hover:opacity-100"><Icon name="notchfolk-open-symbolic" size={16} /></span>
      </div>
      <div style={{display: 'flex', flexDirection: 'column', gap: 2}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
          <MeetIcon />
          <span style={{fontSize: 17, fontWeight: 600, letterSpacing: -0.2}}>{call.app}</span>
        </div>
        <div style={{display: 'flex', gap: 5, fontSize: 13}}>
          <span style={{color: 'rgba(255,255,255,.55)'}}>Video call</span>
          <span style={{color: 'rgba(255,255,255,.55)'}}>{'·'}</span>
          <span className="tnum" style={{fontWeight: 600, color: '#30d158'}}>{fmt((now - call.startedAt) / 1000)}</span>
        </div>
        <div style={{display: 'flex', gap: 18, paddingTop: 14}}>
          <CallButton icon={call.muted ? 'notchfolk-mic-off-symbolic' : 'notchfolk-mic-symbolic'} label={call.muted ? 'Muted' : 'Mute'} on={call.muted}
            onClick={() => api.getState().set({call: {...call, muted: !call.muted}})} />
          <CallButton icon="notchfolk-open-symbolic" label="Open" onClick={() => {}} />
          <CallButton icon="notchfolk-close-symbolic" label="Leave" danger onClick={() => api.getState().endCall()} />
        </div>
      </div>
    </div>
  );
}

function Avatar({letter, hue}: {letter: string; hue: string}) {
  return <span style={{width: 34, height: 34, borderRadius: 17, background: hue, display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 700, fontSize: 15, color: '#000'}}>{letter}</span>;
}

function CallButton({icon, label, on, danger, onClick}: {icon: string; label: string; on?: boolean; danger?: boolean; onClick: () => void}) {
  return (
    <button type="button" onClick={e => { e.stopPropagation(); onClick(); }} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5}}>
      <span className={`notchfolk-call-btn ${on ? 'on' : ''}`} style={danger ? {background: '#ff453a'} : undefined}><Icon name={icon} size={18} /></span>
      <span style={{fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,.6)'}}>{label}</span>
    </button>
  );
}

export function MeetIcon({size = 20}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <rect x="2" y="5" width="14" height="14" rx="3" fill="#00ac47" />
      <path d="M16 10l6-4v12l-6-4z" fill="#ffba00" />
      <rect x="2" y="5" width="7" height="7" rx="2" fill="#4285f4" />
    </svg>
  );
}
