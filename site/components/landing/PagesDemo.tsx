// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import Image from 'next/image';
import {useSyncExternalStore} from 'react';
import {IslandFrame} from '../island/IslandFrame';
import {assetPath} from '../../lib/paths';
import {DEMO_ISLANDS} from './demoConfig';
import {useDemoContexts} from './useDemoContexts';
import {openIsland, showLyrics} from './islandActions';
import {captionFor} from './demoCaptions';
import {STATIC_PAGE_CARDS} from './PagesSection';

const FRAME_ID = 'demo-pages';

export function PagesDemo() {
  const configs = DEMO_ISLANDS.filter(config => config.section === 'pages');
  const [context] = useDemoContexts(configs);
  const state = useSyncExternalStore(context.subscribe, context.getState, context.getState);
  const caption = captionFor(state);

  return (
    <div className="lp-pages-preview">
      <div className="lp-desktop" style={{minHeight: 460}}>
        <Image
          className="lp-desktop-bg"
          src={assetPath('shots/desktop-rest.webp')}
          alt="The island open over a forest wallpaper"
          width={1600}
          height={900}
        />
        <div className="lp-desktop-shade" aria-hidden="true" />
        <div className="lp-topbar" aria-hidden="true">
          <div className="lp-topbar-dots"><i /><b /><b /></div>
          <span>Sat 7 Nov&nbsp;&nbsp;10:54</span>
          <span>60%</span>
        </div>
        <div className="lp-island-slot">
          <IslandFrame context={context} label="Pages island demo" frameId={FRAME_ID} />
        </div>
      </div>
      <div className="lp-pages-caption">
        <p><b>{caption.title}</b> {caption.text}</p>
        <button
          type="button"
          className="lp-chip"
          data-landing-id="L078"
          onClick={() => openIsland(context, FRAME_ID)}
        >
          Try it live <span aria-hidden="true">⌃</span>
        </button>
      </div>

      <div className="lp-pages-grid">
        <button type="button" className="lp-card lp-page-card" data-landing-id="L079"
          onClick={() => openIsland(context, FRAME_ID, 'music')}>
          <Image src={assetPath('shots/page-music.webp')} alt="The Music page" width={780} height={270} />
          <h3>Music</h3>
          <p>Any player, with cover art, controls and output.</p>
          <small>Spotify · YouTube · Any player</small>
        </button>
        <button type="button" className="lp-card lp-page-card" data-landing-id="L080"
          onClick={() => showLyrics(context, FRAME_ID)}>
          <Image src={assetPath('shots/page-lyrics.webp')} alt="Synced lyrics in the cover’s colour" width={780} height={270} />
          <h3>Synced lyrics</h3>
          <p>The line being sung, in the cover’s colour.</p>
          <small>LRCLIB · Cover colour</small>
        </button>
        {STATIC_PAGE_CARDS.assistant}
        <button type="button" className="lp-card lp-page-card" data-landing-id="L082"
          onClick={() => openIsland(context, FRAME_ID, 'notifications')}>
          <h3>Notifications</h3>
          <p>A tidy list, with Reply and Do Not Disturb.</p>
          <small>Reply · Do Not Disturb</small>
        </button>
        <button type="button" className="lp-card lp-page-card" data-landing-id="L083"
          onClick={() => openIsland(context, FRAME_ID, 'focus')}>
          <h3>Focus</h3>
          <p>A Pomodoro timer that stays in the notch.</p>
          <small>Pomodoro · Do Not Disturb</small>
        </button>
        {STATIC_PAGE_CARDS.reminders}
        <button type="button" className="lp-card lp-page-card" data-landing-id="L085"
          onClick={() => openIsland(context, FRAME_ID, 'calendar')}>
          <h3>Calendar</h3>
          <p>Your calendars and world clocks, one hover away.</p>
          <small>Super+V · World clocks</small>
        </button>
        {STATIC_PAGE_CARDS.clipboard}
        {STATIC_PAGE_CARDS.files}
        <button type="button" className="lp-card lp-page-card" data-landing-id="L088"
          onClick={() => openIsland(context, FRAME_ID, 'devices')}>
          <Image src={assetPath('shots/page-devices.webp')} alt="The Devices page with Bluetooth batteries" width={780} height={270} />
          <span className="lp-new-tag">New</span>
          <h3>Devices</h3>
          <p>Each Bluetooth device, with its battery.</p>
          <small>Low battery alerts</small>
        </button>
        {STATIC_PAGE_CARDS.usage}
        {STATIC_PAGE_CARDS.screenTime}
      </div>
    </div>
  );
}
