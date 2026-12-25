'use client';

// The assistant (voice.js): the bot, what it heard, the step it is on, and a command waiting for Run.

import {AnimatePresence} from 'motion/react';
import * as m from 'motion/react-m';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {IDEAS, useNotchfolk, useNotchfolkApi} from './store';
import {BotCanvas} from './BotCanvas';
import {Icon, fmt, useNow} from './widgets';

/** A command as a shell colours it: the prompt dim, sudo amber, the program bold. */
export function Command({text}: {text: string}) {
  const words = text.split(' ');
  return (
    <span className="notchfolk-card-command">
      <span style={{color: 'rgba(255,255,255,.45)'}}>$ </span>
      {words.map((w, i) => {
        const style = w === 'sudo' ? {color: '#ff9f0a'} : i === (words[0] === 'sudo' ? 1 : 0) ? {fontWeight: 700, color: '#fff'}
          : w.startsWith('-') ? {color: 'rgba(255,255,255,.55)'} : {color: 'rgba(255,255,255,.88)'};
        return <span key={i} style={style}>{w}{i < words.length - 1 ? ' ' : ''}</span>;
      })}
    </span>
  );
}

function Fade({id, children}: {id: string; children: ReactNode}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div key={id} initial={{opacity: 0}} animate={{opacity: 1, transition: {duration: 0.22, delay: 0.04}}} exit={{opacity: 0, transition: {duration: 0.1}}}>
        {children}
      </m.div>
    </AnimatePresence>
  );
}

