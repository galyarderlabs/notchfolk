// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The clock's own rules — seconds, the top bar clock's text and its fit at the end of its side of the bar:
// `node --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {barClockDayFormat, barClockFits, barClockShowsTime, barClockText, clockSecondsShown}
    from '../../gnome-extension/src/clockRules.js';

test('seconds: Notchfolk\'s choice wins; As system asks GNOME\'s', () => {
    assert.equal(clockSecondsShown('show', false), true);
    assert.equal(clockSecondsShown('show', true), true);
    assert.equal(clockSecondsShown('hide', true), false);
    assert.equal(clockSecondsShown('hide', false), false);
    assert.equal(clockSecondsShown('system', true), true);
    assert.equal(clockSecondsShown('system', false), false);
    // Unasked, GNOME's own says no seconds.
    assert.equal(clockSecondsShown('system'), false);
});

test('the top bar clock shows the time except as a date alone', () => {
    assert.equal(barClockShowsTime('time'), true);
    assert.equal(barClockShowsTime('day'), true);
    assert.equal(barClockShowsTime('date'), true);
    assert.equal(barClockShowsTime('date-only'), false);
});

test('the day or date before the time, as a strftime format', () => {
    assert.equal(barClockDayFormat('time'), null);
    assert.equal(barClockDayFormat('day'), '%a');
    assert.equal(barClockDayFormat('date'), '%a %-d %b');
    assert.equal(barClockDayFormat('date-only'), '%a %-d %b');
});

test('the top bar clock\'s text: time, day and time, date and time, or the date alone', () => {
    assert.equal(barClockText('time', {time: '20:40'}), '20:40');
    assert.equal(barClockText('time', {time: '8:40', meridiem: 'PM'}), '8:40 PM');
    assert.equal(barClockText('day', {day: 'Wed', time: '20:40'}), 'Wed  20:40');
    assert.equal(barClockText('date', {day: 'Wed 18 Nov', time: '20:40'}), 'Wed 18 Nov  20:40');
    // The date alone: the time left out, the island's own clock having it.
    assert.equal(barClockText('date-only', {day: 'Wed 18 Nov', time: '20:40'}), 'Wed 18 Nov');
    // A 12-hour clock's AM or PM follows the time, beside the day or date too.
    assert.equal(barClockText('day', {day: 'Wed', time: '8:40', meridiem: 'PM'}), 'Wed  8:40 PM');
    assert.equal(barClockText('date', {day: 'Wed 18 Nov', time: '8:40', meridiem: 'AM'}), 'Wed 18 Nov  8:40 AM');
});

test('a kept GNOME clock replaces the bar-clock role without enabling Notchfolk’s saved clock', async () => {
    const rules = await import('../../gnome-extension/src/clockRules.js');
    assert.equal(typeof rules.notchfolkBarClockWanted, 'function');
    assert.equal(typeof rules.barClockVisible, 'function');
    assert.equal(rules.notchfolkBarClockWanted({side: 'right', clockShown: false, keepGnomeClock: false}), true);
    assert.equal(rules.notchfolkBarClockWanted({side: 'right', clockShown: false, keepGnomeClock: true}), false);
    assert.equal(rules.notchfolkBarClockWanted({side: 'right', clockShown: true, keepGnomeClock: false}), false);
    assert.equal(rules.notchfolkBarClockWanted({side: 'off', clockShown: false, keepGnomeClock: false}), false);
    assert.equal(rules.barClockVisible({keepGnomeClock: true, gnomeClockShown: true, notchfolkClockShown: false}), true);
    assert.equal(rules.barClockVisible({keepGnomeClock: true, gnomeClockShown: false, notchfolkClockShown: true}), false);
    assert.equal(rules.barClockVisible({keepGnomeClock: false, gnomeClockShown: true, notchfolkClockShown: false}), false);
    assert.equal(rules.barClockVisible({keepGnomeClock: false, gnomeClockShown: false, notchfolkClockShown: true}), true);
});

test('a kept clock moves only from GNOME’s centre and restores or yields without stealing another placement', async () => {
    const rules = await import('../../gnome-extension/src/clockRules.js');
    assert.equal(typeof rules.keptClockAction, 'function');
    const centerBox = {}, rightBox = {}, leftBox = {};
    const home = {parent: centerBox, index: 1};
    assert.equal(rules.keptClockAction({keepGnomeClock: true, clockShown: false, parent: centerBox, centerBox, rightBox, home: null}), 'aside');
    assert.equal(rules.keptClockAction({keepGnomeClock: true, clockShown: false, parent: leftBox, centerBox, rightBox, home: null}), null);
    assert.equal(rules.keptClockAction({keepGnomeClock: true, clockShown: true, parent: centerBox, centerBox, rightBox, home: null}), null);
    assert.equal(rules.keptClockAction({keepGnomeClock: false, clockShown: false, parent: centerBox, centerBox, rightBox, home: null}), null);
    assert.equal(rules.keptClockAction({keepGnomeClock: false, clockShown: false, parent: rightBox, centerBox, rightBox, home}), 'home');
    assert.equal(rules.keptClockAction({keepGnomeClock: true, clockShown: true, parent: rightBox, centerBox, rightBox, home}), 'home');
    assert.equal(rules.keptClockAction({keepGnomeClock: true, clockShown: false, parent: rightBox, centerBox, rightBox, home}), null);
    assert.equal(rules.keptClockAction({keepGnomeClock: true, clockShown: false, parent: leftBox, centerBox, rightBox, home}), 'forget');
    assert.equal(rules.keptClockAction({keepGnomeClock: false, clockShown: false, parent: leftBox, centerBox, rightBox, home}), 'forget');
    assert.equal(rules.keptClockAction({keepGnomeClock: false, clockShown: false, parent: null, centerBox, rightBox, home}), null);
});

test('the bar clock fits only while its side has room beside the island', () => {
    // A 1920 px bar, a 200 px centre box, the island's 300 px footprint centred:
    // the room is min(1920 − 200, 1920 − 300) / 2 = 810 px.
    assert.equal(barClockFits({panelWidth: 1920, centreWidth: 200, reserved: 300, others: 700, own: 110}), true);
    assert.equal(barClockFits({panelWidth: 1920, centreWidth: 200, reserved: 300, others: 701, own: 110}), false);
    // A centre box wider than the island leaves less room: min(1920 − 1000, 1920 − 300) / 2 = 460 px.
    assert.equal(barClockFits({panelWidth: 1920, centreWidth: 1000, reserved: 300, others: 400, own: 60}), true);
    assert.equal(barClockFits({panelWidth: 1920, centreWidth: 1000, reserved: 300, others: 401, own: 60}), false);
    // No island measured yet (reserved 0): GNOME's half beside the centre alone, 860 px.
    assert.equal(barClockFits({panelWidth: 1920, centreWidth: 200, others: 800, own: 60}), true);
    assert.equal(barClockFits({panelWidth: 1920, centreWidth: 200, others: 801, own: 60}), false);
    // A centre box past the bar's width leaves no room at all: the clock stays hidden.
    assert.equal(barClockFits({panelWidth: 1000, centreWidth: 1200, others: 0, own: 10}), false);
});
