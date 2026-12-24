<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- Copyright (C) 2026 Galyarder Labs -->

# Landing baseline (parity Task 1)

- Date: 2026-12-25
- Live URL (old page): https://galyarderlabs.github.io/notchfolk/
- Plan: `docs/plans/2026-12-23-landing-parity.md`, Task 1
- Manifest: `site/components/landing/landingManifest.mjs` (164 records, L001–L164)
- Island config: `site/components/landing/demoConfig.ts` (`DEMO_ISLANDS`)

## Evidence boundary (honest)

No screenshots were captured for this baseline. The plan's Step 3 live capture
(full-page/per-section screenshots at 320/768/1024/1440 px, DOM rectangles,
computed styles, hover/open/focus states, console/request log) is gated on
explicit operator approval to reuse the Playwright/Chromium tooling, and that
approval was not part of this task. This document is therefore derived only
from sources already in the repository:

- `docs/index.html` — the stale generated 1.8.0/Windows page; section order and
  headings read from its markup.
- `docs/island/demo/control-inventory.md` — the authoritative 164-record audit
  with a disposition and acceptance rule per record.
- `docs/images/` and `docs/shots/` — canonical assets on disk; dimensions below
  were read from the actual files on 2026-12-25.

There are no screenshot SHA-256 hashes to record because no capture exists yet.
When the gated capture is approved and run, its hashes, rectangles, computed
styles, and accessible-name/focus findings belong in this file, and the island
map below must be re-checked against the observed mounted roots (never inferred
from `class="nfk-i"` markers).

## Section map (old page order)

| Order | Section | Anchor | Landing IDs | Owning component(s) |
|---|---|---|---|---|
| 1 | Header | — | L002–L010 | `SiteHeader.tsx` |
| 2 | Hero / demo ("The notch your desktop never had.") | `#demo` | L001, L011–L052 | `HeroSection.tsx`, `HeroDemo.tsx` |
| 3 | Look ("Notchfolk, made of glass.") | `#new` | L053–L059 | `LookSection.tsx`, `LookFeaturesDemo.tsx` |
| 4 | Why ("Everything that needs you, in one place.") | `#why` | L060–L061 | `WhySection.tsx` |
| 5 | Features ("Everything Notchfolk does, playing live.") | `#features` | L062–L090 | `FeaturesSection.tsx`, `LookFeaturesDemo.tsx` |
| 6 | Assistant ("Ask in a sentence. It does the rest.") | `#assistant` | labelled fixtures within L011–L090 (e.g. L015, L056, L081) | `AssistantSection.tsx` (static fixtures; no canonical tab) |
| 7 | Pages ("Every page, one hover away.") | `#pages` | L091–L122 (all removed) | `PagesSection.tsx`, `PagesDemo.tsx` |
| 8 | Craft ("Light enough to forget it's there.") | `#craft` | no audited control IDs | `CraftSection.tsx` |
| 9 | Install ("Up and running in a minute.") | `#install` | L123–L130 | `InstallSection.tsx`, `InstallActions.tsx` |
| 10 | FAQ ("Questions, answered.") | — | L131–L142 | `FaqSection.tsx`, `FaqList.tsx` |
| 11 | Closing CTA ("Look up.") + footer | — | L143–L164 | `ClosingFooter.tsx` |

