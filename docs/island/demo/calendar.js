// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {dayKey, startOfDay, suggestedTimes} from '../../../gnome-extension/src/calendarRules.js';

const DRAFT_FIELDS = new Set(['title', 'date', 'start', 'end', 'calendar']);

function sameId(event, id) {
  return id !== undefined && id !== null && String(event.id) === String(id);
}

function validDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ''));
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dayKey(date) === value ? startOfDay(date) : null;
}

function monthStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1).getTime();
}

function timeMinutes(value) {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(String(value ?? '').trim());
  return match && Number(match[1]) < 24 ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function saveError(calendar, draft) {
  if (!draft.title.trim()) return 'Title is required';
  if (!validDay(draft.date) || draft.date !== calendar.selectedDay || draft.calendar !== 'Personal') {
    return 'Choose the selected day and Personal calendar';
  }
  const start = timeMinutes(draft.start);
  const end = timeMinutes(draft.end);
  return start === null || end === null || end <= start ? 'End must be after start' : '';
}

export function reduceCalendar(calendar, action) {
  switch (action?.type) {
    case 'calendar/month': {
      if (![-1, 1].includes(action.direction)) return calendar;
      const month = new Date(calendar.monthMs);
      return {...calendar, monthMs: new Date(month.getFullYear(), month.getMonth() + action.direction, 1).getTime()};
    }
    case 'calendar/today': {
      if (!Number.isFinite(action.nowMs)) return calendar;
      const today = startOfDay(new Date(action.nowMs));
      const monthMs = monthStart(today);
      const selectedDay = dayKey(today);
      if (calendar.monthMs === monthMs && calendar.selectedDay === selectedDay && !calendar.draft && !calendar.showWorldClocks) return calendar;
      return {...calendar, monthMs, selectedDay, showWorldClocks: false, draft: null};
    }
    case 'calendar/select-day': {
      const day = validDay(action.day);
      if (!day || dayKey(day).slice(0, 8) !== dayKey(new Date(calendar.monthMs)).slice(0, 8)) return calendar;
      const selectedDay = dayKey(day);
      if (calendar.selectedDay === selectedDay && !calendar.draft && !calendar.showWorldClocks) return calendar;
      return {...calendar, selectedDay, showWorldClocks: false, draft: null};
    }
    case 'calendar/toggle-world':
      return {
        ...calendar,
        showWorldClocks: !calendar.showWorldClocks,
        draft: calendar.showWorldClocks ? calendar.draft : null,
      };
    case 'calendar/start-add': {
      if (!Number.isFinite(action.nowMs)) return calendar;
      const times = suggestedTimes(new Date(action.nowMs));
      return {
        ...calendar,
        showWorldClocks: false,
        draft: {
          mode: 'add', id: null, title: '', date: calendar.selectedDay,
          start: times.start, end: times.end, calendar: 'Personal', error: '',
        },
      };
    }
    case 'calendar/start-edit': {
      const event = calendar.events.find(item => item.own && sameId(item, action.id));
      if (!event) return calendar;
      return {
        ...calendar,
        showWorldClocks: false,
        draft: {
          mode: 'edit', id: event.id, title: event.title, date: event.date,
          start: event.start, end: event.end, calendar: event.calendar, error: '',
        },
      };
    }
    case 'calendar/change-draft': {
      if (!calendar.draft || !DRAFT_FIELDS.has(action.field) || typeof action.value !== 'string') return calendar;
      if (calendar.draft[action.field] === action.value && !calendar.draft.error) return calendar;
      return {...calendar, draft: {...calendar.draft, [action.field]: action.value, error: ''}};
    }
    case 'calendar/save': {
      const draft = calendar.draft;
      if (!draft) return calendar;
      const error = saveError(calendar, draft);
      if (error) {
        return error === draft.error ? calendar : {...calendar, draft: {...draft, error}};
      }
      const values = {
        title: draft.title.trim(), date: draft.date, start: draft.start, end: draft.end, calendar: draft.calendar,
      };
      if (draft.mode === 'add') {
        return {
          ...calendar,
          events: [...calendar.events, {
            id: calendar.nextEventId, own: true, allDay: false, ...values,
          }],
          nextEventId: calendar.nextEventId + 1,
          draft: null,
        };
      }
      if (draft.mode === 'edit') {
        const index = calendar.events.findIndex(event => event.own && sameId(event, draft.id));
        if (index < 0) return calendar;
        return {
          ...calendar,
          events: calendar.events.map((event, eventIndex) => eventIndex === index ? {...event, ...values} : event),
          draft: null,
        };
      }
      return calendar;
    }
    case 'calendar/cancel-form':
      return calendar.draft ? {...calendar, draft: null} : calendar;
    case 'calendar/remove': {
      const index = calendar.events.findIndex(event => event.own && sameId(event, action.id));
      if (index < 0) return calendar;
      return {...calendar, events: calendar.events.filter((_, eventIndex) => eventIndex !== index)};
    }
    default:
      return calendar;
  }
}
