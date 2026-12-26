// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The Calendar page's rules that need no GNOME: `node --experimental-default-type=module --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {EVENTS_AT_ONCE, REMINDER_LATE_MS, addDays, agendaMarks, busyDays, dayKey, durationText, hiddenRows, hiddenText,
    homeCalendarRange, nextWholeHour, occurrenceKey, parseReminderId, spanOf, startOfDay, standsInFor, suggestedTimes,
    untilText} from '../../gnome-extension/src/calendarRules.js';
import * as calendarRules from '../../gnome-extension/src/calendarRules.js';

const MINUTE = 60 * 1000;
const NOW = new Date(2026, 9, 28, 8, 45).getTime();
const at = (hours, minutes = 0, day = 28) => new Date(2026, 9, day, hours, minutes);
const seconds = date => Math.floor(date.getTime() / 1000);

/** A desktop event as the Calendar page lists it; GNOME's id is "calendar\nevent\nrecurrence". */
const event = (start, {uid = 'standup', rid = '', allDay = false} = {}) =>
    ({id: `work\n${uid}\n${rid}`, title: 'Standup', start, allDay});
/** What standsInFor knows of Notchfolk's alerts: a 5 minute lead, nothing alarmed or shown yet. */
const state = (more = {}) => ({leadMs: 5 * MINUTE, now: NOW, alarmed: new Set(), shown: new Set(), ...more});

test('the span asked for holds every range given', () => {
    assert.equal(spanOf([null, null]), null);
    const grid = [at(0, 0, 1), at(0, 0, 40)];
    const notchfolk = [at(0, 0, 28), at(0, 0, 30)];
    assert.deepEqual(spanOf([grid, null]), grid);
    assert.deepEqual(spanOf([grid, notchfolk]), grid);
    // Notchfolk on next month while GNOME's grid shows this one: both, so neither loses its events.
    const next = [at(0, 0, 32), at(0, 0, 62)];
    assert.deepEqual(spanOf([grid, next]), [grid[0], next[1]]);
    // The same span again for the same ranges, so GNOME's source sees no change.
    assert.equal(spanOf([grid, notchfolk])[0].getTime(), spanOf([grid, notchfolk])[0].getTime());
});

test('Evolution\'s reminder id is read with or without its recurrence', () => {
    assert.deepEqual(parseReminderId(`work\nstandup\n${seconds(at(8, 45))}`),
        {calendar: 'work', uid: 'standup', rid: null, alarmMs: at(8, 45).getTime()});
    assert.deepEqual(parseReminderId(`work\nstandup\n20261029T090000\n${seconds(at(9, 0))}`),
        {calendar: 'work', uid: 'standup', rid: '20261029T090000', alarmMs: at(9, 0).getTime()});
    // No alarm instance: Evolution writes -1.
    assert.equal(parseReminderId('work\nstandup\n-1').alarmMs, null);
    for (const id of [undefined, '', 'work', 'work\nstandup', '\nstandup\n1', 'work\n\n1'])
        assert.equal(parseReminderId(id), null);
});

test('a reminder of an event whose alert is still to come is Notchfolk\'s', () => {
    const reminder = parseReminderId(`work\nstandup\n${seconds(at(8, 45))}`);
    assert.equal(standsInFor(reminder, [event(at(9, 0))], state()), true);
    // Another event, another calendar, an all-day one, or alerts off: the desktop's.
    assert.equal(standsInFor(reminder, [event(at(9, 0), {uid: 'review'})], state()), false);
    assert.equal(standsInFor(parseReminderId(`home\nstandup\n${seconds(at(8, 45))}`), [event(at(9, 0))], state()), false);
    assert.equal(standsInFor(reminder, [event(at(0, 0), {allDay: true})], state()), false);
    assert.equal(standsInFor(reminder, [event(at(9, 0))], state({leadMs: 0})), false);
    assert.equal(standsInFor(null, [event(at(9, 0))], state()), false);
});

test('an earlier heads-up stays the desktop\'s', () => {
    // An hour before, with a 5 minute lead: not about when Notchfolk's alert goes.
    const hour = parseReminderId(`work\nstandup\n${seconds(at(8, 0))}`);
    assert.equal(standsInFor(hour, [event(at(9, 0))], state({now: at(8, 0).getTime()})), false);
    // Seen only later (Notchfolk started after it came): still an hour before by its own time.
    assert.equal(standsInFor(hour, [event(at(9, 0))], state()), false);
});

