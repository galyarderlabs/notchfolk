'use client';

// One island's state: what it shows, what is going on, and what the visitor has done with it.
// Each <Island> makes its own store, so several can live on one page.

import {createContext, useContext} from 'react';
import {create, createStore, useStore, type StoreApi} from 'zustand';
import {CLIPS, FILES, NOTIFICATIONS, REMINDERS, TRACKS, type CalEvent, type Clip, type FileItem,
  type Notification, type Reminder} from './data';
import type {ColorName, ShapeName} from '@/lib/bot';
import {islandSound} from './sounds';

export type Presentation = 'hello' | 'compact' | 'peek' | 'expanded' | 'voice';
export type Tab = 'call' | 'home' | 'music' | 'notifications' | 'focus' | 'reminders' | 'shelf' | 'terminal' | 'calendar' | 'calories' | 'water' | 'prayer' | 'weather' | 'usage' | 'router' | 'apps' | 'phone' | 'devices' | 'vitals' | 'camera';
export const TAB_ORDER: Tab[] = ['call', 'home', 'music', 'notifications', 'focus', 'reminders', 'shelf', 'terminal', 'calendar', 'calories', 'water', 'prayer', 'weather', 'usage', 'router', 'apps', 'phone', 'devices', 'vitals', 'camera'];

export type AlertKind = 'volume' | 'brightness' | 'caps' | 'charging' | 'unplugged' | 'battery-low' | 'full' | 'bluetooth' |
  'offline' | 'reminder' | 'meeting' | 'notification' | 'approval' | 'agent-done' | 'pomodoro' | 'usage' | 'recording' |
  'voice-done';

export type Alert = {id: number; kind: AlertKind; data: Record<string, unknown>; duration: number; answered?: 'allow' | 'always' | 'deny'};

export type CardState = 'wait' | 'running' | 'done' | 'denied';
export type VoiceCard = {title: string; subtitle: string; command: string; risk: string; output: string[]; reply: string};
export type ChatItem = {who: 'user' | 'bot'; text: string; command?: string};
export type Voice = {
  phase: 'listening' | 'thinking' | 'reply' | 'card';
  heard: string;
  text: string;
  steps: string[];
  card: VoiceCard | null;
  cardState: CardState;
  cardShown: number;
  startedAt: number;
  typing: boolean;
  chat: ChatItem[];
  showChat: boolean;
  first: boolean;
};

/** `round`: the work session it is in, from 1, of `rounds` before a long break. */
export type Timer = {phase: 'focus' | 'break'; running: boolean; started: boolean; left: number; work: number; brk: number;
  long: number; round: number; rounds: number; autoBreaks: boolean; autoFocus: boolean};

/** How long the timer's phase is, in seconds; the break after the last round is the long one. */
const phaseLength = (t: Timer) => 60 * (t.phase === 'focus' ? t.work : t.round >= t.rounds ? t.long : t.brk);

/** What is left of the timer's phase, for its rings: nothing is drawn before it starts. */
export const timerShare = (t: Timer) => (t.started ? t.left / phaseLength(t) : 0);

export type NotchfolkState = {
  presentation: Presentation;
  tab: Tab;
  tabDir: number;
  musicMode: 'player' | 'lyrics' | 'audio';
  /** Show the current synced line in the closed island while music is playing. */
  karaoke: boolean;
  track: number;
  playing: boolean;
  pos0: number;
  posAt: number;
  volume: number;
  muted: boolean;
  output: number;
  timer: Timer;
  call: {app: string; startedAt: number; muted: boolean} | null;
  recording: {startedAt: number} | null;
  privacy: {camera: boolean; mic: boolean; screen: boolean};
  dnd: boolean;
  unseen: boolean;
  reminders: Reminder[];
  notifications: Notification[];
  clips: Clip[];
  files: FileItem[];
  events: CalEvent[];
  usage: number;
  /** The Shelf's half that shows. */
  shelf: 'clipboard' | 'files';
  alert: Alert | null;
  voice: Voice;
  bot: {shape: ShapeName; color: ColorName};
  /** The time it shows, as the page's story tells it; null for the visitor's own. */
  clock: string | null;
  /** Nothing is going on: closed, it is only a clock. */
  quiet: boolean;
  /** On a narrow screen: the open pages are laid out narrower, so they need less shrinking. */
  narrow: boolean;
  /** The screen's design width, so a narrow island can fill the phone instead of shrinking. */
  room: number;
  /** In the framed demo on a phone: the island opens inside its landscape frame, scaled, never
   *  growing to the phone's own size; its pages lay out compact rows, not the stacked phone rows. */
  framed: boolean;
  /** Held open (story demos): hovering away does not close it. */
  locked: boolean;
  /** Answers in audio as it moves, like the product. Only the main demo island does;
   *  the story islands further down the page move on their own and stay silent. */
  sounds: boolean;
  /** The pointer is on the island: an alert stays, and a story waits, until it leaves. */
  hold: boolean;
  /** The AI the assistant works with. */
  engine: Engine;
};

