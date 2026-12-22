// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The clock's own rules: when seconds show, what the top bar's clock shows, and whether it fits at the end of its
// side of the bar. No GNOME imports, so these can be tested without a shell.

/** What the top bar's clock shows before the time, as a strftime format; null for none ('time'). 'date-only' is the
 * date with no time after it, the island's own clock having it. */
const BAR_CLOCK_DAY = {time: null, day: '%a', date: '%a %-d %b', 'date-only': '%a %-d %b'};

/** The strftime format for the day or date before the top bar clock's time (null: none); undefined for a choice the
 * schema does not have. */
export function barClockDayFormat(shows) {
    return BAR_CLOCK_DAY[shows];
}

/** Whether the top bar's clock shows the time itself: every choice but 'date-only', which shows the date alone. */
export function barClockShowsTime(shows) {
    return shows !== 'date-only';
}

/** The top bar clock's text for `shows`: the day or date (`day`, already formatted, '' for none) and the time with
 * its meridiem, joined by two spaces; 'date-only' leaves the time out. */
export function barClockText(shows, {day = '', time = '', meridiem = ''} = {}) {
    const clock = barClockShowsTime(shows) && time ? time + (meridiem ? ` ${meridiem}` : '') : '';
    return [day, clock].filter(Boolean).join('  ');
}

/** Whether Notchfolk's clock fits at the end of its side of the top bar, beside the side's other items (`others` px)
 * and itself (`own` px): the room is GNOME's half of the bar beside the centre box (`centreWidth` px), or what the
 * island's footprint (`reserved` px, centred on the display) leaves beside it, whichever is less. The clock is the
 * extra on its side: it shows only while that side has room for it, never pushing the other items (or itself) over
 * the island. Judged on the others' width alone, so it never flickers. */
export function barClockFits({panelWidth, centreWidth, reserved = 0, others = 0, own = 0}) {
    const room = Math.max(0, Math.min(panelWidth - centreWidth, panelWidth - Math.max(0, reserved))) / 2;
    return others + own <= room;
}

/** Whether the clocks show seconds: Notchfolk's Seconds setting (`clock-seconds`: 'system', 'show' or 'hide');
 * 'system' asks GNOME's own (`gnomeShows`, Settings → System → Date & Time → Seconds). */
export function clockSecondsShown(setting, gnomeShows = false) {
    if (setting === 'show' || setting === 'hide')
        return setting === 'show';
    return gnomeShows;
}

export function notchfolkBarClockWanted({side, clockShown, keepGnomeClock}) {
    return side !== 'off' && !clockShown && !keepGnomeClock;
}

export function barClockVisible({keepGnomeClock, gnomeClockShown, notchfolkClockShown}) {
    return keepGnomeClock ? Boolean(gnomeClockShown) : Boolean(notchfolkClockShown);
}

export function keptClockAction({keepGnomeClock, clockShown, parent, centerBox, rightBox, home}) {
    if (home && parent && parent !== rightBox)
        return 'forget';
    if (home && (!keepGnomeClock || clockShown))
        return parent === rightBox ? 'home' : null;
    if (!home && keepGnomeClock && !clockShown && parent && parent === centerBox)
        return 'aside';
    return null;
}