Record totals: 164 audited, 37 removed (L042, L069, L070, L091–L122, L124,
L164), 127 implemented candidates. Dispositions across the 164 records:
44 `web`, 24 `local`, 29 `source-fixture`, 30 `static`, 37 `remove`,
0 `disabled-gnome` on the landing surface (GNOME-only renderer controls are
tracked separately in the inventory's R- records).

## Island / context map

One independent demo context per island; a frame and its chips share only
their own context. No global store, no `localStorage`, no provider request.

| Island id | Frame id | Section | Initial page | Label |
|---|---|---|---|---|
| `hero` | `landing-hero-island` | hero | `music` | Hero island demo |
| `look` | `landing-look-island` | look | `music` | Look island demo |
| `features` | `landing-features-island` | features | `music` | Features island demo |
| `pages` | `landing-pages-island` | pages | `home` | Pages island demo |

This is the Task 1 configuration map, not observed live-capture evidence; the
gated capture must confirm the actual mounted roots before later tasks treat
the count as final.

## Chip-to-context map

Chips dispatch only to their own island's context. Static fixture chips are
labelled and are not buttons; removed chips never render.

| Chips (IDs) | Context | Action |
|---|---|---|
| Ask the assistant (L011, L024, L045) | hero | `local/select` labelled assistant fixture; Run disabled/removed |
| Music hero button (L012) | hero | `island/page` `page=music` |
| Lyrics (L013 hero, L055 look, L080 features) | own island | `media/mode=lyrics` (only if not already lyrics) + `island/page` `page=music`; no LRCLIB request |
| Focus (L014, L083) | own island | `island/page` `page=focus` |
| Agents/Assistant fixtures (L015, L056, L081) | own island | static labelled fixture; canonical tabs L069/L070 removed |
| Alerts/Message/Notifications (L016, L038, L058, L067, L082) | own island | `island/page` `page=notifications` |
| Provider ask chips (L025, L051, L052) | hero | static labelled fixture; no simulated provider answer |
| Sing along (L026) | hero | `media/restore` with `openPage=true` |
| Meeting (L027, L037) | hero | `calendar/select-day` (mapped fixture day) + `island/page` `page=calendar` |
| System alert chips (L028, L030–L036) | hero | static labelled fixture; never real device/system state |
| Record screen (L042) | — | removed; never simulate recording |
| Reminders (L039, L084), Plan limit/AI usage (L040, L089) | own island | static read-only fixture |
| Start a call (L041) | hero | `call/set-active` labelled demo |
| Start focus (L043) | hero | select Timer only; does not dispatch `timer/toggle` |
| Do Not Disturb (L044) | hero | select Notifications only; DND changes from its own control |
| Provider radios (L046–L050) | hero | `local/select` provider-label fixture; no credentials/request |
| At rest tab (L054) | look | `local/select` compact frame |
| Devices (L057, L088) | own island | `island/page` canonical Devices; internal actions static |
| Comparison radios (L060–L061) | why | `local/select` comparison state |
| Previous/Next/Pause (L063/L064/L065) | features | `media/previous`, `media/next`, `media/play-pause` |
| Music/Calls/Your day tabs (L066, L068, L071) | features | `island/page`; Calls renders first only while the local call is active |
| Try it live (L078) | features | `open-and-scroll` to the associated island frame |
| Music/Calendar feature tabs (L079, L085) | features | `island/page`; no Calendar Join copy/control |
| Clipboard/Files (L086, L087), Screen time (L090) | features | static read-only fixture; no clipboard read or phone claim |
| Shape/face buttons (L091–L122) | — | removed; no shape picker or `shapes.js` approximation |
| Copy install (L125) | install | clipboard API only from a gesture, with success/failure text |

## Canonical asset map

Only assets that already exist in the repository; nothing from `refs/` ships.
Dimensions read from the files on disk (2026-12-25).

| Asset | Dimensions | Intended use |
|---|---|---|
| `docs/images/banner.png` | 2240×1120 | Social/OG banner (no `docs/og.jpg` exists) |
| `docs/images/footer.png` | 2240×1120 | Closing/footer art |
| `docs/images/wall.jpg` | 1600×546 | Wallpaper backdrop |
| `docs/images/icon.png` | 1024×1024 | App icon / header |
| `docs/images/logo.png` | 1600×1600 | Logo |
| `docs/images/notch.png` | 377×62 | Notch shape |
| `docs/images/pill.png` | 377×62 | Pill shape |
| `docs/images/glass.png` | 1108×258 | Glass look |
| `docs/images/music.png` | 1108×258 | Music page |
| `docs/images/lyrics.png` | 983×216 | Lyrics page |
| `docs/images/notifications.png` | 983×216 | Notifications page |
| `docs/images/calendar.png` | 983×216 | Calendar page |
| `docs/images/timer.png` | 983×216 | Timer page |
| `docs/images/call.png` | 983×216 | Call page |
| `docs/images/reminders.png` | 983×216 | Reminders page |
| `docs/images/clipboard.png` | 983×216 | Clipboard/Shelf page |
| `docs/images/devices.png` | 966×229 | Devices page |
| `docs/images/files.png` | 1098×244 | Files/Shelf page |
| `docs/images/apps.png` | 962×224 | Apps/screen-time fixture |
| `docs/images/vitals.png` | 1050×279 | Vitals fixture |
| `docs/images/usage.png` | 1280×428 | AI usage fixture |
| `docs/images/weather.png` | 1065×367 | Weather fixture |
| `docs/images/water.png` | 962×224 | Water fixture |
| `docs/images/terminal.png` | 1114×340 | Terminal fixture |
| `docs/images/conversation.png` | 742×362 | Assistant conversation fixture |
| `docs/images/chat-history.png` | 742×470 | Assistant history fixture |
| `docs/images/bot-looks.png` | 864×176 | Bot looks (static imagery only) |
| `docs/shots/desktop-rest.webp` | 1600×900 | Desktop at rest |
| `docs/shots/desktop-lyrics.webp` | 1600×900 | Desktop lyrics |
| `docs/shots/desktop-assistant.webp` | 1600×900 | Desktop assistant |
| `docs/shots/desktop-devices.webp` | 1600×900 | Desktop devices |
| `docs/shots/desktop-charging.webp` | 1600×900 | Desktop charging |
| `docs/shots/page-music.webp` | 780×270 | Music page shot |
| `docs/shots/page-lyrics.webp` | 780×270 | Lyrics page shot |
| `docs/shots/page-devices.webp` | 780×270 | Devices page shot |
| `docs/shots/pill-song.webp` | 360×84 | Pill, song |
| `docs/shots/pill-message.webp` | 360×84 | Pill, message |
| `docs/shots/pill-charging.webp` | 360×84 | Pill, charging |
| `docs/shots/ai-*.webp` (9 files) | 615–660 wide | Assistant step fixtures (labelled, static) |

Which of these the live page actually requests is a capture question; do not
add unused files indiscriminately in later tasks.

## Intentional-difference allowlist

Differences from the old live page that are deliberate and must not be
"fixed" back during parity review:

1. **Release facts 1.9.0.** Stale 1.8.0 version text/targets (L017, L053,
   L146) become factual Notchfolk 1.9.0 (published 2026-12-22, 64-bit
   Intel/AMD Linux, GNOME Shell 46–51), with the real v1.9.0 `.deb`/`.rpm`
   release assets (L126, L127) and canonical `packaging/aur` (L128, no
   external AUR publication claim).
2. **Windows removed.** Windows tab (L124), downloads, platform claims, and
   Windows-only instructions are deleted; 1.9.0 does not ship Windows. The
   Linux label (L123) is a single factual label, not a one-item tablist.
3. **Fixture labels.** Assistant, alert, provider, and conversation content
   is explicitly labelled as a local fixture. No simulated provider
   execution, recording (L042 removed), installation success, calls,
   clipboard/phone access, or GNOME changes. The hero shows the real install
   command and states the page does not install anything.
4. **OG banner 2240×1120.** `docs/og.jpg` is absent; social metadata uses
   canonical `docs/images/banner.png` declared at its actual 2240×1120. No
   fabricated `og.jpg`, no 1200×630 claim.
5. **Craft measurements historical 1.8.0.** Craft may retain the Linux
   11 MB/idle/frame measurements only with an explicit "Measured with
   Notchfolk 1.8.0 on Linux" label; the Windows 15 MB measurement is removed.
   Old measurements are never relabelled as a 1.9.0 benchmark; if the
   historical label is not acceptable at review, remove the numeric panel.
6. **Removed controls stay removed.** Shape/face picker (L091–L122),
   canonical Agents/Assistant tabs (L069, L070), and the Credits link (L164,
   no canonical destination) do not return. Static shape imagery/copy may
   remain.
7. **Unsupported claims deleted.** Calendar Join copy/control (L085) and
   Files drag/drop/phone claims (L087) are removed; GNOME-only actions stay
   disabled with an explanation or are removed, never simulated.