export type Engine = 'Claude Code' | 'Codex' | 'Grok' | 'Hermes' | 'Oh My Pi' | 'opencode' | 'Mistral Vibe' | 'Antigravity';
export const ENGINES: Engine[] = ['Claude Code', 'Codex', 'Grok', 'Hermes', 'Oh My Pi', 'opencode', 'Mistral Vibe', 'Antigravity'];

type Actions = {
  set: (partial: Partial<NotchfolkState> | ((s: NotchfolkState) => Partial<NotchfolkState>)) => void;
  open: (tab?: Tab) => void;
  close: () => void;
  setTab: (tab: Tab) => void;
  position: () => number;
  togglePlay: () => void;
  seek: (seconds: number) => void;
  skip: (by: number) => void;
  setVolume: (v: number, alert?: boolean) => void;
  tickTimer: () => void;
  startTimer: () => void;
  resetTimer: () => void;
  showAlert: (kind: AlertKind, data?: Record<string, unknown>) => void;
  dismissAlert: () => void;
  answer: (choice: 'allow' | 'always' | 'deny') => void;
  startCall: () => void;
  endCall: () => void;
  toggleRecording: () => void;
  openVoice: () => void;
  ask: (text: string) => void;
  runCard: () => void;
  denyCard: () => void;
  closeVoice: () => void;
  /** Back to closed, with whatever was going on dropped. */
  rest: () => void;
};

export type NotchfolkStore = NotchfolkState & Actions;

const DURATIONS: Partial<Record<AlertKind, number>> = {
  volume: 1500, brightness: 1500, caps: 1500, charging: 2600, unplugged: 2600, full: 2600, bluetooth: 2600,
  offline: 2600, recording: 2600, 'battery-low': 8000, reminder: 8000, meeting: 8000, notification: 5000,
  'agent-done': 8000, pomodoro: 8000, usage: 8000, 'voice-done': 8000, approval: Infinity,
};

let alertSeq = 1;

export type NotchfolkInit = Partial<NotchfolkState>;

/** Whether the closed notch shows the clock and date beside the assistant. A product setting,
 *  so it is shared by every island on the page; the demo's toggle below the island flips it. */
export const useClockDate = create<{show: boolean; toggle: () => void}>(set => ({
  show: false,
  toggle: () => set(s => ({show: !s.show})),
}));

const freshVoice = (): Voice => ({phase: 'listening', heard: '', text: '', steps: [], card: null, cardState: 'wait',
  cardShown: 0, startedAt: 0, typing: false, chat: [], showChat: false, first: true});

