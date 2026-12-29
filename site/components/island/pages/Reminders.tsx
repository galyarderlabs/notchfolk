'use client';

import {AnimatePresence} from 'motion/react';
import * as m from 'motion/react-m';
import {useRef, useState} from 'react';
import {Scroller} from '../Scroller';
import {type Reminder} from '../data';
import {useNotchfolk, useNotchfolkApi} from '../store';
import {useTicking} from '../useTicking';
import {Icon} from '../widgets';

const FOLD = {opacity: 0, height: 0};
const FILTERS = ['Active', 'Done', 'All'] as const;

export function RemindersPage() {
  const api = useNotchfolkApi();
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const reminders = useNotchfolk(s => s.reminders);
  const {tick, drop, lingering} = useTicking();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('Active');
  const [editing, setEditing] = useState(false);
  const [actions, setActions] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const add = () => {
    const text = draft.trim();
    if (!text) {
      input.current?.focus();
      return;
    }
    api.getState().set(s => ({reminders: [...s.reminders, {id: Date.now(), text, done: false}]}));
    setDraft('');
    if (filter === 'Done')
      setFilter('Active');
    // Scroll once the new row has opened.
    setTimeout(() => list.current?.scrollTo({top: list.current.scrollHeight, behavior: 'smooth'}), 230);
  };

  const done = reminders.filter(r => r.done).length;
  const percent = reminders.length ? Math.round(done / reminders.length * 100) : 0;
  const shown = reminders.filter(r => {
    const active = !r.done || lingering.has(r.id);
    return filter === 'All' || (filter === 'Active' ? active : !active);
  });

  return (
    <section aria-label="Reminders" className={`notchfolk-reminders-page${narrow ? ' stacked' : ''}`} onClick={e => e.stopPropagation()}>
      <header className="notchfolk-reminders-header">
        <div className="notchfolk-reminders-heading">
          <h2>Reminders</h2>
          <span aria-hidden="true">·</span>
          <span>{reminders.length - done} pending</span>
        </div>
        <div className="notchfolk-reminders-controls">
          <div className="notchfolk-reminders-filters" role="group" aria-label="Show reminders">
            {FILTERS.map(name => (
              <button key={name} type="button" aria-pressed={filter === name} onClick={() => {
                setFilter(name);
                setActions(null);
                list.current?.scrollTo({top: 0});
              }}>{name}</button>
            ))}
          </div>
          <button className="notchfolk-reminders-edit" type="button" aria-pressed={editing} onClick={() => {
            setEditing(!editing);
            setActions(null);
          }}>
            <Icon name="notchfolk-edit-symbolic" size={13} />{editing ? 'Done' : 'Edit'}
          </button>
        </div>
      </header>
      <div className="notchfolk-reminders-layout">
        <div className="notchfolk-reminders-content">
          <Scroller scrollRef={list} label="Reminder list" style={{flex: 1, minHeight: 0}}>
            <ul>
              <AnimatePresence initial={false}>
                {shown.map(reminder => (
                  <ReminderRow key={reminder.id} reminder={reminder}
                    deleting={editing || actions === reminder.id}
                    onOptions={() => setActions(reminder.id)}
                    onCloseOptions={() => setActions(null)}
                    onCheck={() => tick(reminder.id, !reminder.done)}
                    onDelete={() => {
                      setActions(null);
                      drop(reminder.id);
                    }}
                    onRename={text => api.getState().set(s => ({reminders: s.reminders.map(r =>
                      r.id === reminder.id ? {...r, text} : r)}))}
                  />
                ))}
              </AnimatePresence>
              {!shown.length && <li className="notchfolk-reminders-empty">
                {filter === 'Done' ? 'No completed reminders' : reminders.length ? 'All done' : 'No reminders yet'}
              </li>}
            </ul>
          </Scroller>
          <form className="notchfolk-reminders-composer" onSubmit={e => { e.preventDefault(); add(); }}>
            <label className="notchfolk-reminders-field">
              <Icon name="notchfolk-plus-symbolic" size={14} />
              <input ref={input} value={draft} maxLength={200} onChange={e => setDraft(e.target.value)} onKeyDown={e => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setDraft('');
                  e.currentTarget.blur();
                }
              }} placeholder="Add a reminder…" aria-label="Add a reminder" className="notchfolk-rem-input" />
              <kbd aria-hidden="true">↵</kbd>
            </label>
            <button className="notchfolk-reminders-add" type="submit" aria-label="Add reminder">
              <Icon name="notchfolk-plus-symbolic" size={18} />
            </button>
          </form>
        </div>
        <aside className="notchfolk-reminders-progress" aria-label="Reminder progress">
          <div className="notchfolk-reminders-progress-header"><span>Progress</span><span>{percent}%</span></div>
          <div className="notchfolk-reminders-count tnum">{done} <span>/ {reminders.length}</span></div>
          <div>completed</div>
          <progress max={Math.max(1, reminders.length)} value={done} aria-label="Reminders completed" />
        </aside>
      </div>
    </section>
  );
}

