// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {SectionHeading} from './SectionHeading';

const STEPS = [
  {
    quote: '“Install VLC for me”',
    title: 'Ask for an app.',
    body: 'Notchfolk checks what’s installed, finds the package and shows you the exact command. Nothing runs until you press Run.',
  },
  {
    quote: '“Why is my laptop so slow?”',
    title: 'Ask why.',
    body: 'It looks for itself, the CPU and memory first, then the disk, and tells you what it found in plain words.',
  },
  {
    quote: '“Yes, clean them up”',
    title: 'Say yes.',
    body: 'The command is shown before it runs, and the island reports back: 12.4 GB freed.',
  },
  {
    quote: '“How much of my Claude limit is left?”',
    title: 'Ask about your AI.',
    body: 'It knows your plan: how much of this session and this week you’ve used, and when it resets.',
  },
  {
    quote: null,
    title: 'Pick up where you left off.',
    body: 'The whole conversation stays on the island, ready for the next question.',
  },
] as const;

export function AssistantSection() {
  return (
    <section className="lp-section" id="assistant">
      <div className="lp-wrap">
        <div className="lp-head-split">
          <SectionHeading
          eyebrow="Assistant"
          title={<>Ask in a sentence. <span className="lp-dim">It does the rest.</span></>}
          description="Press Super+I and ask, aloud or typed. It works it out step by step with the AI you already use, and asks before it changes anything."
          />
        </div>
        <div className="lp-assistant-grid">
          <div>
            {STEPS.map((step, index) => (
              <article className="lp-step" key={step.title}>
                <div className="lp-step-top">
                  <span className="lp-step-num" aria-hidden="true">{index + 1}</span>
                  {step.quote ? <span className="lp-step-quote">🎙 {step.quote}</span> : null}
                </div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </article>
            ))}
          </div>
          <div>
            <div className="lp-card lp-convo" aria-label="Illustrative assistant conversation">
              <div className="lp-convo-head">
                <span>Sel 17 Nov&nbsp;&nbsp;<b style={{color: '#fff'}}>18:33</b></span>
                <span style={{marginLeft: 'auto'}}>Conversation</span>
                <span className="lp-chip lp-chip-static">New chat</span>
                <span className="lp-chip lp-chip-static">History</span>
              </div>
              <p className="lp-bubble lp-bubble-user">
                Hai! Kamu balik lagi setelah empat jam.
              </p>
              <p className="lp-bubble lp-bubble-ai">
                Yang tadi masang menginstall: film craft belum terpasang,
                build-nya kepotong di tengah. Sisanya tinggal sedikit karena
                cache cargo-nya masih ada. Mau lanjut sekarang, atau ada yang
                lain dulu?
              </p>
              <p className="lp-bubble lp-bubble-user">Install VLC for me</p>
              <p className="lp-bubble lp-bubble-ai">
                VLC isn’t installed. It’s 4.2 MB from apt — want me to install it?
              </p>
              <div className="lp-ask-bar">🎙&nbsp; Ask anything…</div>
            </div>
            <p className="lp-fixture-note">
              Illustrative fixture — no provider or desktop is connected.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