export function createNotchfolkStore(init: NotchfolkInit = {}) {
  let alertTimer: ReturnType<typeof setTimeout> | null = null;
  let voiceTimers: ReturnType<typeof setTimeout>[] = [];
  const later = (fn: () => void, ms: number) => voiceTimers.push(setTimeout(fn, ms));
  let voiceWatch: ReturnType<typeof setInterval> | null = null;
  const cancelVoice = () => {
    voiceTimers.forEach(clearTimeout);
    voiceTimers = [];
    if (voiceWatch)
      clearInterval(voiceWatch);
    voiceWatch = null;
  };

  return createStore<NotchfolkStore>()((set, get) => ({
    presentation: 'compact',
    tab: 'home',
    tabDir: 0,
    musicMode: 'player',
    karaoke: false,
    track: 0,
    playing: true,
    pos0: 82,
    posAt: Date.now(),
    volume: 0.64,
    muted: false,
    output: 0,
    // As on Home in the screenshots: a break with 0:47 left, Pause and Stop under the green ring.
    timer: {phase: 'break', running: true, started: true, left: 47, work: 25, brk: 5, long: 15, round: 1, rounds: 4,
      autoBreaks: true, autoFocus: false},
    call: null,
    recording: null,
    privacy: {camera: false, mic: false, screen: false},
    dnd: false,
    unseen: true,
    reminders: REMINDERS,
    notifications: NOTIFICATIONS,
    clips: CLIPS,
    files: FILES,
    events: [],
    usage: 0,
    shelf: 'clipboard',
    alert: null,
    voice: freshVoice(),
    bot: {shape: 'bunny', color: 'cloud'},
    clock: null,
    quiet: false,
    narrow: false,
    room: 1160,
    framed: false,
    locked: false,
    sounds: false,
    hold: false,
    engine: 'Claude Code',
    ...init,

    set: partial => set(partial as Partial<NotchfolkStore>),

    open: tab => {
      const s = get();
      if (s.presentation === 'voice')
        return;
      const next = tab ?? s.tab;
      // Opening answers with the open swell; a page picked while already open is a tab turn,
      // as in the product, where opening itself never ticks.
      if (s.sounds && s.presentation !== 'expanded')
        islandSound('open');
      else if (s.sounds && next !== s.tab)
        islandSound('tab');
      set({presentation: 'expanded', tab: next, tabDir: 0, unseen: next === 'notifications' ? false : s.unseen});
    },

    close: () => {
      const s = get();
      if (s.locked)
        return;
      if (s.presentation === 'expanded') {
        if (s.sounds)
          islandSound('close');
        set({presentation: s.alert ? 'peek' : 'compact', musicMode: s.musicMode === 'audio' ? 'player' : s.musicMode});
      }
    },

    setTab: tab => {
      const s = get();
      if (tab === s.tab)
        return;
      if (s.sounds)
        islandSound('tab');
      const dir = Math.sign(TAB_ORDER.indexOf(tab) - TAB_ORDER.indexOf(s.tab));
      set({tab, tabDir: dir, unseen: tab === 'notifications' ? false : s.unseen});
    },

    position: () => {
      const s = get();
      const length = TRACKS[s.track].length;
      const p = s.playing ? s.pos0 + (Date.now() - s.posAt) / 1000 : s.pos0;
      return p % length;
    },

    togglePlay: () => {
      const s = get();
      set({playing: !s.playing, pos0: get().position(), posAt: Date.now()});
    },

    seek: seconds => set({pos0: Math.max(0, seconds), posAt: Date.now()}),

    skip: by => {
      const s = get();
      if (by < 0 && get().position() > 3) {
        set({pos0: 0, posAt: Date.now()});
        return;
      }
      set({track: (s.track + by + TRACKS.length) % TRACKS.length, pos0: 0, posAt: Date.now(), playing: true});
    },

    setVolume: (v, alert = false) => {
      set({volume: Math.max(0, Math.min(1, v)), muted: false});
      if (alert)
        get().showAlert('volume');
    },

    tickTimer: () => {
      const s = get();
      const t = s.timer;
      if (!t.running)
        return;
      if (t.left > 1) {
        set({timer: {...t, left: t.left - 1}});
        return;
      }
      const next: Timer = t.phase === 'focus'
        ? {...t, phase: 'break', running: t.autoBreaks}
        : {...t, phase: 'focus', running: t.autoFocus, round: (t.round % t.rounds) + 1};
      set({timer: {...next, left: phaseLength(next)}});
      if (t.phase === 'focus')
        get().showAlert('pomodoro');
    },

    startTimer: () => {
      const t = get().timer;
      set({timer: {...t, running: !t.running, started: true}, dnd: !t.running ? true : get().dnd});
    },

    resetTimer: () => {
      const t = get().timer;
      set({timer: {...t, running: false, started: false, phase: 'focus', round: 1, left: t.work * 60}, dnd: false});
    },

    showAlert: (kind, data = {}) => {
      if (alertTimer)
        clearTimeout(alertTimer);
      const s = get();
      if (kind === 'notification' && s.dnd)
        return;
      const alert: Alert = {id: alertSeq++, kind, data, duration: DURATIONS[kind] ?? 2600};
      const presentation = s.presentation === 'voice' ? 'voice' : s.presentation === 'expanded' && !s.locked ? 'expanded' : 'peek';
      if (presentation === 'expanded' || presentation === 'voice') {
        // Open already: the alert waits until the island closes, as on the desktop it shows there anyway.
        set({alert, presentation: 'peek'});
      } else {
        set({alert, presentation});
      }
      if (Number.isFinite(alert.duration))
        alertTimer = setTimeout(() => {
          if (get().alert?.id === alert.id && !get().hold)
            get().dismissAlert();
        }, alert.duration);
    },

    dismissAlert: () => {
      if (alertTimer)
        clearTimeout(alertTimer);
      const s = get();
      set({alert: null, presentation: s.presentation === 'peek' ? 'compact' : s.presentation});
    },

    answer: choice => {
      const s = get();
      if (!s.alert || s.alert.answered)
        return;
      const id = s.alert.id;
      set({alert: {...s.alert, answered: choice}});
      setTimeout(() => {
        if (get().alert?.id !== id)
          return;
        get().dismissAlert();
        if (choice !== 'deny')
          setTimeout(() => get().showAlert('agent-done', {}), 1400);
      }, 850);
    },

    startCall: () => {
      set({call: {app: 'Mock Meet', startedAt: Date.now(), muted: false}, privacy: {...get().privacy, camera: true, mic: true}});
    },

    endCall: () => {
      const s = get();
      set({call: null, privacy: {...s.privacy, camera: false, mic: false}, tab: s.tab === 'call' ? 'home' : s.tab});
    },

    toggleRecording: () => {
      const s = get();
      if (s.recording) {
        set({recording: null, privacy: {...s.privacy, screen: false}});
      } else {
        set({recording: {startedAt: Date.now()}, privacy: {...s.privacy, screen: true}});
        get().showAlert('recording');
      }
    },

    openVoice: () => {
      cancelVoice();
      const s = get();
      set({presentation: 'voice', alert: null, voice: {...freshVoice(), chat: s.voice.chat, first: s.voice.chat.length === 0}});
    },

    ask: text => {
      cancelVoice();
      const script = scriptFor(text, get().engine);
      const v = get().voice;
      const start = Date.now();
      set({voice: {...v, phase: 'thinking', heard: text, text: script.steps[0] ?? 'Thinking…', steps: [], card: null,
        cardState: 'wait', startedAt: start, typing: false, showChat: false, first: false,
        chat: [...v.chat, {who: 'user', text}]}});
      let at = 900;
      script.steps.forEach((step, i) => {
        later(() => {
          const cur = get().voice;
          set({voice: {...cur, text: script.steps[i + 1] ?? cur.text, steps: [...cur.steps, step].slice(-3)}});
          if (script.onStep?.[i])
            script.onStep[i](get());
        }, at);
        at += 1100;
      });
      later(() => {
        const cur = get().voice;
        if (script.card) {
          set({voice: {...cur, phase: 'card', card: script.card, cardState: 'wait', cardShown: Date.now()}});
          return;
        }
        set({voice: {...cur, phase: 'reply', text: script.reply, chat: [...cur.chat, {who: 'bot', text: script.reply}]}});
      }, at - 600);
    },

    runCard: () => {
      const v = get().voice;
      if (!v.card || v.cardState !== 'wait' || Date.now() - v.cardShown < 500)
        return;
      const card = v.card;
      set({voice: {...v, cardState: 'running', startedAt: Date.now()}});
      later(() => {
        const cur = get().voice;
        set({voice: {...cur, cardState: 'done', phase: 'reply', text: card.reply,
          chat: [...cur.chat, {who: 'bot', text: '', command: card.command}, {who: 'bot', text: card.reply}]}});
        if (get().presentation !== 'voice')
          get().showAlert('voice-done', {text: card.reply});
      }, 4200);
    },

    denyCard: () => {
      const v = get().voice;
      if (!v.card || v.cardState !== 'wait')
        return;
      const reply = 'Okay, I won’t install it.';
      set({voice: {...v, cardState: 'denied', phase: 'reply', text: reply, chat: [...v.chat, {who: 'bot', text: reply}]}});
    },

    rest: () => {
      cancelVoice();
      if (alertTimer)
        clearTimeout(alertTimer);
      const s = get();
      set({presentation: 'compact', alert: null, call: null, recording: null, locked: false, musicMode: 'player',
        tab: s.tab === 'call' ? 'home' : s.tab, privacy: {camera: false, mic: false, screen: false},
        timer: {...s.timer, running: false, started: false, left: s.timer.work * 60}, voice: freshVoice()});
    },

    closeVoice: () => {
      const s = get();
      if (s.presentation !== 'voice')
        return;
      set({presentation: 'compact'});
      // Work going on carries on in the background, and its answer comes back as an alert.
      if (s.voice.phase === 'thinking') {
        if (voiceWatch)
          clearInterval(voiceWatch);
        voiceWatch = setInterval(() => {
          const v = get().voice;
          if (get().presentation === 'voice') {
            clearInterval(voiceWatch!);
            voiceWatch = null;
            return;
          }
          if (v.phase === 'reply') {
            clearInterval(voiceWatch!);
            voiceWatch = null;
            get().showAlert('voice-done', {text: v.text});
          }
        }, 200);
      }
    },
  }));
}

