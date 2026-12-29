'use client';

// Buttons that make things happen on the demo island: alerts, a call, a recording, the assistant.

import type {ReactNode} from 'react';
import {ENGINES, useNotchfolk, useNotchfolkApi, type Tab} from './island/store';
import {Icon} from './island/widgets';

function Chip({icon, children, onClick, on}: {icon?: ReactNode; children: ReactNode; onClick: () => void; on?: boolean}) {
  return (
    <button type="button" onClick={onClick}
      aria-pressed={on} className={`btn !gap-2 !px-3 !py-2 !text-[13px] ${on ? 'btn-light' : 'btn-dark'}`}>
      {icon}
      {children}
    </button>
  );
}

export function Controls() {
  const api = useNotchfolkApi();
  const call = useNotchfolk(s => !!s.call);
  const recording = useNotchfolk(s => !!s.recording);
  const dnd = useNotchfolk(s => s.dnd);
  const timer = useNotchfolk(s => s.timer.running);
  const engine = useNotchfolk(s => s.engine);
  const tab = useNotchfolk(s => s.tab);
  const expanded = useNotchfolk(s => s.presentation === 'expanded');
  const s = () => api.getState();
  const alert = (kind: Parameters<ReturnType<typeof s>['showAlert']>[0], data?: Record<string, unknown>) => () => s().showAlert(kind, data);
  // Every page is a text button down here, so on a phone nothing is reachable only from
  // inside the notch, whose header keeps just the essential icons.
  const page = (label: string, icon: string, to: Tab) => (
    <Chip key={label} on={expanded && tab === to} icon={<Icon name={icon} size={14} />}
      onClick={() => { s().closeVoice(); s().open(to); }}>{label}</Chip>
  );

  return (
    <div className="flex flex-col gap-4">
      <Group label="Work">
        {page('Home', 'notchfolk-home', 'home')}
        {page('Music', 'notchfolk-music', 'music')}
        {page('Notifications', 'notchfolk-bell', 'notifications')}
        {page('Timer', 'notchfolk-timer', 'focus')}
        {page('Reminders', 'notchfolk-tasks', 'reminders')}
        {page('Shelf', 'notchfolk-shelf', 'shelf')}
        {page('Calendar', 'notchfolk-calendar', 'calendar')}
        {page('Terminal', 'notchfolk-terminal', 'terminal')}
      </Group>
      <Group label="Body & day">
        {page('Bogor weather', 'notchfolk-sun-symbolic', 'weather')}
        {page('Next prayer', 'notchfolk-moon', 'prayer')}
        {page('Log 250 ml', 'notchfolk-water-tab', 'water')}
        {page("Today's calories", 'notchfolk-flame', 'calories')}
        {page('Calories', 'notchfolk-flame', 'calories')}
        {page('Water', 'notchfolk-water-tab', 'water')}
        {page('Prayer', 'notchfolk-prayer', 'prayer')}
        {page('Weather', 'notchfolk-weather', 'weather')}
        {page('Phone', 'notchfolk-smartphone-symbolic', 'phone')}
      </Group>
      <Group label="Machine">
        {page('Router cost & MCP', 'notchfolk-globe', 'router')}
        {page('Apps', 'notchfolk-apps', 'apps')}
        {page('Usage', 'notchfolk-gauge', 'usage')}
        {page('Devices', 'notchfolk-devices', 'devices')}
        {page('Vitals', 'notchfolk-heartbeat', 'vitals')}
        {page('Camera', 'notchfolk-camera', 'camera')}
      </Group>
      <Group label="Alerts">
        <Chip icon={<Icon name="notchfolk-speaker-2-symbolic" size={14} />} onClick={() => s().setVolume(Math.round((0.2 + Math.random() * 0.75) * 100) / 100, true)}>Volume</Chip>
        <Chip icon={<Icon name="notchfolk-sun-symbolic" size={14} />} onClick={alert('brightness', {level: 0.7})}>Brightness</Chip>
        <Chip icon={<Icon name="notchfolk-capslock-symbolic" size={14} />} onClick={alert('caps')}>Caps Lock</Chip>
        <Chip icon={<Icon name="notchfolk-bolt" size={14} />} onClick={alert('charging')}>Charging</Chip>
        <Chip icon={<Icon name="notchfolk-headphones-symbolic" size={14} />} onClick={alert('bluetooth')}>Earbuds</Chip>
        <Chip icon={<Icon name="notchfolk-battery-low-symbolic" size={14} />} onClick={alert('battery-low')}>Low battery</Chip>
        <Chip icon={<Icon name="notchfolk-wifi-off-symbolic" size={14} />} onClick={alert('offline')}>Offline</Chip>
      </Group>
      <Group label="Interruptions">
        <Chip icon={<Icon name="notchfolk-video-symbolic" size={14} />} onClick={alert('meeting')}>Meeting in 5 min</Chip>
        <Chip icon={<Icon name="notchfolk-bell" size={14} />} onClick={alert('notification', {title: 'Ana', body: 'Lunch at 12? I booked the place by the park.', action: 'Reply', badge: 'mail'})}>Message</Chip>
        <Chip icon={<Icon name="notchfolk-tasks" size={14} />} onClick={alert('reminder', {text: 'Send the launch notes to Ana'})}>Reminder</Chip>
        <Chip icon={<Icon name="notchfolk-gauge" size={14} />} onClick={alert('usage')}>Plan limit</Chip>
      </Group>
      <Group label="Live now">
        <Chip on={call} icon={<Icon name="notchfolk-phone-symbolic" size={14} />} onClick={() => (call ? s().endCall() : s().startCall())}>{call ? 'End call' : 'Start a call'}</Chip>
        <Chip on={recording} icon={<Icon name="notchfolk-record-symbolic" size={14} />} onClick={() => s().toggleRecording()}>{recording ? 'Stop recording' : 'Record screen'}</Chip>
        <Chip on={timer} icon={<Icon name="notchfolk-timer-symbolic" size={14} />} onClick={() => s().startTimer()}>{timer ? 'Pause timer' : 'Start timer'}</Chip>
        <Chip on={dnd} icon={<Icon name="notchfolk-moon" size={14} />} onClick={() => s().set({dnd: !dnd})}>Do Not Disturb</Chip>
      </Group>
      <Group label="Agents">
        <Chip icon={<Icon name="notchfolk-sparkle-symbolic" size={14} />} onClick={() => s().openVoice()}>Speak to it</Chip>
        <span className="picks max-w-full flex-wrap" role="radiogroup" aria-label="The AI the assistant works with">
          {ENGINES.map(e => (
            <button key={e} type="button" role="radio" aria-checked={engine === e} onClick={() => s().set({engine: e})}
              className="pick !px-2.5 !py-1">{e}</button>
          ))}
        </span>
        <Chip icon={<Icon name="notchfolk-claude" size={14} />} onClick={alert('approval', {project: 'shop', agent: 'Claude Code', command: 'git push origin main'})}>Claude Code asks</Chip>
        <Chip icon={<Icon name="notchfolk-openai" size={14} />} onClick={alert('approval', {project: 'api', agent: 'Codex', command: 'npm run build'})}>Codex asks</Chip>
      </Group>
    </div>
  );
}

function Group({label, children}: {label: string; children: ReactNode}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
      <span className="w-24 shrink-0 font-mono text-[13px] font-medium text-faint">{label}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
