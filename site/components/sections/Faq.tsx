import type {ReactNode} from 'react';
import {INSTALL, REPO, SUPPORT} from '@/lib/site';
import {Reveal} from '../Reveal';
import {Opening} from '../Type';

const Code = ({children}: {children: ReactNode}) => (
  <code className="code">{children}</code>
);

const QUESTIONS: {q: string; a: ReactNode}[] = [
  {q: 'What is Notchfolk?', a: <>A black notch at the top of your screen: a GNOME Shell extension in the centre of the top bar. At rest it shows the time and what is going on: a song, a timer, a call or a recording. Rest the pointer on it and it opens into pages for music, notifications, a timer, reminders, the shelf, the calendar, your Bluetooth devices and AI usage.</>},
  {q: 'How do I get the glass look, or the pill?', a: <>In Settings → Island → Look, slide Glass to the clear end for clear glass, and set Shape to Pill for a pill that floats below the top. The black notch stays the default.</>},
  {q: 'Which computers does it work on?', a: <>A 64-bit Intel or AMD PC with Linux and GNOME Shell 46 to 51: Ubuntu 24.04 to 26.10, Fedora 40 to 45, Debian 13 and Arch, among others. Check GNOME&rsquo;s with <Code>gnome-shell --version</Code>.</>},
  {q: 'How do I install it?', a: <>Run <Code>{INSTALL}</Code> in a terminal as yourself (not with sudo), then log out and back in; each release also has a .deb and an .rpm; the Arch PKGBUILD is prepared but not published to AUR.</>},
  {q: 'Is it free?', a: <>Yes. Notchfolk is free and open source under the GPL-3.0-or-later licence. The code is on GitHub. If you would like to give something back, you can <a className="link" href={SUPPORT}>buy me a coffee</a>.</>},
  {q: 'Which AI does the assistant use?', a: <>The one you already use: Claude Code, Codex, Grok, Hermes, Oh My Pi, opencode, Mistral Vibe, Antigravity, or an OpenAI-compatible endpoint, signed in with your own account. Automatic picks the first signed in; one installed later is found by itself. Speech is recognised on your computer with local Whisper, or through your own router, in English or Indonesian.</>},
  {q: 'Will the assistant change things without asking?', a: <>No. The AI only answers. Anything that changes your computer is a command you see in full, with what to know about it (your password, a script from the web, removing files), and it runs only when you press Run. Hidden folders like <Code>.ssh</Code> are never read.</>},
  {q: 'Does it send my data anywhere?', a: <>There is no server and no telemetry. Your clipboard, reminders, events, water and calorie logs and chats stay in <Code>~/.local/share/notchfolk</Code>. It goes online for lyrics and cover art, weather for the city you picked, your AI plans&rsquo; usage, a daily check for a new version, the speech model (once), and the AI you picked. The MCP server is optional, loopback by default, and key-scoped. <a className="link" href={`${REPO}/blob/main/SECURITY.md#what-leaves-your-computer`}>The full list</a>.</>},
  {q: 'Will it slow my computer down?', a: <>No. Measured on Ubuntu 24.04 with GNOME 46 (v1.0.0): the background service is about 10 MB resident and the extension adds about 10 MB inside GNOME Shell, both at 0% CPU when idle. Closed and idle, the island draws no frames at all.</>},
  {q: 'What does Notchfolk add over Isle?', a: <>Weather with earthquake info, prayer times on a sun arc, water and calorie logging, a camera page, app usage, vitals, a terminal page, shelf on your phone, the Router token-cost page, and an MCP server (150 tools) so outside agents can work with your Notchfolk data under scoped keys. The assistant also speaks Indonesian and runs Hermes, Oh My Pi and Mistral Vibe. Notchfolk is Linux/GNOME only.</>},
  {q: 'How do I update or remove it?', a: <>Notchfolk tells you when a new version is out, and Settings → About updates it; your settings stay. Run <Code>~/.local/bin/notchfolk-uninstall</Code> rather than the Extensions app&rsquo;s Remove button, so its service and hooks go too.</>},
];

export function Faq() {
  return (
    <section id="faq" className="wrap section">
      <Opening lead="Questions," dim="answered.">Something else? Ask on <a className="link" href={`${REPO}/issues`}>GitHub</a>.</Opening>
      <Reveal className="mx-auto mt-12 max-w-[900px] sm:mt-16">
        <div className="faqs panel px-5 py-2 sm:px-10 sm:py-4">
          {QUESTIONS.map((item, i) => (
            <details key={item.q} name="faq" open={i === 0} className="faq">
              <summary className="text-[17px] font-semibold tracking-[-0.015em] sm:text-[18px]">
                {item.q}
                <span aria-hidden className="shrink-0 font-mono text-[22px] font-medium leading-none text-tide">+</span>
              </summary>
              <p className="max-w-[44em] pb-7 text-[16px] leading-relaxed text-soft">{item.a}</p>
            </details>
          ))}
        </div>
      </Reveal>
    </section>
  );
}