test('an event Notchfolk never alerted keeps its reminder', () => {
    // Logged in during the meeting: begun before Notchfolk looked, so no alert of Notchfolk's.
    const late = parseReminderId(`work\nstandup\n${seconds(at(8, 45))}`);
    const begun = state({now: at(9, 5).getTime()});
    assert.equal(standsInFor(late, [event(at(9, 0))], begun), false);
    // Alarmed but never on screen (Do Not Disturb then, or cleared at a lock): the desktop's reminder stays.
    const startsSoon = event(at(9, 0));
    const alarmed = new Set([occurrenceKey(startsSoon)]);
    const reminder = parseReminderId(`work\nstandup\n${seconds(at(8, 56))}`);
    assert.equal(standsInFor(reminder, [startsSoon], state({now: at(8, 56).getTime(), alarmed})), false);
    // On screen: one at the start is Notchfolk's too, but not one long after it.
    const shown = new Set(alarmed);
    const atStart = parseReminderId(`work\nstandup\n${seconds(at(9, 0))}`);
    assert.equal(standsInFor(atStart, [startsSoon], state({now: at(9, 0).getTime(), alarmed, shown})), true);
    const after = parseReminderId(`work\nstandup\n${seconds(new Date(at(9, 0).getTime() + REMINDER_LATE_MS))}`);
    assert.equal(standsInFor(after, [startsSoon], state({now: at(9, 15).getTime(), alarmed, shown})), false);
});

test('a recurring event\'s reminder is matched to its own occurrence', () => {
    const today = event(at(9, 0), {rid: '20261028T090000'});
    const tomorrow = event(at(9, 0, 29), {rid: '20261029T090000'});
    // "A day before" tomorrow's, coming as today's starts: not today's to take.
    const dayBefore = parseReminderId(`work\nstandup\n20261029T090000\n${seconds(at(9, 0))}`);
    const now = state({now: at(9, 0).getTime() - MINUTE});
    assert.equal(standsInFor(dayBefore, [today, tomorrow], now), false);
    // Today's own: Notchfolk's.
    const own = parseReminderId(`work\nstandup\n20261028T090000\n${seconds(at(8, 45))}`);
    assert.equal(standsInFor(own, [today, tomorrow], state()), true);
    // Without a recurrence line, the event as a whole.
    const whole = parseReminderId(`work\nstandup\n${seconds(at(8, 45))}`);
    assert.equal(standsInFor(whole, [today, tomorrow], state()), true);
});

test('the Time form starts at now and ends at the next whole hour, within the day', () => {
    assert.deepEqual(suggestedTimes(new Date(2026, 11, 14, 0, 26)), {start: '00:26', end: '01:00'});
    assert.deepEqual(suggestedTimes(new Date(2026, 11, 14, 13, 0)), {start: '13:00', end: '14:00'});
    assert.deepEqual(suggestedTimes(new Date(2026, 11, 14, 21, 37)), {start: '21:37', end: '22:00'});
    assert.deepEqual(suggestedTimes(new Date(2026, 11, 14, 23, 0)), {start: '23:00', end: '23:59'});
    assert.deepEqual(suggestedTimes(new Date(2026, 11, 14, 23, 30)), {start: '23:30', end: '23:59'});
    // No minute after 23:59 in the day: no end.
    assert.deepEqual(suggestedTimes(new Date(2026, 11, 14, 23, 59)), {start: '23:59', end: ''});
});

test('a start gets the next whole hour as its end', () => {
    assert.equal(nextWholeHour(0), 60);
    assert.equal(nextWholeHour(9 * 60 + 15), 10 * 60);
    assert.equal(nextWholeHour(10 * 60), 11 * 60);
    assert.equal(nextWholeHour(23 * 60 + 58), 23 * 60 + 59);
    assert.equal(nextWholeHour(23 * 60 + 59), null);
});

test('Home and the Calendar share local day keys and midnight arithmetic', () => {
    const late = new Date(2026, 9, 28, 23, 45, 12);
    const midnight = startOfDay(late);
    assert.equal(dayKey(midnight), '2026-10-28');
    assert.deepEqual([midnight.getHours(), midnight.getMinutes(), midnight.getSeconds(), midnight.getMilliseconds()], [0, 0, 0, 0]);
    assert.equal(dayKey(addDays(midnight, 1)), '2026-10-29');
    assert.equal(dayKey(addDays(new Date(2028, 1, 28), 1)), '2028-02-29');
    assert.equal(dayKey(addDays(new Date(2026, 11, 31), 1)), '2027-01-01');
});

test('Home requests the current month and alert days, including across a year boundary', () => {
    assert.deepEqual(homeCalendarRange(new Date(2026, 9, 28, 8, 45)),
        [new Date(2026, 9, 1), new Date(2026, 10, 1)]);
    assert.deepEqual(homeCalendarRange(new Date(2026, 11, 31, 23, 45)),
        [new Date(2026, 11, 1), new Date(2027, 0, 2)]);
    // The full page's browsed month is not an input and cannot widen this range.
    assert.deepEqual(homeCalendarRange(new Date(2026, 0, 1)),
        [new Date(2026, 0, 1), new Date(2026, 1, 1)]);
});

