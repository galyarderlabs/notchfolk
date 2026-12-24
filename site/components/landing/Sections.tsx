// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import Image from 'next/image';
import {useEffect, useState} from 'react';
import {assetPath} from '../../lib/paths';
import type {IslandContext} from '../island/types';
import {IslandFrame} from '../island/IslandFrame';
import {
  CopyButton, Disclosure, REPO, SectionHeading, scrollToFrame, showLyrics, showPage,
  type ReleaseInfo,
} from './shared';

const ASSISTANT_STEPS = [
  {quote: '“Install VLC for me”', title: 'Ask for an app.',
   body: 'Notchfolk checks what’s installed, finds the package and shows you the exact command. Nothing runs until you press Run.'},
  {quote: '“Why is my laptop so slow?”', title: 'Ask why.',
   body: 'It looks for itself, the CPU and memory first, then the disk, and tells you what it found in plain words.'},
  {quote: '“Yes, clean them up”', title: 'Say yes.',
   body: 'The command is shown before it runs, and the island reports back: 12.4 GB freed.'},
  {quote: '“How much of my Claude limit is left?”', title: 'Ask about your AI.',
   body: 'It knows your plan: how much of this session and this week you’ve used, and when it resets.'},
  {quote: '“And the other thing?”', title: 'Pick up where you left off.',
   body: 'The whole conversation stays on the island, ready for the next question.'},
] as const;

