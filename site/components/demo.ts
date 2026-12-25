// Things elsewhere on the page do on the demo island.

import type {StoreApi} from 'zustand';
import type {NotchfolkStore} from './island/store';

/** Scrolls up to the demo, then does `action` on its island. */
export function showOnDemo(api: StoreApi<NotchfolkStore>, action: (s: NotchfolkStore) => void) {
  document.getElementById('demo')?.scrollIntoView({behavior: 'smooth', block: 'start'});
  setTimeout(() => {
    const s = api.getState();
    if (s.presentation === 'voice')
      s.closeVoice();
    action(api.getState());
  }, 650);
}
