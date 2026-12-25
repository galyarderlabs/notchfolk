'use client';

// Calendar (pages/calendar.js): the month beside the chosen day's events, and events added in a line.

import {Fragment, useState} from 'react';
import {MONTHS, Month} from '../Month';
import {isoDay, type CalEvent} from '../data';
import {useNotchfolk, useNotchfolkApi} from '../store';
import {Icon, clock, useNow} from '../widgets';

/** "Dinner 20:00", "Call mum 8:30 pm", "Gym": the title and, if given, its time. */
function parse(line: string) {
  const m = line.match(/^(.*?)\s*(?:at\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\s*$/i);
  const minutes = Number(m?.[3] ?? 0);
  if (!m || (!m[3] && !m[4]) || Number(m[2]) > 23 || minutes > 59)
    return {title: line.trim()};
  const h = m[4] ? (Number(m[2]) % 12) + (m[4].toLowerCase() === 'pm' ? 12 : 0) : Number(m[2]);
  return {title: m[1].trim() || 'Event', start: `${String(h).padStart(2, '0')}:${m[3] ?? '00'}`};
}

const minutesOf = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
const span = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`);

export function CalendarPage() {
  const api = useNotchfolkApi();
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const events = useNotchfolk(s => s.events);
  const today = new Date(useNow(1000));
  const [view, setView] = useState({y: today.getFullYear(), m: today.getMonth()});
  const [chosen, setChosen] = useState(isoDay(today));
  const [draft, setDraft] = useState('');
  const [time, setTime] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);

  const isToday = chosen === isoDay(today);
  const date = new Date(`${chosen}T12:00:00`);
  const now = today.getHours() * 60 + today.getMinutes();
  const list = events.filter(e => e.day === chosen).sort((a, b) => (a.start ?? '').localeCompare(b.start ?? ''));
  const upcoming = isToday ? list.findIndex(e => e.start && minutesOf(e.start) > now) : -1;

  const keep = (next: CalEvent[]) => api.getState().set({events: next});
  const clear = () => {
    setDraft('');
    setTime(null);
    setEditing(null);
  };
  const save = () => {
    if (!draft.trim())
      return;
    const typed = time ? {title: draft.trim(), start: time} : parse(draft);
    keep(editing === null
      ? [...events, {id: Date.now(), day: chosen, own: true, ...typed}]
      : events.map(e => (e.id === editing ? {...e, ...typed, end: typed.start === e.start ? e.end : undefined} : e)));
    clear();
  };
  const move = (by: number) => {
    const d = new Date(view.y, view.m + by, 1);
    setView({y: d.getFullYear(), m: d.getMonth()});
  };
  const goToday = () => {
    setView({y: today.getFullYear(), m: today.getMonth()});
    setChosen(isoDay(today));
  };
  const nowLine = (
    <div className="notchfolk-cal-now" aria-hidden><span className="tnum">{clock(today)}</span><i /></div>
  );

  return (
    <div style={{display: 'flex', flexDirection: narrow ? 'column' : 'row', gap: narrow ? 12 : 24, height: narrow ? '100%' : 144}} onClick={e => e.stopPropagation()}>
      <div style={{width: narrow ? '100%' : 196, maxWidth: narrow ? 308 : undefined, marginInline: narrow ? 'auto' : undefined, flex: 'none'}}>
        <div style={{display: 'flex', alignItems: 'center', height: 20, marginBottom: 2}}>
          <button type="button" className="notchfolk-cal-title" title="Go to today" onClick={goToday}>
            <span style={{color: '#ff453a', fontWeight: 700}}>{MONTHS[view.m].toUpperCase()}</span>
            <span className="notchfolk-dim" style={{fontWeight: 600}}>{view.y}</span>
          </button>
          <span style={{flex: 1}} />
          <button type="button" aria-label="Previous month" className="notchfolk-cal-chev" onClick={() => move(-1)}><Icon name="notchfolk-chevron-left-symbolic" size={11} /></button>
          <button type="button" aria-label="Next month" className="notchfolk-cal-chev" onClick={() => move(1)}><Icon name="notchfolk-chevron-right-symbolic" size={11} /></button>
        </div>
        <Month year={view.y} month={view.m} today={today} events={events} chosen={chosen} pick={setChosen} rows={narrow ? 118 : 106} day={narrow ? 21 : 19} />
      </div>
      <div style={{flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 5}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 8, height: 20}}>
          <span className="notchfolk-heading">{isToday ? 'Today, ' : ''}{date.getDate()} {MONTHS[date.getMonth()]}</span>
          {!isToday && <button type="button" className="notchfolk-today-pill" onClick={goToday}>Today</button>}
        </div>
        <form style={{display: 'flex', gap: 8}} onSubmit={e => { e.preventDefault(); save(); }}>
          <label className="notchfolk-cal-add">
            <Icon name="notchfolk-plus-symbolic" size={13} style={{opacity: 0.5, marginRight: 8}} />
            <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Add event · e.g. Dinner 20:00" aria-label="New event" />
          </label>
          {time === null
            ? <button type="button" className="notchfolk-cal-action" onClick={() => setTime(clock(today))}><Icon name="notchfolk-clock-symbolic" size={12} /> Time</button>
            : <input type="time" value={time} onChange={e => setTime(e.target.value)} aria-label="Time" className="notchfolk-cal-action tnum" />}
          <button type="submit" disabled={!draft.trim()} className="notchfolk-cal-action primary">{editing === null ? 'Add' : 'Save'}</button>
        </form>
        <div className="notchfolk-fade-y notchfolk-cal-events" style={{position: 'relative'}}>
          {list.length === 0 && <span className="notchfolk-dim" style={{fontSize: 13, fontWeight: 600, padding: '6px 2px'}}>No events</span>}
          {list.map((e, i) => {
            const start = e.start ? minutesOf(e.start) : null, end = e.end ? minutesOf(e.end) : null;
            const on = isToday && start !== null && end !== null && start <= now && now < end;
            const past = isToday && start !== null && (end ?? start) < now;
            const meta = on ? 'now' : [start !== null && end !== null && span(end - start), i === upcoming && `in ${span(start! - now)}`].filter(Boolean).join(' · ');
            return (
              <Fragment key={e.id}>
                {i === upcoming && nowLine}
                <div className="notchfolk-cal-event" style={{opacity: past ? 130 / 255 : 1}}>
                  <span className="notchfolk-cal-at tnum">{e.start ?? 'All day'}</span>
                  <span className="notchfolk-cal-bar" style={{background: e.own ? '#ff9f0a' : '#0a84ff'}} />
                  <span className="notchfolk-ellipsis" style={{fontSize: 13, fontWeight: 600, flex: 1}}>{e.title}</span>
                  <span className="notchfolk-cal-meta tnum" style={on ? {color: '#30d158', fontWeight: 600} : undefined}>{meta}</span>
                  <button type="button" className="notchfolk-cal-tool" aria-label={`Edit ${e.title}`} onClick={() => { setDraft(e.title); setTime(e.start ?? null); setEditing(e.id); }}><Icon name="notchfolk-edit-symbolic" size={11} /></button>
                  <button type="button" className="notchfolk-cal-tool" aria-label={`Remove ${e.title}`} onClick={() => { keep(events.filter(x => x.id !== e.id)); if (editing === e.id) clear(); }}><Icon name="notchfolk-close-symbolic" size={10} /></button>
                </div>
              </Fragment>
            );
          })}
        </div>
        <span className="tnum" style={{fontSize: 11.5, color: 'rgba(255,255,255,.62)', textAlign: 'center', paddingTop: 2}}>
          Bogor {clock(today)}
        </span>
      </div>
    </div>
  );
}
