// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import Image from 'next/image';
import {useEffect, useRef, useState, useSyncExternalStore} from 'react';
import {createDemoContext} from '../../../docs/island/demo/runtime.js';
import {assetPath} from '../../lib/paths';
import {IslandFrame} from '../island/IslandFrame';
import {applyLanguage, type Lang} from './i18n';
import {AssistantSection, ClosingFooter, CraftSection, FaqSection, InstallSection, PagesSection} from './Sections';
import {Chip, REPO, SectionHeading, showLyrics, showPage, type ReleaseInfo} from './shared';

const NAV = [
  {label: 'Look', href: '#new', id: 'L003'},
  {label: 'Features', href: '#features', id: 'L004'},
  {label: 'Assistant', href: '#assistant', id: 'L005'},
  {label: 'Pages', href: '#pages', id: 'L006'},
  {label: 'Install', href: '#install', id: 'L007'},
  {label: 'Changelog', href: '/notchfolk/changelog/', id: 'L008'},
] as const;

const LOOK_CARDS = [
  {title: 'Clear glass', body: 'The island shows what’s behind it, softly blurred, and bends the light at its edge. White text stays sharp on any wallpaper.'},
  {title: 'A pill, if you like', body: 'Round all over, floating just below the top. Alerts grow down out of it. The notch stays the default.'},
  {title: 'A Large size', body: 'The open island 720 px wide and every page taller. More fits at once; the text keeps its size.'},
  {title: 'Your Bluetooth batteries', body: 'A Devices page with each connected device and its battery, and an alert when earbuds, a mouse or a keyboard runs low.'},
  {title: 'On every display', body: 'Each display shows the island and its alerts. Point at one, and the island comes to you.'},
  {title: 'A shortcut for every page', body: 'Give any page keys of its own. In the open island, Ctrl+Tab moves on and Ctrl+1 to 9 picks a page.'},
  {title: 'The date by the clock', body: '“Fri 6” before the time, if you want it. It steps aside for music, a call or the timer.'},
] as const;

const FEATURE_TABS = [
  {label: 'Music', id: 'L066', caption: 'Lyrics, in time. Any player. The island widens and takes the cover’s colour.'},
  {label: 'Alerts', id: 'L067', caption: 'Alerts that wait their turn instead of covering your work.'},
  {label: 'Calls', id: 'L068', caption: 'A demo call, labelled as one. On your desktop the real call sits here.'},
  {label: 'Your day', id: 'L071', caption: 'Calendar, reminders and the rest of your day, one hover away.'},
] as const;

