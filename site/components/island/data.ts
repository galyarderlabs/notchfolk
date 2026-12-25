// The demo's made-up content: songs, reminders, clips, events and notifications.

import {asset} from '@/lib/asset';

export type Track = {title: string; artist: string; album: string; cover: string; length: number; lyrics: [number, string][]};

export const TRACKS: Track[] = [
  {
    title: 'Northern Lights', artist: 'Ambient Sessions', album: 'Midnight Sky', cover: asset('/pictures/aurora.webp'), length: 354,
    lyrics: [
      [0, ''], [6, 'Snow along the northern road'], [10.5, 'Engines cold and voices low'],
      [15, 'Someone turned the darkness green'], [19.5, 'Slower than I’d ever seen'], [24, ''],
      [28, 'Every colour of the sky in your eyes'], [33, 'Hold on to the night before it is gone'],
      [38, 'And the morning comes to take it away'], [43, ''], [47, 'Pine trees counting every star'],
      [51.5, 'Wondering how close we are'], [56, 'Every colour of the sky in your eyes'],
      [61, 'Hold on to the night before it is gone'], [66, 'And the morning comes to take it away'], [71, ''],
    ],
  },
  {
    title: 'Monument Valley', artist: 'Lumen Coast', album: 'Desert Light', cover: asset('/pictures/valley.webp'), length: 214,
    lyrics: [
      [0, ''], [6.5, 'Headlights on the canyon wall'], [10.5, 'Radio low, the engine hums'],
      [14.5, 'Every road was ours tonight'], [18.5, 'Dust and gold behind us'], [22.5, 'Singing all the way home'],
      [26.5, 'Monument valley calling'], [30.5, ''], [35, 'Hold the wheel and hold the sky'],
      [39, 'Stars come down to meet the line'], [43, 'We were never lost at all'], [47, 'Only further from the start'],
      [51, 'Every road was ours tonight'], [55, 'Dust and gold behind us'], [59, 'Singing all the way home'],
      [63, 'Monument valley calling'], [67, ''],
    ],
  },
  {
    title: 'Low Tide', artist: 'Sea Glass', album: 'Shorelines', cover: asset('/pictures/clouds.webp'), length: 241,
    lyrics: [
      [0, ''], [7, 'Salt along the window'], [11, 'Slow waves fold the sand'], [15, 'Everything that leaves comes back'],
      [19, 'Low tide in my hands'], [23, ''],
    ],
  },
];

export const OUTPUTS = [
  {name: 'Speakers', detail: 'Built-in Audio', icon: 'notchfolk-speaker-2-symbolic'},
  {name: 'Earbuds', detail: 'Bluetooth', icon: 'notchfolk-headphones-symbolic'},
];

export type Reminder = {id: number; text: string; done: boolean};
export const REMINDERS: Reminder[] = [
  {id: 1, text: 'Send the launch notes to Ana', done: false},
  {id: 2, text: 'Book the dentist', done: false},
  {id: 3, text: 'Pick up the printed deck for Thursday’s review before the office closes', done: false},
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
  {id: 3, kind: 'link', host: 'github.com', url: 'github.com/galyarderlabs/notchfolk', app: 'web', age: '10m'},
  {id: 4, kind: 'text', text: 'sudo apt install vlc', app: 'terminal', age: '24m', code: true},
  {id: 5, kind: 'image', src: asset('/pictures/fuji.webp'), size: '2560×1600', app: 'web', age: '1h'},
  {id: 6, kind: 'file', name: 'Launch plan.md', app: 'files', age: '2h'},
];

export type FileItem = {id: number; name: string; thumb?: string};
export const FILES: FileItem[] = [
  {id: 1, name: 'Fuji at dusk.png', thumb: asset('/pictures/fuji.webp')},
  {id: 2, name: 'Launch plan.md'},
  {id: 3, name: 'Clouds.jpg', thumb: asset('/pictures/clouds.webp')},
  {id: 4, name: 'Monument Valley.jpg', thumb: asset('/pictures/valley.webp')},
];

export type CalEvent = {id: number; day: string; title: string; start?: string; end?: string; own: boolean};

export type Notification = {id: number; app: AppName; title: string; body: string; time: string; actions: string[]};
export const NOTIFICATIONS: Notification[] = [
  {id: 1, app: 'mail', title: 'Ana', body: 'Lunch at 12? I booked the place by the park.', time: 'now', actions: ['Reply', 'Mark as read']},
  {id: 2, app: 'chat', title: 'Design team', body: 'Rafi: the new icons are in the shared folder', time: '5m', actions: ['Reply']},
  {id: 3, app: 'update', title: 'Updates ready', body: 'Restart to finish installing 3 updates', time: '1h', actions: ['Restart']},
  {id: 4, app: 'calendar', title: 'Design review', body: 'Tomorrow at 14:00 · Room 3', time: '2h', actions: []},
];

export type Device = {name: string; icon: string; battery: number};
export const DEVICES: Device[] = [
  {name: 'Studio headphones', icon: 'notchfolk-headphones-symbolic', battery: 80},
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
    {id: 3, day: day(0), title: 'Dinner with Ana', start: at(150), own: true},
    {id: 4, day: day(1), title: 'Dentist', start: '11:00', end: '11:30', own: true},
    {id: 5, day: day(3), title: 'Launch day', own: false},
    {id: 6, day: day(-2), title: 'Gym with Dimas', start: '18:30', end: '19:30', own: true},
  ];
}
