'use client';

import {AnimatePresence} from 'motion/react';
import * as m from 'motion/react-m';
import {useRef, useState} from 'react';
import {Scroller} from '../Scroller';
import {useNotchfolk, useNotchfolkApi} from '../store';
import {useTicking} from '../useTicking';
import {Icon} from '../widgets';

const FOLD = {opacity: 0, height: 0};

export function RemindersPage() {
  const api = useNotchfolkApi();
  const reminders = useNotchfolk(s => s.reminders);
  const {tick, drop} = useTicking();
  const [draft, setDraft] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const add = () => {
    const text = draft.trim();
    if (!text)
      return;
    api.getState().set({reminders: [...api.getState().reminders, {id: Date.now(), text, done: false}]});
    setDraft('');
    // Once its row has opened.
    setTimeout(() => list.current?.scrollTo({top: list.current.scrollHeight, behavior: 'smooth'}), 230);
  };

  return (
    <div style={{height: '100%', display: 'flex', flexDirection: 'column'}} onClick={e => e.stopPropagation()}>
      <div className="notchfolk-reminders-title" style={{display: 'flex', alignItems: 'center', gap: 8, height: 24, flex: 'none'}}>
        <span style={{flex: 1}}>Reminders</span>
        <span className="tnum" aria-label="Open reminders" style={{paddingRight: 2}}>{reminders.filter(r => !r.done).length}</span>
        <button type="button" aria-label="New reminder" title="New reminder" className="notchfolk-btn notchfolk-btn-round notchfolk-btn-small notchfolk-under-gear" onClick={() => input.current?.focus()}>
          <Icon name="notchfolk-plus-symbolic" size={13} />
        </button>
      </div>
      <Scroller scrollRef={list} label="Reminders" style={{flex: 1}}>
        <ul>
          <AnimatePresence initial={false}>
            {reminders.map(r => (
              <m.li key={r.id} initial={FOLD} animate={{opacity: 1, height: 'auto'}} exit={{...FOLD, transition: {duration: 0.26, ease: [0.5, 1, 0.89, 1]}}}
                transition={{duration: 0.22, ease: [0.5, 1, 0.89, 1]}} style={{overflow: 'hidden'}}>
                <div className="notchfolk-rem-row">
                  <button type="button" role="checkbox" aria-checked={r.done} aria-label={r.text} className={`notchfolk-check ${r.done ? 'on' : ''}`} onClick={() => tick(r.id, !r.done)}>
                    <span className="notchfolk-check-dot" />
                  </button>
                  <div className="notchfolk-rem-line">
                    <span className={`notchfolk-rem-text ${r.done ? 'done' : ''}`}><span>{r.text}</span></span>
                    <button type="button" aria-label={`Delete “${r.text}”`} title="Delete reminder" className="notchfolk-rem-remove" onClick={() => drop(r.id)}><Icon name="notchfolk-close-symbolic" size={9} /></button>
                  </div>
                </div>
              </m.li>
            ))}
          </AnimatePresence>
          <li className="notchfolk-rem-row">
            <span className="notchfolk-check faint" />
            <label className="notchfolk-rem-line new">
              <input ref={input} value={draft} maxLength={200} onChange={e => setDraft(e.target.value)} onKeyDown={e => {
                if (e.key === 'Enter')
                  add();
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setDraft('');
                  e.currentTarget.blur();
                }
              }} placeholder="New reminder" aria-label="New reminder" className="notchfolk-rem-input" />
            </label>
          </li>
        </ul>
      </Scroller>
    </div>
  );
}