export function Landing({release, installCommand}: {release: ReleaseInfo; installCommand: string}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [lang, setLang] = useState<Lang>('en');
  const [menuOpen, setMenuOpen] = useState(false);
  const [stars, setStars] = useState<number | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const [withNotch, setWithNotch] = useState(true);
  const [featureTab, setFeatureTab] = useState<string>('Music');

  const [heroCtx] = useState(() => createDemoContext({initialState: {page: 'music'}, assetUrl: assetPath}));
  const [lookCtx] = useState(() => createDemoContext({initialState: {page: 'home'}, assetUrl: assetPath}));
  const [featuresCtx] = useState(() => createDemoContext({initialState: {page: 'music'}, assetUrl: assetPath}));
  const [pagesCtx] = useState(() => createDemoContext({initialState: {page: 'music'}, assetUrl: assetPath}));
  const heroState = useSyncExternalStore(heroCtx.subscribe, heroCtx.getState, heroCtx.getState);
  const callActive = heroState.call.active;

  useEffect(() => {
    const stored = window.localStorage.getItem('notchfolk-lang');
    // One-time read of the persisted preference after hydration (SSR is EN).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (stored === 'id' || stored === 'en') setLang(stored);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'id' ? 'id' : 'en';
    const root = rootRef.current;
    if (!root) return;
    applyLanguage(root, lang);
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        observer.disconnect();
        applyLanguage(root, lang);
        observer.observe(root, {childList: true, subtree: true, characterData: true});
      });
    });
    observer.observe(root, {childList: true, subtree: true, characterData: true});
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [lang]);

  useEffect(() => {
    let alive = true;
    fetch('https://api.github.com/repos/galyarderlabs/notchfolk', {
      headers: {Accept: 'application/vnd.github+json'},
    })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: {stargazers_count?: number}) => {
        if (alive && typeof data.stargazers_count === 'number') setStars(data.stargazers_count);
      })
      .catch(() => { /* static Star label stays */ });
    return () => { alive = false; };
  }, []);

  const pickLang = (next: Lang) => {
    setLang(next);
    window.localStorage.setItem('notchfolk-lang', next);
  };

  const pickFeature = (label: string) => {
    setFeatureTab(label);
    if (label === 'Music') showLyrics(featuresCtx);
    else if (label === 'Alerts') showPage(featuresCtx, 'notifications');
    else if (label === 'Calls') {
      featuresCtx.dispatch({type: 'call/set-active', active: true, openPage: true});
    } else showPage(featuresCtx, 'home');
  };

  return (
    <div ref={rootRef} className="nf-landing">
      <header className="nf-header">
        <a href="/notchfolk/" className="nf-brand" data-landing-id="L002">
          <Image src={assetPath('icon.svg')} alt="" width={28} height={28} />
          <span>Notchfolk</span>
        </a>
        <nav className="nf-nav" aria-label="Notchfolk">
          {NAV.map(item => (
            <a key={item.id} href={item.href} data-landing-id={item.id}>{item.label}</a>
          ))}
        </nav>
        <div className="nf-header-actions">
          <div className="nf-lang" role="group" aria-label="Language / Bahasa">
            <button type="button" aria-pressed={lang === 'id'} onClick={() => pickLang('id')}>ID</button>
            <button type="button" aria-pressed={lang === 'en'} onClick={() => pickLang('en')}>EN</button>
          </div>
          <a className="nf-star" href={REPO} data-landing-id="L010">
            <span aria-hidden="true">★</span> Star{stars !== null ? ` · ${stars.toLocaleString('en-US')}` : ''}
          </a>
          <button type="button" className="nf-hamburger" aria-expanded={menuOpen}
            aria-controls="nf-mobile-nav" aria-label="Menu"
            onClick={() => setMenuOpen(value => !value)}>
            <span aria-hidden="true">☰</span>
          </button>
        </div>
        {menuOpen ? (
          <nav id="nf-mobile-nav" className="nf-mobile-nav" aria-label="Notchfolk mobile">
            {NAV.map(item => (
              <a key={item.id} href={item.href} onClick={() => setMenuOpen(false)}>{item.label}</a>
            ))}
          </nav>
        ) : null}
      </header>

      <main className="nf-main">
        <section id="demo" className="nf-hero">
          <p className="nf-kicker">
            <a href={release.url} data-landing-id="L017">Notchfolk 1.9.0 · 22 Dec 2026</a>
          </p>
          <h1>
            <span className="nf-h1-plain">The notch your desktop</span>{' '}
            <span className="nf-h1-turn">never had.</span>
          </h1>
          <p className="nf-hero-lede">
            Your music, calls and AI agents, alive at the top of your screen. Hover to see everything. Ask, and it gets it done.
          </p>
          <p className="nf-cta-row">
            <a className="nf-btn nf-btn-accent" href="#install" data-landing-id="L018">Get Notchfolk free</a>
            <a className="nf-btn" href="#features" data-landing-id="L020">See it in action</a>
          </p>
          <p className="nf-facts">
            <span>1.9.0</span><span>Linux</span><span>GNOME 46–51</span><span>Free and open source</span>
          </p>
          <p className="nf-muted">Works with the AI you already use.</p>

          <div id="hero-island" className="nf-frame-wrap" tabIndex={-1}>
            <IslandFrame context={heroCtx} label="Hero island" />
          </div>
          <p className="nf-muted">The real island, live in your browser. Tap it.</p>
          <div className="nf-chips" aria-label="Hero demo">
            <Chip landingId="L012" onClick={() => showPage(heroCtx, 'music')}>Music</Chip>
            <Chip landingId="L013" onClick={() => showLyrics(heroCtx)}>Lyrics</Chip>
            <Chip landingId="L014" onClick={() => showPage(heroCtx, 'focus')}>Focus</Chip>
            <Chip landingId="L016" onClick={() => showPage(heroCtx, 'notifications')}>Alerts</Chip>
            <Chip landingId="L026" onClick={() => heroCtx.dispatch({type: 'media/restore', openPage: true})}>Sing along</Chip>
            <Chip landingId="L027" onClick={() => {
              heroCtx.dispatch({type: 'calendar/today'});
              showPage(heroCtx, 'calendar');
            }}>Meeting</Chip>
            <Chip landingId="L041" active={callActive} onClick={() =>
              heroCtx.dispatch({type: 'call/set-active', active: !callActive, openPage: true})}>
              {callActive ? 'End demo call' : 'Start demo call'}
            </Chip>
            <Chip landingId="L043" onClick={() => showPage(heroCtx, 'focus')}>Start focus</Chip>
            <Chip landingId="L044" onClick={() => showPage(heroCtx, 'notifications')}>Do Not Disturb</Chip>
            <Chip landingId="L011" active={askOpen} onClick={() => setAskOpen(value => !value)}>Ask assistant</Chip>
          </div>
          {askOpen ? (
            <div className="nf-card nf-ask-fixture">
              <p className="nf-fixture-label">Illustrative fixture — no provider or desktop is connected</p>
              <p className="nf-quote">“Install VLC for me”</p>
              <p>This is a labelled local fixture. Nothing is sent to a provider and nothing runs on your desktop.</p>
            </div>
          ) : null}

          <div className="nf-terminal">
            <p className="nf-terminal-title">Terminal</p>
            <pre><code>{`$ ${installCommand}`}</code></pre>
            <p>Run this in your own terminal; this page does not install anything.</p>
          </div>
        </section>

        <section id="new" className="nf-section">
          <SectionHeading eyebrow="Look" title="Black or glass."
            lede="Notchfolk, made of glass. Your wallpaper shows through, and the edge catches the light. Every picture here is Notchfolk itself, on a real desktop." />
          <Image src={assetPath('images/glass.png')} alt="Notchfolk glass island over a wallpaper"
            width={1108} height={258} className="nf-wide-img" />
          <div id="look-island" className="nf-frame-wrap" tabIndex={-1}>
            <IslandFrame context={lookCtx} label="Look island" />
          </div>
          <div className="nf-chips" aria-label="Look demo">
            <Chip landingId="L054" onClick={() => lookCtx.dispatch({type: 'island/close'})}>At rest</Chip>
            <Chip landingId="L055" onClick={() => showLyrics(lookCtx)}>Lyrics</Chip>
            <Chip landingId="L057" onClick={() => showPage(lookCtx, 'devices')}>Devices</Chip>
            <Chip landingId="L058" onClick={() => showPage(lookCtx, 'notifications')}>Alerts</Chip>
          </div>
          <h3 className="nf-subhead">Make it yours</h3>
          <div className="nf-card-grid">
            {LOOK_CARDS.map(card => (
              <div key={card.title} className="nf-card"><h3>{card.title}</h3><p>{card.body}</p></div>
            ))}
          </div>
          <p><a href="/notchfolk/changelog/" data-landing-id="L059">Changelog</a></p>
        </section>

        <section id="why" className="nf-section">
          <SectionHeading eyebrow="Why Notchfolk" title="Everything that needs you, in one place."
            lede="No more pop-ups over your work. Notchfolk brings it all to the notch, where you already look." />
          <div className="nf-chips" role="group" aria-label="Comparison">
            <Chip landingId="L060" active={!withNotch} onClick={() => setWithNotch(false)}>Without Notchfolk</Chip>
            <Chip landingId="L061" active={withNotch} onClick={() => setWithNotch(true)}>With Notchfolk</Chip>
          </div>
          <ul className="nf-why-list">
            {(withNotch
              ? ['Alerts wait quietly at the top until you look.',
                 'Music, timer and calls share one glance.',
                 'Your agents report in where you already look.']
              : ['Pop-ups land on top of whatever you are doing.',
                 'Music hides in another window.',
                 'Agents finish and wait, unnoticed.']
            ).map(line => <li key={line}>{line}</li>)}
          </ul>
        </section>

        <section id="features" className="nf-section">
          <SectionHeading eyebrow="Features" title="Everything Notchfolk does, playing live."
            lede="This is the real island, not a video. Watch each part play, or click into it and try it yourself." />
          <div id="features-island" className="nf-frame-wrap" tabIndex={-1}>
            <IslandFrame context={featuresCtx} label="Features island" />
          </div>
          <div className="nf-chips" aria-label="Features demo">
            {FEATURE_TABS.map(tab => (
              <Chip key={tab.id} landingId={tab.id} active={featureTab === tab.label}
                onClick={() => pickFeature(tab.label)}>
                {tab.label}
              </Chip>
            ))}
          </div>
          <p className="nf-muted">
            {FEATURE_TABS.find(tab => tab.label === featureTab)?.caption}
          </p>
          <div className="nf-chips" aria-label="Transport">
            <button type="button" className="nf-chip" data-landing-id="L063" aria-label="Previous track"
              onClick={() => featuresCtx.dispatch({type: 'media/previous'})}>⏮</button>
            <button type="button" className="nf-chip" data-landing-id="L065" aria-label="Play or pause"
              onClick={() => featuresCtx.dispatch({type: 'media/play-pause'})}>⏯</button>
            <button type="button" className="nf-chip" data-landing-id="L064" aria-label="Next track"
              onClick={() => featuresCtx.dispatch({type: 'media/next'})}>⏭</button>
          </div>
        </section>

        <AssistantSection />
        <PagesSection ctx={pagesCtx} />
        <CraftSection />
        <InstallSection release={release} command={installCommand} />
        <FaqSection />
        <ClosingFooter release={release} stars={stars} />
      </main>
    </div>
  );
}
