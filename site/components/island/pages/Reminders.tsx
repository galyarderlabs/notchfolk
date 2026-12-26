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
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const framed = useNotchfolk(s => s.framed);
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

  const done = reminders.filter(r => r.done).length;
  return (
    <div style={{height: '100%', display: 'flex', flexDirection: narrow ? 'column' : 'row', gap: narrow ? 12 : framed ? 14 : 26}} onClick={e => e.stopPropagation()}>
      <div style={{width: narrow ? '100%' : framed ? 128 : 172, flex: 'none', display: 'flex', flexDirection: narrow ? 'row' : 'column',
        alignItems: narrow ? 'center' : undefined, gap: narrow ? 10 : 0, flexWrap: narrow ? 'wrap' : undefined, rowGap: narrow ? 8 : undefined}}>
        <span style={{fontSize: 15, fontWeight: 700}}>Reminders</span>
        <span className="tnum" aria-label="Tasks completed" style={{fontSize: narrow ? 22 : 34, fontWeight: 700, letterSpacing: '-.02em', paddingTop: narrow ? 0 : 4}}>
          {done}/{reminders.length}
        </span>
        <span style={{fontSize: 12, color: 'rgba(255,255,255,.72)', whiteSpace: 'nowrap'}}>tasks completed</span>
        <span style={{display: 'flex', gap: 8, marginTop: narrow ? 0 : 'auto', marginLeft: narrow ? 'auto' : undefined, paddingBottom: narrow ? 0 : 6}}>
          <button type="button" onClick={() => input.current?.focus()}
            style={{display: 'inline-flex', alignItems: 'center', gap: 6, background: '#ff453a', color: '#fff',
              fontSize: 12.5, fontWeight: 700, borderRadius: 999, padding: '6px 13px', whiteSpace: 'nowrap'}}>
            <Icon name="notchfolk-plus-symbolic" size={12} />Add task
          </button>
          <span style={{display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(10,10,12,.72)',
            fontSize: 12.5, fontWeight: 700, borderRadius: 999, padding: '6px 13px'}}>
            <Icon name="notchfolk-edit-symbolic" size={12} />Edit
          </span>
        </span>
      </div>
      <Scroller scrollRef={list} label="Reminders" style={{flex: 1}}>
        <ul>
          <AnimatePresence initial={false}>
            {reminders.map(r => (
              <m.li key={r.id} initial={FOLD} animate={{opacity: 1, height: 'auto'}} exit={{...FOLD, transition: {duration: 0.26, ease: [0.5, 1, 0.89, 1]}}}
                transition={{duration: 0.22, ease: [0.5, 1, 0.89, 1]}} style={{overflow: 'hidden'}}>
                <div className="notchfolk-rem-row" style={{background: 'rgba(255,255,255,.09)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.12)', borderRadius: 14, padding: '7px 12px', marginBottom: 7}}>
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
