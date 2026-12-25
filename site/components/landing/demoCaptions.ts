// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import type {IslandState} from '../island/types';

// Caption under a demo mock, derived from the island's live state so it
// always describes the page actually showing (or the closed pill).
export function captionFor(state: IslandState): {title: string; text: string} {
  if (!state.open) {
    return {title: 'At rest.', text: 'Closed, a slim pill: the time, and what’s playing.'};
  }
  if (state.page === 'music' && state.media.mode === 'lyrics') {
    return {title: 'Synced lyrics.', text: 'The line being sung, in the cover’s colour.'};
  }
  switch (state.page) {
    case 'home':
      return {title: 'Home.', text: 'The time, your day and what’s playing, at a glance.'};
    case 'music':
      return {title: 'Music.', text: 'Any player, with cover art, controls and output.'};
    case 'terminal':
      return {title: 'Assistant.', text: 'Ask in the island; every command waits for Run.'};
    case 'devices':
      return {title: 'Devices.', text: 'Each Bluetooth device, with its battery.'};
    case 'notifications':
      return {title: 'Notifications.', text: 'A tidy list, with Reply and Do Not Disturb.'};
    case 'focus':
      return {title: 'Focus.', text: 'A Pomodoro timer that stays in the notch.'};
    case 'calendar':
      return {title: 'Calendar.', text: 'Your calendars and world clocks, one hover away.'};
    case 'call':
      return {title: 'Call.', text: 'Who’s calling, and for how long, in the notch.'};
    default: {
      const label = state.page.charAt(0).toUpperCase() + state.page.slice(1);
      return {title: `${label}.`, text: 'Live in the demo island above.'};
    }
  }
}
