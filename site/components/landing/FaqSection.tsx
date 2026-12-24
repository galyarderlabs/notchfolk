// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {INSTALL_COMMAND} from '../../lib/release.server';
import {SectionHeading} from './SectionHeading';
import {FaqList, type FaqItem} from './FaqList';

const ITEMS: readonly FaqItem[] = [
  {
    id: 'L131',
    question: 'What is Notchfolk?',
    answer: (
      <p>
        A black notch at the top of your screen: a GNOME Shell extension in
        the centre of the top bar. At rest it shows the time and what is going
        on: a song, a timer or a call. Rest the pointer on it and it opens
        into pages for music, notifications, focus, reminders, the shelf, the
        calendar, your Bluetooth devices and AI usage.
      </p>
    ),
  },
  {
    id: 'L132',
    question: 'What can it show besides music?',
    answer: (
      <p>
        Calls, a focus timer, today’s calendar and reminders, weather with an
        hourly chart, CPU and battery vitals, a clipboard shelf, and your AI
        agents over MCP. Each one opens on the island, not in a window.
      </p>
    ),
  },
  {
    id: 'L133',
    question: 'Which computers does it work on?',
    answer: (
      <p>
        A 64-bit Intel or AMD PC with Linux and GNOME Shell 46 to 51: Ubuntu
        24.04 to 26.10, Fedora 40 to 45, Debian 13 and Arch, among others.
        Check GNOME’s with <code>gnome-shell --version</code>.
      </p>
    ),
  },
  {
    id: 'L134',
    question: 'How do I install it?',
    answer: (
      <p>
        Run <code>{INSTALL_COMMAND}</code> in a terminal as yourself (not with
        sudo), then log out and back in; each release also has a .deb, an .rpm
        and an Arch PKGBUILD.
      </p>
    ),
  },
  {
    id: 'L135',
    question: 'Is it free?',
    answer: (
      <p>
        Yes. Notchfolk is free and open source under the GPL-3.0-or-later
        licence. The code is on GitHub. If you would like to give something
        back, you can{' '}
        <a href="https://sociabuzz.com/galyarderlabs/tribe" data-landing-id="L136">
          buy me a coffee
        </a>.
      </p>
    ),
  },
  {
    id: 'L137',
    question: 'Which AI does the assistant use?',
    answer: (
      <p>
        The one you already use: Claude Code, Codex (GPT), Grok, opencode,
        Antigravity (Gemini) or Pi, signed in with your own account. Notchfolk
        finds whichever is installed, and one you install later too. Speech is
        recognised on your computer, in English or Indonesian.
      </p>
    ),
  },
  {
    id: 'L138',
    question: 'Will the assistant change things without asking?',
    answer: (
      <p>
        No. The AI only answers. Anything that changes your computer is a
        command you see in full, with what to know about it (your password, a
        script from the web, removing files), and it runs only when you press
        Run. Hidden folders like .ssh are never read.
      </p>
    ),
  },
  {
    id: 'L139',
    question: 'Does it send my data anywhere?',
    answer: (
      <p>
        There is no server and no telemetry. Your clipboard, reminders, events
        and chats stay in <code>~/.local/share/notchfolk</code>. It goes online
        only for lyrics and cover art, your AI plans’ usage, a daily check for
        a new version, the speech model (once), and the AI you picked.{' '}
        <a
          href="https://github.com/galyarderlabs/notchfolk/blob/main/SECURITY.md#what-leaves-your-computer"
          data-landing-id="L140"
        >
          The full list
        </a>.
      </p>
    ),
  },
  {
    id: 'L141',
    question: 'Will it slow my computer down?',
    answer: (
      <p>
        No. Its service uses about 11 MB of memory and no CPU while idle.
        Closed and idle, the island draws no frames at all.
      </p>
    ),
  },
  {
    id: 'L142',
    question: 'How do I update or remove it?',
    answer: (
      <p>
        Notchfolk tells you when a new version is out, and Settings → About
        updates it; your settings stay. To remove it, run{' '}
        <code>~/.local/bin/notchfolk-uninstall</code> rather than the
        Extensions app’s Remove button, so its service and hooks go too.
      </p>
    ),
  },
];

export function FaqSection() {
  return (
    <section className="lp-section" id="faq">
      <div className="lp-wrap">
        <div className="lp-faq-grid">
          <div className="lp-faq-side">
            <SectionHeading
              eyebrow="FAQ"
              title={<>Questions, <span className="lp-dim">answered.</span></>}
            />
            <p>
              Something else? Open an issue on{' '}
              <a href="https://github.com/galyarderlabs/notchfolk/issues" data-landing-id="L130">
                GitHub
              </a>.
            </p>
          </div>
          <FaqList items={ITEMS} />
        </div>
      </div>
    </section>
  );
}
