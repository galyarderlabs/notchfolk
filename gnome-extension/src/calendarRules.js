// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The Calendar page's rules that need nothing of GNOME, kept apart so tests run them anywhere (tests/).

/** A desktop reminder Notchfolk's alert stands in for comes at most this long before the alert, or after the start. */
export const REMINDER_EARLY_MS = 30 * 60 * 1000;
export const REMINDER_LATE_MS = 15 * 60 * 1000;

/** One [begin, end) holding each of `ranges` ([begin, end) Dates, or null); null when there are none. */
export function spanOf(ranges) {
    const known = ranges.filter(Boolean);
    if (!known.length)
        return null;
    return [new Date(Math.min(...known.map(([begin]) => begin))), new Date(Math.max(...known.map(([, end]) => end)))];
}

/** An event's occurrence as the alarms know it: GNOME's id (or the title) and its start in ms. */
export function occurrenceKey(event) {
    return `${event.id ?? event.title}@${event.start.getTime()}`;
}

/** A calendar reminder's id ("calendar\nevent\n[recurrence\n]alarm time": Evolution's, or since GNOME 51 the shell's)
 * as {calendar, uid, rid, alarmMs}; `rid` is null for a reminder of the whole event, `alarmMs` null when unknown. */
export function parseReminderId(id) {
    const lines = String(id ?? '').split('\n');
    const [calendar, uid] = lines;
    if (lines.length < 3 || !calendar || !uid)
        return null;
    const seconds = Number(lines.at(-1));
    return {calendar, uid, rid: lines.length > 3 ? lines[2] : null, alarmMs: seconds > 0 ? seconds * 1000 : null};
}

/** Whether Notchfolk's own alert stands in for `reminder` (see `parseReminderId`), among the `events` of today and
 * tomorrow: the same occurrence, a reminder about when its alert goes, and that alert still to come or shown. */
export function standsInFor(reminder, events, {leadMs, now, alarmed, shown}) {
    if (!reminder || !leadMs)
        return false;
    return events.some(event => {
        // GNOME's id: the calendar, the event and its recurrence (empty for a single one), a line each.
        const [calendar, uid, rid = ''] = event.id?.split('\n') ?? [];
        if (event.allDay || calendar !== reminder.calendar || uid !== reminder.uid ||
            (reminder.rid !== null && reminder.rid !== rid))
            return false;
        // An earlier heads-up (an hour, a day before) or one long after the start is the desktop's own.
        const ahead = event.start.getTime() - (reminder.alarmMs ?? now);
        if (ahead > leadMs + REMINDER_EARLY_MS || ahead <= -REMINDER_LATE_MS)
            return false;
        // Not alerted (begun before Notchfolk looked, or Do Not Disturb then): the desktop's reminder stays.
        const key = occurrenceKey(event);
        return shown.has(key) || (!alarmed.has(key) && event.start.getTime() > now);
    });
}


/** The end a start `start` minutes past midnight gets: the next whole hour, kept to the same day (23:59 at most), as
 * the form's times are on the picked day; null at 23:59, with no minute after it. */
export function nextWholeHour(start) {
    return start < 23 * 60 + 59 ? Math.min((Math.floor(start / 60) + 1) * 60, 23 * 60 + 59) : null;
}

/** The Time form's first start and end, "HH:MM": now, so a new event never starts in the past, and the next whole
 * hour (see `nextWholeHour`; none at 23:59). */
export function suggestedTimes(now) {
    const field = minutes => [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, '0')).join(':');
    const start = now.getHours() * 60 + now.getMinutes();
    const end = nextWholeHour(start);
    return {start: field(start), end: end === null ? '' : field(end)};
}

/** "2026-10-21" for a local Date. */
export function dayKey(date) {
    const pad = n => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local midnight starting `date`'s day. */
export function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Midnight `days` later; by date, so a daylight saving change cannot shift it. */
export function addDays(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** The [begin, end) Home's current-month card adds to Calendar's alerts: their whole span, never a month the full
 * page happened to browse. `today` is any local Date in the current day. */
export function homeCalendarRange(today) {
    const day = startOfDay(today);
    const month = new Date(day.getFullYear(), day.getMonth(), 1);
    const end = new Date(day.getFullYear(), day.getMonth() + 1, 1);
    return spanOf([[day, addDays(day, 2)], [month, end]]);
}

/** The days of the month starting `month` with an event: the desktop calendars' (`systemEvents(begin, end)`) and
 * Notchfolk's own (`ownEvents`), as day numbers. Shared by the Calendar page and Home's read-only month card. */
export function busyDays(month, systemEvents, ownEvents) {
    const end = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    const busy = new Set();
    for (const event of systemEvents(month, end)) {
        // Each day the event touches, within the month.
        for (let day = startOfDay(event.date < month ? month : event.date); day < end && day < event.end; day = addDays(day, 1))
            busy.add(day.getDate());
    }
    const prefix = dayKey(month).slice(0, 8);
    for (const event of ownEvents ?? []) {
        if (event.date.startsWith(prefix))
            busy.add(Number(event.date.slice(8)));
    }
    return busy;
}
