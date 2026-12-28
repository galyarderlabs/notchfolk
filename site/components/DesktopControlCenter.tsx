'use client';

import {useState} from 'react';
import {TRACKS} from './island/data';
import {useNotchfolk, useNotchfolkApi, type Tab} from './island/store';
import {Icon} from './island/widgets';

const EXTRAS = [
  {label: 'Dark Style', icon: 'moon'},
  {label: 'Caffeine', icon: 'coffee-symbolic'},
  {label: 'GSConnect', icon: 'devices'},
  {label: 'Night Light', icon: 'sunset-symbolic'},
  {label: 'Airplane Mode', icon: 'airplane-symbolic'},
  {label: 'Do Not Disturb', icon: 'bell-off'},
];

type Props = {
  wifi: boolean;
  bluetooth: boolean;
  brightness: number;
  onWifi: () => void;
  onBluetooth: () => void;
  onBrightness: (value: number) => void;
  open: (page: Tab) => void;
};

export function DesktopControlCenter({wifi, bluetooth, brightness, onWifi, onBluetooth, onBrightness, open}: Props) {
  const api = useNotchfolkApi();
  const track = useNotchfolk(s => TRACKS[s.track]);
  const playing = useNotchfolk(s => s.playing);
  const recording = useNotchfolk(s => Boolean(s.recording));
  const volume = useNotchfolk(s => s.muted ? 0 : s.volume);
  const [enabled, setEnabled] = useState<string[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);

  const icon = (name: string, size = 17) => <Icon name={`notchfolk-${name}`} size={size} />;
  const toggle = (label: string) => setEnabled(items => items.includes(label) ? items.filter(item => item !== label) : [...items, label]);

  return <>
    {/* Like ControlCenterPanel._buildToggleGrid: connectivity next to media, followed by the smaller modules. */}
    <div className="desktop-cc-grid">
      <button type="button" className="desktop-cc-pill desktop-cc-wifi" aria-pressed={wifi} onClick={onWifi}>
        <i>{icon(wifi ? 'wifi-symbolic' : 'wifi-off-symbolic')}</i>
        <span>Wi-Fi<small>{wifi ? 'Demo network' : 'Off'}</small></span>
      </button>
      <button type="button" className="desktop-cc-pill desktop-cc-bluetooth" aria-pressed={bluetooth} onClick={onBluetooth}>
        <i>{icon(bluetooth ? 'bluetooth-symbolic' : 'bluetooth-off-symbolic')}</i>
        <span>Bluetooth<small>{bluetooth ? 'On' : 'Off'}</small></span>
      </button>
      <div className="desktop-cc-media" aria-label="Now Playing">
        <button type="button" className="desktop-cc-track" onClick={() => open('music')}>
          <img src={track.cover} width={34} height={34} alt="" />
          <span>{track.title}</span>
        </button>
        <div className="desktop-cc-transport">
          <button type="button" aria-label="Previous track" onClick={() => api.getState().skip(-1)}>{icon('backward-symbolic')}</button>
          <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={() => api.getState().togglePlay()}>
            {icon(playing ? 'pause-symbolic' : 'play-symbolic')}
          </button>
          <button type="button" aria-label="Next track" onClick={() => api.getState().skip(1)}>{icon('forward-symbolic')}</button>
        </div>
      </div>
      <button type="button" className="desktop-cc-pill" onClick={() => open('devices')}>
        <i>{icon('output')}</i><span>AirDrop<small>Send and receive</small></span>
      </button>
      <button type="button" className="desktop-cc-round" aria-label="Screenshot" title="Screenshot" onClick={() => open('camera')}>{icon('capture')}</button>
      <button type="button" className="desktop-cc-round" aria-label="Screen Mirroring" title="Screen Mirroring" onClick={() => open('devices')}>{icon('display-symbolic')}</button>
      <button type="button" className="desktop-cc-round" aria-label="Dark Mode" title="Dark Mode"
        aria-pressed={brightness < 60} onClick={() => onBrightness(brightness < 60 ? 85 : 52)}>{icon('moon')}</button>
      <button type="button" className="desktop-cc-round" aria-label="Screen Recording" title="Screen Recording"
        aria-pressed={recording} onClick={() => api.getState().toggleRecording()}>{icon('record-symbolic')}</button>
      <button type="button" className="desktop-cc-pill" onClick={() => open('focus')}>
        <i>{icon('moon')}</i><span>Focus</span>
      </button>
      <button type="button" className="desktop-cc-round" aria-label="Timer" title="Timer" onClick={() => open('focus')}>{icon('timer')}</button>
      <button type="button" className="desktop-cc-round" aria-label="Calculator" title="Calculator" onClick={() => open('terminal')}>{icon('apps')}</button>
      <button type="button" className="desktop-cc-round" aria-label="Night Light" title="Night Light"
        aria-pressed={enabled.includes('Night Light')} onClick={() => toggle('Night Light')}>{icon('sunset-symbolic')}</button>
      <button type="button" className="desktop-cc-round" aria-label="Airplane Mode" title="Airplane Mode"
        aria-pressed={enabled.includes('Airplane Mode')} onClick={() => toggle('Airplane Mode')}>{icon('airplane-symbolic')}</button>
    </div>
    <label className="desktop-cc-slider">
      <span>Display</span>
      <span>{icon('sun-min-symbolic', 13)}<input type="range" aria-label="Display brightness" min="40" max="100" value={brightness}
        onChange={event => onBrightness(Number(event.target.value))} />{icon('sun-symbolic', 16)}</span>
    </label>
    <label className="desktop-cc-slider">
      <span>Sound</span>
      <span>{icon('speaker-0-symbolic', 13)}<input type="range" aria-label="Sound volume" min="0" max="100" value={Math.round(volume * 100)}
        onChange={event => api.getState().setVolume(Number(event.target.value) / 100)} />{icon('speaker-3-symbolic', 16)}</span>
    </label>
    <button type="button" className="desktop-cc-edit" aria-pressed={editing} onClick={() => setEditing(!editing)}>
      {editing ? 'Done' : 'Edit Controls'}
    </button>
  </>;
}