export function AssistantSection() {
  return (
    <section id="assistant" className="nf-section">
      <SectionHeading eyebrow="Assistant" title="Ask in a sentence. It does the rest."
        lede="Press Super+I and ask, aloud or typed. It works it out step by step with the AI you already use, and asks before it changes anything." />
      <p className="nf-fixture-label">Illustrative fixture — no provider or desktop is connected</p>
      <ol className="nf-steps">
        {ASSISTANT_STEPS.map((step, index) => (
          <li key={step.title} className="nf-card">
            <span className="nf-step-num" aria-hidden="true">{index + 1}</span>
            <p className="nf-quote">{step.quote}</p>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

type PageCard = {
  title: string;
  body: string;
  page: string;
  image?: string;
  landingId: string;
  lyrics?: boolean;
};

const PAGE_CARDS: PageCard[] = [
  {title: 'Music', body: 'Any player, with cover art, controls and output.', page: 'music', image: 'images/music.png', landingId: 'L079'},
  {title: 'Synced lyrics', body: 'The line being sung, in the cover’s colour.', page: 'music', image: 'images/lyrics.png', landingId: 'L080', lyrics: true},
  {title: 'Notifications', body: 'A tidy list, with Reply and Do Not Disturb.', page: 'notifications', image: 'images/notifications.png', landingId: 'L082'},
  {title: 'Focus', body: 'A Pomodoro timer that stays in the notch.', page: 'focus', landingId: 'L083'},
  {title: 'Calendar', body: 'Your calendars and world clocks, at a glance.', page: 'calendar', image: 'images/calendar.png', landingId: 'L085'},
  {title: 'Clipboard', body: 'Everything you copied, searchable and pinned.', page: 'shelf', landingId: 'L086'},
  {title: 'Shelf', body: 'A read-only shelf for the things you keep close.', page: 'shelf', landingId: 'L087'},
  {title: 'Devices', body: 'Each Bluetooth device, with its battery.', page: 'devices', image: 'images/devices.png', landingId: 'L088'},
  {title: 'AI usage', body: 'Your AI plans’ limits at a glance, in your order.', page: 'usage', image: 'images/usage.png', landingId: 'L089'},
  {title: 'Screen time', body: 'Where your time goes. Stays on your computer.', page: 'apps', image: 'images/apps.png', landingId: 'L090'},
  {title: 'Reminders', body: 'A plain list. Tick it off, it’s gone.', page: 'reminders', landingId: 'L084'},
];

export function PagesSection({ctx}: {ctx: IslandContext}) {
  const [selected, setSelected] = useState<PageCard>(PAGE_CARDS[0]);
  const pick = (card: PageCard) => {
    setSelected(card);
    if (card.lyrics) showLyrics(ctx);
    else showPage(ctx, card.page);
  };
  return (
    <section id="pages" className="nf-section">
      <SectionHeading eyebrow="Every page" title="Every page, one hover away."
        lede="Turn on the ones you need, and the island fits what’s left. Pick one to see it." />
      <div id="pages-island" className="nf-frame-wrap" tabIndex={-1}>
        <IslandFrame context={ctx} label="Pages island" />
      </div>
      <p className="nf-pages-live">
        <button type="button" className="nf-chip nf-chip-accent" data-landing-id="L078"
          onClick={() => { pick(selected); scrollToFrame('pages-island'); }}>
          Try it live
        </button>
      </p>
      <ul className="nf-page-grid">
        {PAGE_CARDS.map(card => (
          <li key={card.title}>
            <button type="button" className="nf-page-card" data-landing-id={card.landingId}
              aria-pressed={selected.title === card.title} onClick={() => pick(card)}>
              {card.image ? (
                <Image src={assetPath(card.image)} alt="" width={983} height={216} className="nf-page-img" />
              ) : null}
              <span className="nf-page-title">{card.title}</span>
              <span className="nf-page-body">{card.body}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Commit = {sha: string; subject: string; date: string; url: string};

const FALLBACK_COMMITS: Commit[] = [
  {sha: '0d296fa', subject: 'docs(site): plan landing parity', date: '2026-12-23', url: `${REPO}/commits/main`},
  {sha: '23b08d2', subject: 'docs(site): record island browser verification', date: '2026-12-23', url: `${REPO}/commits/main`},
  {sha: '68ee09b', subject: 'fix(site): focus custom timer work field', date: '2026-12-23', url: `${REPO}/commits/main`},
  {sha: '3994029', subject: 'fix(site): contain camera demo placeholder', date: '2026-12-23', url: `${REPO}/commits/main`},
];

function CommitCard() {
  const [commits, setCommits] = useState<Commit[]>(FALLBACK_COMMITS);
  useEffect(() => {
    let alive = true;
    fetch('https://api.github.com/repos/galyarderlabs/notchfolk/commits?per_page=4', {
      headers: {Accept: 'application/vnd.github+json'},
    })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: Array<{sha: string; html_url: string; commit: {message: string; author: {date: string}}}>) => {
        if (!alive || !Array.isArray(data) || data.length === 0) return;
        setCommits(data.slice(0, 4).map(item => ({
          sha: item.sha.slice(0, 7),
          subject: item.commit.message.split('\n')[0],
          date: item.commit.author.date.slice(0, 10),
          url: item.html_url,
        })));
      })
      .catch(() => { /* static fallback stays */ });
    return () => { alive = false; };
  }, []);
  return (
    <div className="nf-card nf-commits">
      <p className="nf-eyebrow">Fresh from the repo</p>
      <h3>Latest commits</h3>
      <p className="nf-muted">Live from GitHub when your browser can reach it; the list below is the fallback.</p>
      <ul>
        {commits.map(commit => (
          <li key={commit.sha}>
            <span className="nf-commit-dot" aria-hidden="true" />
            <a href={commit.url} className="nf-commit-subject">{commit.subject}</a>
            <time dateTime={commit.date}>{commit.date}</time>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CraftSection() {
  return (
    <section id="craft" className="nf-section">
      <SectionHeading eyebrow="Built right" title="Light enough to forget it’s there." />
      <div className="nf-metrics">
        <div className="nf-metric"><strong>11 MB</strong><span>memory on Linux</span></div>
        <div className="nf-metric"><strong>0%</strong><span>CPU when idle</span></div>
        <div className="nf-metric"><strong>0</strong><span>frames dropped by Notchfolk</span></div>
      </div>
      <p className="nf-muted">Measured with Notchfolk 1.8.0 on Linux</p>
      <div className="nf-card-grid">
        <div className="nf-card"><h3>Private</h3><p>No server, no telemetry. Your data stays on your computer.</p></div>
        <div className="nf-card"><h3>In your control</h3><p>Nothing changes your computer until you press Run.</p></div>
        <div className="nf-card"><h3>Open source</h3><p>GPL-3.0-or-later. Every line on GitHub, updated almost daily.</p></div>
      </div>
      <CommitCard />
    </section>
  );
}

export function InstallSection({release, command}: {release: ReleaseInfo; command: string}) {
  return (
    <section id="install" className="nf-section">
      <SectionHeading eyebrow="Get Notchfolk" title="Up and running in a minute."
        lede="On Linux with GNOME Shell 46 to 51, 64-bit Intel or AMD." />
      <p className="nf-platform-label" data-landing-id="L123">Linux · GNOME 46–51</p>
      <ol className="nf-steps nf-steps-wide">
        <li className="nf-card">
          <span className="nf-step-num" aria-hidden="true">1</span>
          <h3>Run one command</h3>
          <p>No root, no compiler, nothing to clone.</p>
          <div className="nf-command">
            <code>{command}</code>
            <CopyButton landingId="L125" command={command} />
          </div>
          <p className="nf-muted">Run this in your own terminal; this page does not install anything.</p>
        </li>
        <li className="nf-card">
          <span className="nf-step-num" aria-hidden="true">2</span>
          <h3>Log out and back in</h3>
          <p>GNOME loads new extensions at login.</p>
        </li>
        <li className="nf-card">
          <span className="nf-step-num" aria-hidden="true">3</span>
          <h3>Look up</h3>
          <p>Hover the clock. Super+I to ask, Super+V for your calendar.</p>
        </li>
      </ol>
      <ul className="nf-downloads">
        <li><a href={release.deb} data-landing-id="L126">.deb · Ubuntu, Debian</a></li>
        <li><a href={release.rpm} data-landing-id="L127">.rpm · Fedora</a></li>
        <li><a href={release.tarball}>Tarball · any Linux</a></li>
        <li>
          <a href={`${REPO}/tree/main/packaging/aur`} data-landing-id="L128">packaging/aur</a>
          <span className="nf-muted"> — not published to AUR</span>
        </li>
        <li><a href={`${REPO}/blob/main/docs/install.md`} data-landing-id="L129">Installation guide</a></li>
      </ul>
    </section>
  );
}

const FAQ: Array<{id: string; q: string; a: string}> = [
  {id: 'L131', q: 'What is Notchfolk?',
   a: 'A black notch at the top of your screen: a GNOME Shell extension in the centre of the top bar on Linux. At rest it shows the time and what is going on: a song, a timer, a call. Rest the pointer on it and it opens into pages for music, notifications, your calendar and your AI agents.'},
  {id: 'L132', q: 'What can it show besides music?',
   a: 'Calls, a focus timer, today’s calendar and reminders, weather with an hourly chart, CPU and battery vitals, a clipboard shelf, and your AI agents over MCP. Each one opens on the island, not in a window.'},
  {id: 'L133', q: 'Which computers does it work on?',
   a: 'A 64-bit Intel or AMD PC with Linux and GNOME Shell 46 to 51: Ubuntu, Fedora, Debian and Arch, among others. Check yours with gnome-shell --version.'},
  {id: 'L134', q: 'How do I install it?',
   a: 'Run the one command above in a terminal as yourself, not with sudo, then log out and back in. Or grab the .deb or .rpm from the 1.9.0 release.'},
  {id: 'L135', q: 'Is it free?',
   a: 'Yes. Notchfolk is free and open source under the GPL-3.0-or-later licence. The code is on GitHub. If you would like to give something back, you can buy me a coffee.'},
  {id: 'L137', q: 'Which AI does the assistant use?',
   a: 'The one you already use: Claude Code, Codex, Grok, opencode, Antigravity or Pi, signed in with your own account. Notchfolk finds whichever is installed, and one you install later too.'},
  {id: 'L138', q: 'Will the assistant change things without asking?',
   a: 'No. The AI only answers. Anything that changes your computer is a command you see in full, and it runs only when you press Run. Hidden folders like .ssh are never read.'},
  {id: 'L139', q: 'Does it send my data anywhere?',
   a: 'There is no server and no telemetry. Your clipboard, reminders, events and chats stay on your computer. It goes online only for lyrics and cover art, your AI plans’ usage, a daily check for a new version, and the AI you picked.'},
  {id: 'L141', q: 'Will it slow my computer down?',
   a: 'No. Measured with Notchfolk 1.8.0 on Linux, its service used about 11 MB of memory and no CPU while idle. Closed and idle, the island draws no frames at all.'},
  {id: 'L142', q: 'How do I update or remove it?',
   a: 'Notchfolk tells you when a new version is out, and Settings → About updates it; your settings stay. To remove it on Linux, run ~/.local/bin/notchfolk-uninstall so its service and hooks go too.'},
];

export function FaqSection() {
  return (
    <section id="faq" className="nf-section">
      <SectionHeading eyebrow="FAQ" title="Questions, answered." />
      <p className="nf-muted">
        Something else? Open an issue on GitHub.{' '}
        <a href={`${REPO}/issues`} data-landing-id="L130">galyarderlabs/notchfolk</a>
      </p>
      <div className="nf-faq">
        {FAQ.map(item => (
          <Disclosure key={item.id} landingId={item.id} label={item.q} heading>
            <p>{item.a}</p>
          </Disclosure>
        ))}
      </div>
    </section>
  );
}

export function ClosingFooter({release, stars}: {release: ReleaseInfo; stars: number | null}) {
  return (
    <>
      <section className="nf-closing">
        <h2 id="closing-title">Look up.</h2>
        <p>The best seat on your screen has been holding a clock. Give it something to do.</p>
        <p className="nf-cta-row">
          <a className="nf-btn nf-btn-accent" href="#install" data-landing-id="L143">Get Notchfolk free</a>
          <a className="nf-btn" href={REPO} data-landing-id="L144">
            Star on GitHub{stars !== null ? ` · ${stars.toLocaleString('en-US')}` : ''}
          </a>
        </p>
      </section>
      <footer className="nf-footer">
        <div className="nf-footer-brand">
          <a href="/notchfolk/" data-landing-id="L145" className="nf-brand">
            <Image src={assetPath('icon.svg')} alt="" width={28} height={28} />
            <span>Notchfolk</span>
          </a>
          <p>The notch your desktop never had, on Linux with GNOME. Free and open source.</p>
          <p>
            <a href={release.url} data-landing-id="L146">v1.9.0 · 22 Dec 2026</a>
          </p>
          <p><a href={REPO} data-landing-id="L147">galyarderlabs/notchfolk</a></p>
          <p><a href="https://sociabuzz.com/galyarderlabs/tribe" data-landing-id="L148">Buy me a coffee</a></p>
        </div>
        <nav aria-label="Product">
          <h3>Product</h3>
          <a href="#demo" data-landing-id="L149">Live demo</a>
          <a href="#new" data-landing-id="L150">What’s new</a>
          <a href="#features" data-landing-id="L151">Features</a>
          <a href="#assistant" data-landing-id="L152">Assistant</a>
          <a href="#pages" data-landing-id="L153">Pages</a>
          <a href="#install" data-landing-id="L154">Install</a>
        </nav>
        <nav aria-label="Resources">
          <h3>Resources</h3>
          <a href={`${REPO}/blob/main/docs/install.md`} data-landing-id="L155">Installation guide</a>
          <a href={`${REPO}/releases`} data-landing-id="L156">Releases</a>
          <a href="/notchfolk/changelog/" data-landing-id="L157">Changelog</a>
          <a href={`${REPO}/blob/main/SECURITY.md`} data-landing-id="L158">Privacy</a>
          <a href={`${REPO}/blob/main/docs/dbus-api.md`} data-landing-id="L159">D-Bus API</a>
        </nav>
        <nav aria-label="Project">
          <h3>Project</h3>
          <a href={REPO} data-landing-id="L160">Source code</a>
          <a href={`${REPO}/issues`} data-landing-id="L161">Report an issue</a>
          <a href={`${REPO}/blob/main/CONTRIBUTING.md`} data-landing-id="L162">Contributing</a>
          <a href={`${REPO}/blob/main/SECURITY.md`} data-landing-id="L163">Security</a>
        </nav>
        <p className="nf-footer-legal">© 2026 Galyarder Labs · GPL-3.0-or-later</p>
      </footer>
    </>
  );
}
