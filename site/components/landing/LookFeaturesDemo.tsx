// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import Image from 'next/image';
import {useSyncExternalStore} from 'react';
import {IslandFrame} from '../island/IslandFrame';
import {assetPath} from '../../lib/paths';
import {DEMO_ISLANDS} from './demoConfig';
import {useDemoContexts} from './useDemoContexts';
import {focusFrame, openIsland, showLyrics} from './islandActions';
import {captionFor} from './demoCaptions';
import {LookSection} from './LookSection';
import {WhySection} from './WhySection';
import {FeaturesSection} from './FeaturesSection';

const LOOK_FRAME = 'demo-look';
const FEATURES_FRAME = 'demo-features';

export function LookFeaturesDemo() {
  const lookConfigs = DEMO_ISLANDS.filter(config => config.section === 'look');
  const featuresConfigs = DEMO_ISLANDS.filter(config => config.section === 'features');
  const [look] = useDemoContexts(lookConfigs);
  const [features] = useDemoContexts(featuresConfigs);
  const lookState = useSyncExternalStore(look.subscribe, look.getState, look.getState);
  const lookCaption = captionFor(lookState);

  const lookChips = (
    <div className="lp-chip-row" style={{justifyContent: 'center', marginTop: 22}}>
      <button
        type="button"
        className="lp-chip"
        data-landing-id="L054"
        aria-pressed={!lookState.open}
        onClick={() => {
          look.dispatch({type: 'island/close'});
          focusFrame(LOOK_FRAME);
        }}
      >
        At rest
      </button>
      <button type="button" className="lp-chip" data-landing-id="L053"
        onClick={() => showLyrics(look, LOOK_FRAME)}>
        Lyrics
      </button>
      <button type="button" className="lp-chip" data-landing-id="L055"
        onClick={() => showLyrics(look, LOOK_FRAME, true)}>
        Sing along
      </button>
      <button type="button" className="lp-chip" data-landing-id="L057"
        onClick={() => openIsland(look, LOOK_FRAME, 'terminal')}>
        Assistant
      </button>
      <button type="button" className="lp-chip" data-landing-id="L058"
        onClick={() => openIsland(look, LOOK_FRAME, 'devices')}>
        Devices
      </button>
    </div>
  );

  const featuresDemo = (
    <>
      <div className="lp-desktop lp-why-desktop" style={{marginTop: 56}}>
        <div className="lp-topbar" aria-hidden="true">
          <div className="lp-topbar-dots"><i /><b /><b /></div>
          <span>09:41</span>
          <span>60%</span>
        </div>
        <div className="lp-island-slot">
          <IslandFrame context={features} label="Features island demo" frameId={FEATURES_FRAME} />
        </div>
        <Image
          src={assetPath('shots/pill-song.webp')}
          alt=""
          width={360}
          height={84}
          aria-hidden="true"
          style={{position: 'absolute', left: 28, bottom: 28, width: 220, borderRadius: 999, opacity: 0.92}}
        />
        <Image
          src={assetPath('shots/pill-message.webp')}
          alt=""
          width={360}
          height={84}
          aria-hidden="true"
          style={{position: 'absolute', right: 28, bottom: 96, width: 220, borderRadius: 999, opacity: 0.92}}
        />
        <Image
          src={assetPath('shots/pill-charging.webp')}
          alt=""
          width={360}
          height={84}
          aria-hidden="true"
          style={{position: 'absolute', right: 28, bottom: 28, width: 220, borderRadius: 999, opacity: 0.92}}
        />
      </div>
      <div className="lp-chip-row" style={{justifyContent: 'center', marginTop: 26}}>
        <button type="button" className="lp-chip" data-landing-id="L062"
          onClick={() => openIsland(features, FEATURES_FRAME, 'music')}>
          Music
        </button>
        <button type="button" className="lp-chip" data-landing-id="L063" aria-label="Previous track"
          onClick={() => { features.dispatch({type: 'media/previous'}); openIsland(features, FEATURES_FRAME, 'music'); }}>
          ⏮
        </button>
        <button type="button" className="lp-chip" data-landing-id="L065" aria-label="Play or pause"
          onClick={() => { features.dispatch({type: 'media/play-pause'}); openIsland(features, FEATURES_FRAME, 'music'); }}>
          ⏯
        </button>
        <button type="button" className="lp-chip" data-landing-id="L064" aria-label="Next track"
          onClick={() => { features.dispatch({type: 'media/next'}); openIsland(features, FEATURES_FRAME, 'music'); }}>
          ⏭
        </button>
        <button type="button" className="lp-chip" data-landing-id="L066"
          onClick={() => openIsland(features, FEATURES_FRAME, 'notifications')}>
          Alerts
        </button>
        <button type="button" className="lp-chip" data-landing-id="L067"
          onClick={() => openIsland(features, FEATURES_FRAME, 'call')}>
          Calls
        </button>
        <button type="button" className="lp-chip" data-landing-id="L068"
          onClick={() => openIsland(features, FEATURES_FRAME, 'terminal')}>
          Agents
        </button>
        <button type="button" className="lp-chip" data-landing-id="L071"
          onClick={() => openIsland(features, FEATURES_FRAME, 'calendar')}>
          Your day
        </button>
      </div>
      <p className="lp-fixture-note" style={{textAlign: 'center'}}>
        Illustrative fixture — no provider or desktop is connected.
      </p>
    </>
  );

  return (
    <>
      <LookSection
        island={<IslandFrame context={look} label="Look island demo" frameId={LOOK_FRAME} />}
        caption={<><b style={{color: '#fff'}}>{lookCaption.title}</b> {lookCaption.text}</>}
        chips={lookChips}
      />
      <WhySection />
      <FeaturesSection demo={featuresDemo} />
    </>
  );
}
