'use client';

// A month of days (widgets.js MonthGrid), for the Calendar page and Home's card.

import {isoDay, type CalEvent} from './data';

export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const WEEKDAYS = ['M', 'S', 'S', 'R', 'K', 'J', 'S'];

/** `pick`: called with the day chosen; without it the days are only shown. `rows`: the height left for its weeks. */
export function Month({year, month, today, events, chosen, pick, rows, day = 19}: {
  year: number; month: number; today: Date; events: CalEvent[]; chosen?: string; pick?: (iso: string) => void; rows: number; day?: number;
}) {
  const lead = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  const weeks = Math.ceil((lead + count) / 7);
  const row = Math.min(21, Math.floor(rows / weeks));
  const size = Math.min(day, row - 1);
  const now = isoDay(today);
  return (
    <div style={{display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gridTemplateRows: `16px repeat(${weeks}, ${row}px)`, justifyItems: 'center'}}>
      {WEEKDAYS.map((d, i) => <span key={i} className="notchfolk-cal-weekday">{d}</span>)}
      {Array.from({length: count}, (_, i) => {
        const date = new Date(year, month, i + 1), iso = isoDay(date), weekend = date.getDay() % 6 === 0;
        const look = `notchfolk-cal-day tnum ${iso === now ? 'today' : iso === chosen ? 'chosen' : ''} ${weekend ? 'weekend' : ''} ${events.some(e => e.day === iso) ? 'has' : ''}`;
        const style = {width: size, height: size, fontSize: size < 17 ? 10 : 11, gridColumnStart: i === 0 ? lead + 1 : undefined};
        return pick
          ? <button key={iso} type="button" aria-label={`${i + 1} ${MONTHS[month]}`} aria-pressed={iso === chosen} className={look} style={style}
              onClick={e => { e.stopPropagation(); pick(iso); }}>{i + 1}</button>
          : <span key={iso} className={look} style={style}>{i + 1}</span>;
      })}
    </div>
  );
}
