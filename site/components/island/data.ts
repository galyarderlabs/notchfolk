// The demo's made-up content: songs, reminders, clips, events and notifications.

import {asset} from '@/lib/asset';

export type Track = {title: string; artist: string; album: string; cover: string; length: number; lyrics: [number, string][]};

const DEMO_LYRICS: [number, string][] = [[0, ''], [6, 'Demo lyrics, written for this page'], [12, 'The island sings along in time'],
  [18, 'Hover, and the words light up'], [24, ''], [30, 'Demo lyrics, written for this page'],
  [36, 'Notchfolk keeps the beat up top'], [42, '']];

// Mock songs only, with mock covers drawn for this page: no real track, artist or album art.
export const TRACKS: Track[] = [
  {
    title: 'Lagu Mock Satu', artist: 'Notchfolk Mock', album: 'Demo Fixture', cover: asset('/pictures/cover-mock-1.svg'), length: 247,
    lyrics: DEMO_LYRICS,
  },
  {
    title: 'Lagu Mock Dua', artist: 'Notchfolk Mock', album: 'Demo Fixture', cover: asset('/pictures/cover-mock-2.svg'), length: 214,
    lyrics: DEMO_LYRICS,
  },
  {
    title: 'Lagu Mock Tiga', artist: 'Notchfolk Mock', album: 'Demo Fixture', cover: asset('/pictures/cover-mock-3.svg'), length: 241,
    lyrics: DEMO_LYRICS,
  },
];

export const OUTPUTS = [
  {name: 'Speakers', detail: 'Built-in Audio', icon: 'notchfolk-speaker-2-symbolic'},
  {name: 'Earbuds', detail: 'Bluetooth', icon: 'notchfolk-headphones-symbolic'},
];

export type Reminder = {id: number; text: string; done: boolean};
export const REMINDERS: Reminder[] = [
  {id: 1, text: 'Finalize Notchfolk MCP access\nConnect Notchfolk to the native system MCP tools so its AI can safely access and operate the local system, creating a little world in the notch.', done: false},
];

/** Whose icon something carries (AppTile.tsx draws them). */
export type AppName = 'web' | 'terminal' | 'files' | 'photos' | 'mail' | 'chat' | 'calendar' | 'update' | 'notes';

type ClipBase = {id: number; app: AppName; age: string; pinned?: boolean};
export type Clip = ClipBase & (
  | {kind: 'text'; text: string; code?: boolean}
  | {kind: 'link'; host: string; url: string}
  | {kind: 'image'; src: string; size: string}
  | {kind: 'file'; name: string});

export const CLIPS: Clip[] = [
  {id: 1, kind: 'text', text: 'Meeting moved to 2 PM, see you there!', app: 'chat', age: '2m', pinned: true},
  {id: 2, kind: 'image', src: asset('/pictures/acer.webp'), size: '1920×1080', app: 'photos', age: '6m'},
  {id: 3, kind: 'link', host: 'mock.example', url: 'mock.example/notchfolk-demo', app: 'web', age: '10m'},
  {id: 4, kind: 'text', text: 'sudo apt install mock-player', app: 'terminal', age: '24m', code: true},
  {id: 5, kind: 'image', src: asset('/pictures/fuji.webp'), size: '2560×1600', app: 'web', age: '1h'},
  {id: 6, kind: 'file', name: 'notchfolk-release-notes.md', app: 'files', age: '2h'},
];

export type FileItem = {id: number; name: string; thumb?: string};
export const FILES: FileItem[] = [
  {id: 1, name: 'Fuji at dusk.png', thumb: asset('/pictures/fuji.webp')},
  {id: 2, name: 'notchfolk-release-notes.md'},
  {id: 3, name: 'Clouds.jpg', thumb: asset('/pictures/clouds.webp')},
  {id: 4, name: 'Monument Valley.jpg', thumb: asset('/pictures/valley.webp')},
];

export type CalEvent = {id: number; day: string; title: string; start?: string; end?: string; own: boolean};

export type Notification = {id: number; app: AppName; title: string; body: string; time: string; actions: string[]};
export const NOTIFICATIONS: Notification[] = [
  {id: 1, app: 'chat', title: 'Raka · Mock Chat', body: 'Invoice received, thanks!', time: 'now', actions: ['Reply', 'Mark as read']},
  {id: 2, app: 'chat', title: 'Water', body: 'Halfway to your goal: 1.0 of 2.0 L today', time: '5m', actions: ['Log 250 ml']},
  {id: 3, app: 'update', title: 'Updates ready', body: 'Restart to finish installing 3 updates', time: '1h', actions: ['Restart']},
  {id: 4, app: 'calendar', title: 'Dzuhur 11:52', body: 'Bogor · in about 2h 21m (demo)', time: '2h', actions: []},
];

export type Device = {name: string; icon: string; battery: number};
export const DEVICES: Device[] = [
  {name: 'Mock Phone · Mock Connect', icon: 'notchfolk-smartphone-symbolic', battery: 50},
  {name: 'Wireless mouse', icon: 'notchfolk-mouse-symbolic', battery: 15},
  {name: 'Earbuds', icon: 'notchfolk-headphones-symbolic', battery: 64},
];

export const USAGE = [
  {name: 'Claude', logo: 'notchfolk-claude', plan: 'Max', fill: 'rgb(217,120,87)', limits: [
    {name: '5 hours', resets: 'resets in 1h', percent: 42},
    {name: 'Week', resets: 'resets in 1d', percent: 63},
  ]},
  {name: 'ChatGPT', logo: 'notchfolk-openai', plan: 'Plus', fill: 'rgb(15,163,128)', limits: [
    {name: '5 hours', resets: 'resets in 3h', percent: 17},
    {name: 'Week', resets: 'resets in 4d', percent: 86},
  ]},
  {name: 'Grok', logo: 'notchfolk-grok', plan: 'Free', fill: 'rgb(160,160,170)', limits: [
    {name: 'Day', resets: 'resets tomorrow', percent: 31},
  ]},
  {name: 'opencode', logo: 'notchfolk-opencode', plan: 'Go', fill: 'rgb(90,200,250)', limits: [
    {name: 'Week', resets: 'resets in 2d', percent: 54},
  ]},
];

export const pad2 = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** Today's always sit around the time it is now, so there is a next one to count down to. */
export function initialEvents(): CalEvent[] {
  const now = new Date();
  const day = (by: number) => isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + by));
  const quarter = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15;
  const at = (minutes: number) => {
    const m = Math.min(23 * 60 + 45, Math.max(0, quarter + minutes));
    return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
  };
  return [
    {id: 1, day: day(0), title: 'Weekly sync', start: at(-90), end: at(-60), own: false},
    {id: 2, day: day(0), title: 'Design review', start: at(30), end: at(60), own: false},
    {id: 3, day: day(0), title: 'Makan malam di rumah', start: at(150), own: true},
    {id: 4, day: day(1), title: 'Dentist', start: '11:00', end: '11:30', own: true},
    {id: 5, day: day(3), title: 'Notchfolk release day', own: false},
    {id: 6, day: day(-2), title: 'Latihan di rumah', start: '18:30', end: '19:30', own: true},
  ];
}