function ReminderRow({reminder, deleting, onOptions, onCloseOptions, onCheck, onDelete, onRename}: {
  reminder: Reminder; deleting: boolean; onOptions: () => void; onCloseOptions: () => void;
  onCheck: () => void; onDelete: () => void; onRename: (text: string) => void;
}) {
  const [title, ...details] = reminder.text.split(/\r?\n/);
  const description = details.join('\n').trim();
  const [renaming, setRenaming] = useState(false);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const finishRename = (value: string) => {
    const text = value.trim();
    if (text && text !== title)
      onRename([text, ...details].join('\n'));
    setRenaming(false);
  };
  return (
    <m.li initial={FOLD} animate={{opacity: 1, height: 'auto'}} exit={{...FOLD, transition: {duration: 0.26, ease: [0.5, 1, 0.89, 1]}}}
      transition={{duration: 0.22, ease: [0.5, 1, 0.89, 1]}} style={{overflow: 'hidden'}}>
      <div className="notchfolk-rem-row">
        <button type="button" role="checkbox" aria-checked={reminder.done} aria-label={title}
          className={`notchfolk-check${reminder.done ? ' on' : ''}`} onClick={onCheck}>
          <Icon className="notchfolk-rem-checkmark" name="notchfolk-check-symbolic" size={11} />
        </button>
        <div className="notchfolk-rem-details">
          {renaming ? (
            <input autoFocus defaultValue={title} aria-label="Rename reminder" className="notchfolk-rem-input"
              onFocus={e => e.currentTarget.select()}
              onBlur={e => finishRename(e.currentTarget.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  finishRename(e.currentTarget.value);
                }
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setRenaming(false);
                }
              }} />
          ) : <div className={`notchfolk-rem-text${reminder.done ? ' done' : ''}`}><span>{title}</span></div>}
        </div>
        <div className="notchfolk-rem-actions">
          <button type="button" aria-label={`Rename “${title}”`} title="Rename reminder" onClick={() => setRenaming(true)}>
            <Icon name="notchfolk-edit-symbolic" size={14} />
          </button>
          <button type="button" aria-label={`More actions for “${title}”`} aria-expanded={deleting} hidden={deleting} onClick={() => {
            onOptions();
            requestAnimationFrame(() => deleteButton.current?.focus());
          }}><span aria-hidden="true">•••</span></button>
          <button type="button" aria-label={`Delete “${title}”`} title="Delete reminder" hidden={!deleting}
            ref={deleteButton} onBlur={onCloseOptions} onClick={onDelete}>
            <Icon name="notchfolk-close-symbolic" size={12} />
          </button>
        </div>
        {description && <div className="notchfolk-rem-description">{description}</div>}
      </div>
    </m.li>
  );
}