type Script = {steps: string[]; reply: string; card?: VoiceCard; onStep?: Record<number, (s: NotchfolkStore) => void>};

export const IDEAS = ['Catat minum 250 ml', 'Kenapa laptopku lemot?', 'Install Mock Player', 'Putar lagu santai', 'Split Mock Browser and Mock Editor 50/50'];

function scriptFor(text: string, engine: Engine): Script {
  const t = text.toLowerCase();
  if (/install|pasang/.test(t)) {
    const app = /office/.test(t) ? 'Mock Office' : 'Mock Player';
    const pkg = app === 'Mock Player' ? 'mock-player' : 'mock-office';
    return {
      steps: ['Checking which Linux this is'],
      reply: '',
      card: {
        title: `Install ${app}`, subtitle: `From Ubuntu’s own archive · about ${app === 'Mock Player' ? '60' : '280'} MB`,
        command: `sudo apt install -y ${pkg}`, risk: 'Needs your password',
        output: [`Unpacking ${pkg} (1.0.0-demo) …`, `Setting up ${pkg}-bin (1.0.0-demo) …`,
          `Processing triggers for desktop-file-utils …`],
        reply: app === 'Mock Player' ? 'Mock Player is installed. It’s in your apps.' : 'Mock Office is installed. Writer, Sheets and Slides are in your apps.',
      },
    };
  }
  if (/slow|lambat|lemot/.test(t))
    return {
      steps: ['Looking at what’s running', 'Checking temperatures', 'Checking the power mode'],
      reply: 'Mock Browser is using 3.1 GB with 42 tabs open, and the power mode is Power Saver. Close a few tabs, or switch to Balanced?',
    };
  if (/putar|lagu|santai/.test(t))
    return {
      steps: ['Mencari Mock Music', 'Membuka Mock Music', 'Memutar musik'],
      reply: 'Memutar musik santai di Mock Music.',
      onStep: {2: s => s.set({playing: true, track: 2, pos0: 0, posAt: Date.now()})},
    };
  if (/jazz|music|play|song/.test(t))
    return {
      steps: ['Finding Mock Music', 'Opening Mock Music', 'Playing music', 'Setting the volume to 30%…'],
      reply: 'Playing jazz on Mock Music, at 30% volume.',
      onStep: {2: s => s.set({playing: true, track: 1, pos0: 0, posAt: Date.now()}), 3: s => s.set({volume: 0.3})},
    };
  if (/minum|water|dzuhur|prayer|shalat/.test(t))
    return {steps: ['Mencatat 250 ml air', 'Mengecek jadwal shalat Bogor'], reply: 'Tercatat: 1,0 dari 2,0 L hari ini. Dzuhur berikutnya 11:52, sekitar 2 jam lagi. (Demo data.)',
      onStep: {0: s => s.open('water')}};
  if (/split|side by side|50\/50/.test(t))
    return {steps: ['Finding Mock Browser and Mock Editor', 'Putting them side by side'], reply: 'Mock Browser left, Mock Editor right, 50/50. (Demo.)'};
  if (/dark|gelap/.test(t))
    return {steps: ['Switching to the dark style'], reply: 'Done. Your desktop is dark now.'};
  if (/cv|file|find|cari/.test(t))
    return {steps: ['Searching your files', 'Opening CV-2026.pdf'], reply: 'Found CV-2026.pdf in Documents and opened it.'};
  return {
    steps: ['Thinking'],
    reply: `This is a demo. On your desktop I’d work this out with ${engine}, the AI you already use, and do it for you.`,
  };
}

export const NotchfolkContext = createContext<StoreApi<NotchfolkStore> | null>(null);

export function useNotchfolk<T>(selector: (s: NotchfolkStore) => T): T {
  const store = useContext(NotchfolkContext);
  if (!store)
    throw new Error('useNotchfolk outside an <Island>');
  return useStore(store, selector);
}

export function useNotchfolkApi() {
  const store = useContext(NotchfolkContext);
  if (!store)
    throw new Error('useNotchfolkApi outside an <Island>');
  return store;
}
