// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {serviceOf} from '../../../gnome-extension/src/callServices.js';

export const FIXTURE_NOW_MS = new Date(2026, 11, 23, 10, 0, 0).getTime();

const MINUTE_MS = 60_000;
const CALL_TITLE = 'Demo Contact — WhatsApp';

export function createInitialState(overrides = {}) {
  const base = {
    nowMs: FIXTURE_NOW_MS,
    open: true,
    page: 'music',
    media: {
      available: true,
      status: 'Playing',
      dismissed: false,
      mode: 'player',
      trackIndex: 0,
      positionMs: 72_000,
      sampledAtMs: FIXTURE_NOW_MS,
      rate: 1,
      karaoke: false,
      volume: 0.7,
      muted: false,
      outputId: 'demo-speaker',
      outputs: [
        {id: 'demo-speaker', name: 'Demo Speaker'},
        {id: 'demo-headphones', name: 'Demo Headphones'},
      ],
      tracks: [
        {
          id: 'modern-girl',
          title: 'Modern Girl',
          artist: 'Bleachers',
          year: 2024,
          lengthMs: 233_000,
          cover: 'covers/bleachers.png',
          lyrics: [
            {time_ms: 0, text: 'I keep the porch light on'},
            {time_ms: 15_000, text: 'for a car that never turns'},
            {time_ms: 30_000, text: 'and the radio plays'},
            {time_ms: 45_000, text: 'the same three chords'},
            {time_ms: 90_000, text: 'like it knows the words'},
            {time_ms: 105_000, text: 'better than I do'},
          ],
        },
        {
          id: 'demo-b-side',
          title: 'Demo B-side',
          artist: 'Bleachers',
          year: 2024,
          lengthMs: 201_000,
          cover: 'covers/bleachers.png',
          lyrics: [],
        },
      ],
    },
    timer: {
      phase: 'idle',
      running: false,
      ends_at_ms: null,
      started_at_ms: null,
      remaining_ms: 25 * MINUTE_MS,
      duration_ms: 25 * MINUTE_MS,
      completed_sessions: 0,
      config: {
        focus_minutes: 25,
        short_break_minutes: 5,
        long_break_minutes: 15,
        sessions_before_long_break: 4,
        auto_start_breaks: true,
        auto_start_focus: true,
        auto_focus_settled: true,
      },
      more: false,
    },
    call: {
      active: false,
      muted: false,
      video: false,
      name: 'Demo Contact',
      title: CALL_TITLE,
      service: serviceOf(CALL_TITLE),
      startedAtMs: FIXTURE_NOW_MS - 252_000,
    },
    notifications: {
      dnd: false,
      items: [
        {
          id: 'fixture-calendar',
          source: 'Calendar',
          title: 'Meeting in 5 min',
          body: 'Design sync · 10:30',
          urgency: 1,
          createdAtMs: FIXTURE_NOW_MS - 2 * MINUTE_MS,
          removeAtMs: null,
          actions: [],
        },
        {
          id: 'fixture-tests',
          source: 'Notchfolk',
          title: 'Test suite ready',
          body: 'Run the local demo checks',
          urgency: 3,
          createdAtMs: FIXTURE_NOW_MS - 9 * MINUTE_MS,
          removeAtMs: null,
          actions: [],
        },
        {
          id: 'fixture-message',
          source: 'Messages',
          title: 'Demo Contact',
          body: 'Fixture message only',
          urgency: 0,
          createdAtMs: FIXTURE_NOW_MS - 21 * MINUTE_MS,
          removeAtMs: null,
          actions: [],
        },
      ],
    },
    calendar: {
      monthMs: new Date(2026, 11, 1).getTime(),
      selectedDay: '2026-12-23',
      showWorldClocks: false,
      cities: [
        {name: 'Jakarta', timezone: 'Asia/Jakarta'},
        {name: 'London', timezone: 'Europe/London'},
      ],
      events: [
        {
          id: 1,
          own: true,
          title: 'Demo focus review',
          date: '2026-12-23',
          start: '14:00',
          end: '14:30',
          allDay: false,
          calendar: 'Personal',
        },
        {
          id: 2,
          own: false,
          title: 'Desktop design sync',
          date: '2026-12-23',
          start: '10:30',
          end: '11:00',
          allDay: false,
          calendar: 'Desktop',
        },
      ],
      nextEventId: 3,
      draft: null,
    },
  };

  return {
    ...base,
    ...overrides,
    media: {...base.media, ...overrides.media},
    timer: {...base.timer, ...overrides.timer},
    call: {...base.call, ...overrides.call},
    notifications: {...base.notifications, ...overrides.notifications},
    calendar: {...base.calendar, ...overrides.calendar},
  };
}
