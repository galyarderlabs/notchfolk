// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import Image from 'next/image';
import {useState, useSyncExternalStore} from 'react';
import {IslandFrame} from '../island/IslandFrame';
import {assetPath} from '../../lib/paths';
import {DEMO_ISLANDS} from './demoConfig';
import {useDemoContexts} from './useDemoContexts';
import {openIsland, showLyrics} from './islandActions';

const FRAME_ID = 'demo-hero';
const FIXTURE_NOTE = 'Illustrative fixture — no provider or desktop is connected';

const ALERTS = [
  {id: 'L028', label: 'Volume'},
  {id: 'L029', label: 'Brightness'},
  {id: 'L030', label: 'Caps Lock'},
  {id: 'L031', label: 'Charging'},
  {id: 'L032', label: 'Earbuds'},
  {id: 'L033', label: 'Low battery'},
  {id: 'L034', label: 'Offline'},
] as const;

const PROVIDERS = [
  {id: 'L045', label: 'Claude Code'},
  {id: 'L046', label: 'Codex'},
  {id: 'L047', label: 'Grok'},
  {id: 'L048', label: 'Antigravity'},
  {id: 'L049', label: 'opencode'},
  {id: 'L050', label: 'Pi'},
] as const;

function meetingDay(context: ReturnType<typeof useDemoContexts>[number]) {
  const monthMs = context.getState().calendar.monthMs;
  const date = new Date(monthMs);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-06`;
}

export function HeroDemo() {
  const configs = DEMO_ISLANDS.filter(config => config.section === 'hero');
  const [context] = useDemoContexts(configs);
  const [assistantOn, setAssistantOn] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [provider, setProvider] = useState<string>('Claude Code');
  const state = useSyncExternalStore(context.subscribe, context.getState, context.getState);
  const callActive = state.call.active;

  const openMeeting = () => {
    context.dispatch({type: 'calendar/select-day', day: meetingDay(context)});
    openIsland(context, FRAME_ID, 'calendar');
  };

  return (
    <div className="lp-demo">
      <p className="lp-try-label" data-landing-id="L001">
        TRY IT ON THE DEMO <span>scrolls to it</span>
      </p>
      <div className="lp-chip-row">
        <button
          type="button"
          className="lp-chip"
          data-landing-id="L011"
          aria-pressed={assistantOn}
          onClick={() => { setAssistantOn(true); openIsland(context, FRAME_ID, 'terminal'); }}
        >
          Assistant
        </button>
        <button type="button" className="lp-chip" data-landing-id="L012"
          onClick={() => openIsland(context, FRAME_ID, 'music')}>
          Music
        </button>
        <button type="button" className="lp-chip" data-landing-id="L013"
          onClick={() => showLyrics(context, FRAME_ID)}>
          Lyrics
        </button>
        <button type="button" className="lp-chip" data-landing-id="L014"
          onClick={() => openIsland(context, FRAME_ID, 'focus')}>
          Focus
        </button>
        <span className="lp-chip lp-chip-static" data-landing-id="L015">Agents</span>
        <button type="button" className="lp-chip" data-landing-id="L016"
          onClick={() => openIsland(context, FRAME_ID, 'notifications')}>
          Alerts
        </button>
      </div>
      {assistantOn ? <p className="lp-fixture-note">{FIXTURE_NOTE}. The assistant itself runs on your desktop, with the AI you already use.</p> : null}

      <div className="lp-desktop">
        <Image
          className="lp-desktop-bg"
          src={assetPath('shots/desktop-rest.webp')}
          alt="A Linux desktop with Notchfolk resting at the top of the screen"
          width={1600}
          height={900}
          priority
        />
        <div className="lp-desktop-shade" aria-hidden="true" />
        <div className="lp-topbar" aria-hidden="true">
          <div className="lp-topbar-dots"><i /><b /><b /></div>
          <span>18:39&nbsp;&nbsp;17/11</span>
          <span>60%</span>
        </div>
        <div className="lp-island-slot">
          <IslandFrame context={context} label="Hero island demo" frameId={FRAME_ID} />
        </div>
        <div className="lp-editor" aria-hidden="true">
          <p className="lp-editor-file">launch-plan.md · ~/Documents</p>
          <h3># launch plan</h3>
          <ul>
            <li>record the demo</li>
            <li>post it on x, threads, tiktok</li>
            <li>answer the first comments</li>
            <li>write the release notes</li>
          </ul>
        </div>
      </div>

      <p className="lp-caption">The real island, live in your browser. Rest your pointer on it.</p>

      <div className="lp-chip-row" style={{justifyContent: 'center'}}>
        <button type="button" className="lp-chip" data-landing-id="L022"
          onClick={() => openIsland(context, FRAME_ID, 'terminal')}>
          Ask the assistant
        </button>
        <button type="button" className="lp-chip" data-landing-id="L023"
          onClick={() => openIsland(context, FRAME_ID, 'terminal')}>
          Claude Code asks
        </button>
        <button type="button" className="lp-chip" data-landing-id="L026"
          onClick={() => showLyrics(context, FRAME_ID, true)}>
          Sing along
        </button>
        <button type="button" className="lp-chip" data-landing-id="L027" onClick={openMeeting}>
          Meeting in 5
        </button>
        <span className="lp-chip lp-chip-static" data-landing-id="L025">Plug in</span>
        <button
          type="button"
          className="lp-chip"
          data-landing-id="L024"
          aria-expanded={moreOpen}
          aria-controls="hero-more-panel"
          onClick={() => setMoreOpen(value => !value)}
        >
          More {moreOpen ? '⌃' : '⌄'}
        </button>
      </div>

      {moreOpen ? (
        <div className="lp-card lp-more-panel" id="hero-more-panel">
          <div>
            <p className="lp-group-label">Alerts</p>
            <div className="lp-chip-row">
              {ALERTS.map(alert => (
                <span key={alert.id} className="lp-chip lp-chip-static" data-landing-id={alert.id}>
                  {alert.label}
                </span>
              ))}
            </div>
            <p className="lp-fixture-note">{FIXTURE_NOTE}.</p>
          </div>
          <div>
            <p className="lp-group-label" data-landing-id="L035">Your day</p>
            <div className="lp-chip-row">
              <button type="button" className="lp-chip" data-landing-id="L037" onClick={openMeeting}>
                Meeting in 5 min
              </button>
              <button type="button" className="lp-chip" data-landing-id="L038"
                onClick={() => openIsland(context, FRAME_ID, 'notifications')}>
                Message
              </button>
              <span className="lp-chip lp-chip-static" data-landing-id="L039">Reminder</span>
              <span className="lp-chip lp-chip-static" data-landing-id="L040">Plan limit</span>
            </div>
            <p className="lp-group-label" data-landing-id="L036" style={{marginTop: 26}}>Going on</p>
            <div className="lp-chip-row">
              <button
                type="button"
                className="lp-chip"
                data-landing-id="L041"
                aria-pressed={callActive}
                onClick={() => {
                  context.dispatch({
                    type: 'call/set-active',
                    active: !callActive,
                    openPage: true,
                  });
                  openIsland(context, FRAME_ID);
                }}
              >
                {callActive ? 'End the call' : 'Start a call'}
              </button>
              <button type="button" className="lp-chip" data-landing-id="L043"
                onClick={() => openIsland(context, FRAME_ID, 'focus')}>
                Start focus
              </button>
              <button type="button" className="lp-chip" data-landing-id="L044"
                onClick={() => openIsland(context, FRAME_ID, 'notifications')}>
                Do Not Disturb
              </button>
            </div>
          </div>
          <div>
            <p className="lp-group-label">AI</p>
            <p style={{color: '#c7c7cc', fontSize: 15, margin: '0 0 12px'}}>
              Ask the assistant with
            </p>
            <div className="lp-chip-row">
              {PROVIDERS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className="lp-chip"
                  data-landing-id={item.id}
                  aria-pressed={provider === item.label}
                  onClick={() => { setProvider(item.label); openIsland(context, FRAME_ID, 'terminal'); }}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="lp-fixture-note">{FIXTURE_NOTE}.</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
