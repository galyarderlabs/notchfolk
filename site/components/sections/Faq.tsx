import type {ReactNode} from 'react';
import {INSTALL, REPO, SUPPORT} from '@/lib/site';
import {Reveal} from '../Reveal';
import {Opening} from '../Type';

const Code = ({children}: {children: ReactNode}) => (
  <code className="code">{children}</code>
);

const QUESTIONS: {q: string; a: ReactNode}[] = [
  {q: 'Is it just a notch?', a: <>No — it is a setup in one extension: the essential core of GNOME, styled like a Mac. Menu bar with global menus, glass dock, desktop widgets, Spotlight, bubble Control Center, and the MacTahoe theme, icons and cursor bundled and restorable. The notch is where it all reports.</>},
  {q: 'How do agents ask permission?', a: <>When Claude Code, Codex or a friend wants to run something, the exact command appears in the notch with its risks, and nothing runs until you allow it. Outside agents reach Notchfolk only through its optional MCP server, under scoped keys you issue and can revoke — read-only for a calendar agent, write for the one you trust with reminders.</>},
  {q: 'Which AI does the assistant use?', a: <>The one you already pay for: Claude Code, Codex, Grok, Hermes, Oh My Pi, opencode, Mistral Vibe, Antigravity, or an OpenAI-compatible endpoint, on your own sign-in. Automatic picks the first signed in; one installed later is found by itself. Speech is recognised on your computer with local Whisper, or through your own router, in English or Indonesian.</>},
  {q: 'Will the assistant change things without asking?', a: <>No. The AI only answers. Anything that changes your computer is a command you see in full, with what to know about it (your password, a script from the web, removing files), and it runs only when you press Run. Hidden folders like <Code>.ssh</Code> are never read.</>},
  {q: 'Does it send my data anywhere?', a: <>There is no Notchfolk server and no telemetry. Clipboard, reminders, events, water and calorie logs and chats stay in <Code>~/.local/share/notchfolk</Code>. It goes online for lyrics and cover art, weather for the city you picked, your AI plans’ usage, a daily check for a new version, the speech model (once), and the AI you picked. The MCP server is optional, loopback by default, and key-scoped. <a className="link" href={`${REPO}/blob/main/SECURITY.md#what-leaves-your-computer`}>The full list</a>.</>},
  {q: 'Will it slow my computer down?', a: <>Resource use varies by computer and enabled features. In a GNOME 51.2 headless VM, Notchfolk added roughly 107–130 MiB to Shell RSS with widgets off or five Crystal widgets on. Shell idle CPU was around 1.5–2.6% of one core, and the daemon used about 11 MiB. These are single 90-second samples. The optional MCP server runs separately when enabled. <a className="link" href={`${REPO}/blob/main/docs/how-it-works.md#resource-usage`}>Measurement details</a>.</>},
  {q: 'Which computers does it work on?', a: <>A 64-bit Intel or AMD PC with Linux and GNOME Shell 46 to 51: Ubuntu 24.04 to 26.10, Fedora 40 to 45, Debian 13 and Arch, among others. Check yours with <Code>gnome-shell --version</Code>.</>},
  {q: 'How do I install it?', a: <>Run <Code>{INSTALL}</Code> in a terminal as yourself (not with sudo), then log out and back in. Each release also has a .deb and an .rpm.</>},
  {q: 'Is it free?', a: <>Yes — free and open source under GPL-3.0-or-later, every line on GitHub, no account and no rented features. If it earns its place on your screen, you can <a className="link" href={SUPPORT}>buy me a coffee</a>.</>},
  {q: 'How do I update or remove it?', a: <>Notchfolk tells you when a new version is out, and Settings → About updates it; your settings, logs and goals stay. To remove it, run <Code>~/.local/bin/notchfolk-uninstall</Code> rather than the Extensions app’s Remove button, so its service and hooks go too.</>},
];

export function Faq() {
  return (
    <section id="faq" className="wrap section">
      <Opening lead="Asked often." dim="Answered plainly.">Something else? Ask on <a className="link" href={`${REPO}/issues`}>GitHub</a>.</Opening>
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