export function VoiceView() {
  const api = useNotchfolkApi();
  const v = useNotchfolk(s => s.voice);
  const bot = useNotchfolk(s => s.bot);
  const narrow = useNotchfolk(s => s.narrow);
  const room = useNotchfolk(s => s.room);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const now = useNow(500);

  // Nothing heard after a moment: it offers to type instead, with a few ideas.
  useEffect(() => {
    if (v.phase !== 'listening' || v.typing)
      return;
    const t = setTimeout(() => api.getState().set({voice: {...api.getState().voice, typing: true}}), 1600);
    return () => clearTimeout(t);
  }, [v.phase, v.typing, api]);
  useEffect(() => {
    // Only under the visitor's own pointer: the page's story must not take the keyboard from its scrolling, nor a
    // touch screen bring one up.
    if (v.typing && api.getState().hold && window.matchMedia('(pointer: fine)').matches)
      inputRef.current?.focus({preventScroll: true});
  }, [v.typing]);

  const send = (text: string) => {
    if (!text.trim())
      return;
    setDraft('');
    api.getState().ask(text.trim());
  };
  const typing = v.typing || (v.phase === 'reply');
  const framed = useNotchfolk(s => s.framed);
  const width = v.phase === 'listening' && !v.typing ? Math.min(280, room - 16) : framed ? room - 168 : narrow ? Math.min(400, room - 56) : 600;
  const form = v.phase === 'listening' ? (v.typing ? 'typing' : 'listening') : v.phase === 'thinking' ? 'thinking'
    : v.phase === 'card' ? (v.cardState === 'running' ? 'running' : v.cardState === 'done' ? 'success' : 'asking') : 'reply';

  let main: ReactNode;
  let action: ReactNode = null;
  if (v.phase === 'listening') {
    main = v.typing ? (
      <div style={{display: 'flex', flexDirection: 'column'}}>
        <span className="notchfolk-voice-text">{v.first ? 'How can I help?' : 'Ask anything'}</span>
        <div className="notchfolk-voice-ideas">
          {IDEAS.map(idea => (
            <button key={idea} type="button" className="notchfolk-voice-idea" onClick={e => { e.stopPropagation(); send(idea); }}>{idea}</button>
          ))}
        </div>
      </div>
    ) : <span className="notchfolk-voice-text notchfolk-voice-text-dim">{v.first ? 'How can I help?' : 'Listening…'}</span>;
    action = !v.typing && (
      <button type="button" aria-label="Type instead" className="notchfolk-voice-action" onClick={e => { e.stopPropagation(); api.getState().set({voice: {...v, typing: true}}); }}>
        <Icon name="notchfolk-keyboard-symbolic" size={16} />
      </button>
    );
  } else if (v.phase === 'thinking') {
    const still = (now - v.startedAt) / 1000;
    main = (
      <div style={{display: 'flex', flexDirection: 'column', minWidth: 0}}>
        <span className="notchfolk-voice-heard notchfolk-ellipsis">{'“'}{v.heard}{'”'}</span>
        <Fade id={v.text}><span className="notchfolk-voice-text">{v.text}{v.text.endsWith('…') ? '' : '…'}</span></Fade>
        {v.steps.length > 0 && (
          <div className="notchfolk-voice-steps">
            {v.steps.map(step => (
              <span key={step} className="notchfolk-voice-step"><Icon name="notchfolk-check-symbolic" size={10} style={{color: 'rgba(255,255,255,.45)'}} /><span className="notchfolk-voice-step-text">{step}</span></span>
            ))}
          </div>
        )}
        {still > 8 && <span className="notchfolk-voice-still">Still working {'·'} {fmt(still)}</span>}
      </div>
    );
    action = (
      <button type="button" aria-label="Stop" className="notchfolk-voice-stop" onClick={e => { e.stopPropagation(); api.getState().openVoice(); api.getState().set({voice: {...api.getState().voice, typing: true, first: false}}); }}>
        <Icon name="notchfolk-stop-symbolic" size={12} />
      </button>
    );
  } else if (v.phase === 'card' && v.card) {
    const c = v.card;
    const running = v.cardState === 'running';
    main = (
      <div style={{display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1}}>
        <span className="notchfolk-voice-heard notchfolk-ellipsis">{'“'}{v.heard}{'”'}</span>
        <div className="notchfolk-voice-steps">
          {v.steps.map(step => (
            <span key={step} className="notchfolk-voice-step"><Icon name="notchfolk-check-symbolic" size={10} style={{color: 'rgba(255,255,255,.45)'}} /><span className="notchfolk-voice-step-text">{step}</span></span>
          ))}
        </div>
        <div className="notchfolk-card">
          <div style={{display: 'flex', flexDirection: 'column'}}>
            <span className="notchfolk-card-title">{c.title}</span>
            <span className="notchfolk-card-subtitle">{running ? <>Running {'·'} {fmt((now - v.startedAt) / 1000)}</> : c.subtitle}</span>
          </div>
          <div className="notchfolk-card-terminal">
            <Command text={c.command} />
            {running && (
              <>
                {c.output.slice(0, Math.min(c.output.length, 1 + Math.floor((now - v.startedAt) / 1300))).slice(-2).map(line => (
                  <span key={line} className="notchfolk-card-output notchfolk-ellipsis">{line}</span>
                ))}
                <span className="notchfolk-sweep" />
              </>
            )}
          </div>
          <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
            {running ? <span style={{flex: 1}} /> : (
              <span className="notchfolk-card-risk" style={{flex: 1}}><Icon name="notchfolk-lock-symbolic" size={12} /><span className="notchfolk-card-risk-text">{c.risk}</span></span>
            )}
            {running ? (
              <button type="button" className="notchfolk-pill notchfolk-pill-small" style={{padding: '5px 14px'}} onClick={e => e.stopPropagation()}>Stop</button>
            ) : (
              <>
                <button type="button" className="notchfolk-pill notchfolk-pill-small notchfolk-card-btn" onClick={e => { e.stopPropagation(); api.getState().denyCard(); }}>
                  Deny <span className="notchfolk-card-key">esc</span>
                </button>
                <button type="button" className="notchfolk-pill notchfolk-pill-small notchfolk-pill-white notchfolk-card-btn" onClick={e => { e.stopPropagation(); api.getState().runCard(); }}>
                  Run <span className="notchfolk-card-key" style={{color: 'rgba(0,0,0,.45)'}}>{'↩'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  } else {
    const long = v.text.length > 90;
    main = (
      <div style={{display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1}}>
        <span className="notchfolk-voice-heard notchfolk-ellipsis">{'“'}{v.heard}{'”'}</span>
        {v.cardState === 'done' && v.card && (
          <span className="notchfolk-card-ended">
            <span className="notchfolk-chat-command-text" style={{flex: 1, minWidth: 0}}><Command text={v.card.command} /></span>
            <span className="notchfolk-card-status-text" style={{color: '#30d158', display: 'inline-flex', gap: 5, alignItems: 'center'}}><Icon name="notchfolk-check-symbolic" size={11} />Done</span>
          </span>
        )}
        <span className={`notchfolk-voice-text ${long ? 'notchfolk-voice-text-long' : ''}`}>{v.text}</span>
      </div>
    );
  }

  return (
    <div style={{width, paddingTop: 6}}>
      <div className="notchfolk-voice-row" style={{alignItems: v.phase === 'listening' && !v.typing ? 'center' : 'flex-start'}}>
        <BotCanvas size={36} shape={bot.shape} color={bot.color} form={form} level={v.phase === 'listening' && !v.typing ? 0.35 : 0} />
        <div style={{flex: 1, minWidth: 0, paddingTop: v.phase === 'listening' && !v.typing ? 0 : 1}}>{main}</div>
        {action && <span style={{flex: 'none'}}>{action}</span>}
      </div>
      {typing && (
        <div style={{padding: narrow ? '0 16px 16px' : '0 16px 16px 64px', marginTop: -6}}>
          <label className="notchfolk-voice-entry" onClick={e => e.stopPropagation()}>
            <input ref={inputRef} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => e.key === 'Enter' && send(draft)} placeholder={'Ask anything…'} />
            <button type="button" aria-label={draft ? 'Send' : 'Speak'} className={`notchfolk-voice-send ${draft ? '' : 'mic'}`} onClick={e => { e.stopPropagation(); send(draft); }}>
              <Icon name={draft ? 'notchfolk-send-symbolic' : 'notchfolk-mic-symbolic'} size={14} />
            </button>
          </label>
        </div>
      )}
    </div>
  );
}