test('adding days follows the date through daylight saving changes, not a fixed 24 hours', () => {
    const zone = process.env.TZ;
    process.env.TZ = 'America/New_York';
    try {
        const springStart = startOfDay(new Date(2026, 2, 7, 12));
        const spring = addDays(springStart, 2);
        assert.equal(dayKey(spring), '2026-03-09');
        assert.equal(spring.getHours(), 0);
        assert.equal((spring.getTime() - springStart.getTime()) / 3600000, 47);

        const fallStart = startOfDay(new Date(2026, 9, 31, 12));
        const fall = addDays(fallStart, 2);
        assert.equal(dayKey(fall), '2026-11-02');
        assert.equal(fall.getHours(), 0);
        assert.equal((fall.getTime() - fallStart.getTime()) / 3600000, 49);
    } finally {
        if (zone === undefined)
            delete process.env.TZ;
        else
            process.env.TZ = zone;
    }
});

test('busy days include every touched day in the month from both event sources', () => {
    const month = new Date(2026, 9, 1);
    let asked;
    const busy = busyDays(month, (begin, end) => {
        asked = [begin, end];
        return [
            {date: new Date(2026, 9, 27, 12), end: new Date(2026, 9, 29)},
            {date: new Date(2026, 8, 30), end: new Date(2026, 9, 2)},
            {date: new Date(2026, 9, 31, 12), end: new Date(2026, 10, 2)},
            {date: new Date(2026, 10, 1), end: new Date(2026, 10, 2)},
        ];
    }, [{date: '2026-10-05'}, {date: '2026-10-28'}, {date: '2026-11-01'}]);
    assert.deepEqual(asked, [month, new Date(2026, 10, 1)]);
    assert.deepEqual([...busy].sort((a, b) => a - b), [1, 5, 27, 28, 31]);
});

test('busy days walk across a daylight saving boundary by local date', () => {
    const zone = process.env.TZ;
    process.env.TZ = 'America/New_York';
    try {
        const busy = busyDays(new Date(2026, 2, 1), () => [
            {date: new Date(2026, 2, 7, 12), end: new Date(2026, 2, 9, 12)},
        ], []);
        assert.deepEqual([...busy].sort((a, b) => a - b), [7, 8, 9]);
    } finally {
        if (zone === undefined)
            delete process.env.TZ;
        else
            process.env.TZ = zone;
    }
});

test('an event row says how long it lasts, and the next one how soon it starts', () => {
    assert.equal(EVENTS_AT_ONCE, 4);
    assert.equal(durationText(at(9), at(9, 15)), '15 min');
    assert.equal(durationText(at(9), at(10)), '1 h');
    assert.equal(durationText(at(10), at(11, 30)), '1 h 30 min');
    assert.equal(durationText(at(10), null), '');
    assert.equal(durationText(at(10), at(10)), '');
    assert.equal(untilText(at(14), at(13, 20)), 'in 40 min');
    assert.equal(untilText(at(14), at(13, 59, 30)), 'in 1 min');
    assert.equal(untilText(at(14), at(13)), 'in 1 h');
    assert.equal(untilText(at(18, 30), at(13, 20)), 'in 5 h');
});

test('the line at the time it is now comes after what began; the first event still to start is the next', () => {
    const day = [
        {allDay: true, start: at(0)},
        {start: at(9), end: at(9, 15)},
        {start: at(12), end: at(13, 30)},
        {start: at(13)},
        {start: at(15, 30), end: at(16)},
        {start: at(18)},
    ];
    assert.deepEqual(agendaMarks(day, at(13, 20)), {states: ['', 'over', 'now', 'over', 'next', ''], line: 4});
    assert.deepEqual(agendaMarks(day, at(8)), {states: ['', 'next', '', '', '', ''], line: 1});
    assert.deepEqual(agendaMarks(day, at(23)), {states: ['', 'over', 'over', 'over', 'over', 'over'], line: 6});
    assert.deepEqual(agendaMarks([{start: at(9), end: at(10)}], at(9)), {states: ['now'], line: 1});
    assert.deepEqual(agendaMarks([], at(9)), {states: [], line: null});
});

test('rows out of sight are counted under the list: those below, at its end those above', () => {
    const tops = [0, 30, 60, 90, 120, 150], bottoms = [27, 57, 87, 117, 147, 177];
    assert.deepEqual(hiddenRows(tops, bottoms, 0, 117), {above: 0, below: 2});
    assert.deepEqual(hiddenRows(tops, bottoms, 30, 147), {above: 1, below: 1});
    assert.deepEqual(hiddenRows(tops, bottoms, 60, 177), {above: 2, below: 0});
    assert.deepEqual(hiddenRows(tops, bottoms, 10, 100), {above: 1, below: 3});
    assert.equal(hiddenText({above: 0, below: 2}), '2 more · scroll');
    assert.equal(hiddenText({above: 1, below: 1}), '1 more · scroll');
    assert.equal(hiddenText({above: 2, below: 0}), '2 earlier · scroll up');
    assert.equal(hiddenText({above: 0, below: 0}), '');
});

test('an empty day says nothing for today or for the other selected day', () => {
    const today = new Date(2026, 9, 28);
    assert.equal(calendarRules.emptyText?.(today, today), 'Nothing for today');
    assert.equal(calendarRules.emptyText?.(new Date(2026, 9, 29), today), 'Nothing for this day');
});
