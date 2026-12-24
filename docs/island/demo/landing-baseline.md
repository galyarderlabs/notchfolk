<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- Copyright (C) 2026 Galyarder Labs -->

# Landing baseline

Observed baseline for the landing-parity rebuild
(`docs/plans/2026-12-23-landing-parity.md`). This records what the old
landing page actually looked like and contained, so the rebuild can be
compared against evidence instead of memory. Intentional differences are
listed at the end; anything not listed there is a regression.

## Capture

- Date: 2026-12-25.
- Source: the old generated landing (`docs/index.html`, the stale
  1.8.0/Windows page) served locally from the repository docs tree and
  captured in a browser. No credentials, provider access, or real
  downloads were involved.
- Widths captured: 320, 390, 768, 1024, and 1440 px (top-of-page at
  every width, plus per-section desktop and mobile frames).
- Screenshots are temporary evidence, not runtime inputs. SHA-256 of the
  captured frames:

| Frame | SHA-256 |
|---|---|
| old-320-top.png | `6775a256e37b907b131e52e39ce0a3394e74325e6f63ebce0503f32168145114` |
| old-390-top.png | `44e31950f2caa1e5afd7a1fa6bbd1a270d79753d0108b79aaafd12c3fe7f228e` |
| old-768-top.png | `df4fafa956cf0222202a09c715b3610fcbc2223db3648634fcf556abcbbb133b` |
| old-1024-top.png | `83ced0e51ed29f9b444ab4e9e6fcde0aed10a4ff331221410addd175611b8b02` |
| old-1440-top.png | `c58105a1fc3e39e694e85518376ec36c31edd87e878bdea5068b3e3a124bc480` |
| old-desktop-s0.png | `952b8e9302ff430ccd158d9f7e47500cd0f6349c835d792945ba6a62d8590c4d` |
| old-desktop-s9.png | `c32ef2823fd283215b04a66a57468f4fa4ed865b8efdae3225e9cf0801ca7c62` |
| old-mobile-s0.png | `9e65bb79bd685c25acfe892c160a405ffcd32d34f9c066fed9b19029b47de94b` |
| old-mobile-s9.png | `e6d3e0c94f1027448faa180f2cc86c687b5b8bd3497ea026efcf8f51c2b7ad11` |

## Section order

Header, hero/demo, Look (`#new`), Why (`#why`), Features, Assistant,
Pages, Craft, Install, FAQ, closing CTA (`Look up.`), footer.

Header order: Notchfolk home, Look, Features, Assistant, Pages, Install,
Changelog, coffee, GitHub.

Hero headline: "The notch your desktop never had." Primary CTA
"Get Notchfolk free" (`#install`), secondary "See it in action"
(`#features`). FAQ heading: "Questions, answered." with ten questions.

## Design tokens (observed)

- Page background `#000`; header background `#08090b`, header height
  44 px at desktop width.
- Body text `rgb(245, 245, 247)` on black, 16 px / 24 px line height.
- Typeface Inter throughout.
- H1 (desktop): 96 px, weight 600, letter-spacing -5.28 px,
  line-height 94.08 px, white.
- H2 (desktop): 72 px, weight 600, letter-spacing -3.24 px,
  line-height 74.88 px, white.
- Section headings are white with a grey tail (for example "Black or"
  in white, "glass" in grey).
- Eyebrows are small uppercase labels preceded by a hairline rule.
- Hero has a blue radial glow behind the island demo.
- Primary CTA is a white pill with dark text.

## Island map

Four observed island roots, each with its own independent demo context
(state is memory-only per island; chips dispatch only to their own
island). Frame IDs are the stable DOM ids scroll/focus actions target.

| Section | Frame ID | Initial page |
|---|---|---|
| hero | `demo-hero` | music |
| look | `demo-look` | home |
| features | `demo-features` | music |
| pages | `demo-pages` | music |

The 164-record control audit and each record's disposition live in
`control-inventory.md`; the machine-readable mapping to owning
components, actions, and verification states is
`site/components/landing/landingManifest.mjs` (164 records, 37 removed,
127 implemented).

## Asset map

Canonical repository assets used by the landing, served through the
asset manifest (`site/asset-manifest.mjs`) and `assetPath`. Every source
below was verified to exist under `docs/` before being added.

| Manifest name | Source | Dimensions |
|---|---|---|
| `images/banner.png` | `docs/images/banner.png` | 2240×1120 |
| `images/footer.png` | `docs/images/footer.png` | 2240×1120 |
| `images/notch.png` | `docs/images/notch.png` | 377×62 |
| `images/music.png` | `docs/images/music.png` | 1108×258 |
| `shots/desktop-assistant.webp` | `docs/shots/desktop-assistant.webp` | 1600×900 |
| `shots/desktop-charging.webp` | `docs/shots/desktop-charging.webp` | 1600×900 |
| `shots/desktop-devices.webp` | `docs/shots/desktop-devices.webp` | 1600×900 |
| `shots/desktop-lyrics.webp` | `docs/shots/desktop-lyrics.webp` | 1600×900 |
| `shots/desktop-rest.webp` | `docs/shots/desktop-rest.webp` | 1600×900 |
| `shots/page-devices.webp` | `docs/shots/page-devices.webp` | 780×270 |
| `shots/page-lyrics.webp` | `docs/shots/page-lyrics.webp` | 780×270 |
| `shots/page-music.webp` | `docs/shots/page-music.webp` | 780×270 |
| `shots/pill-charging.webp` | `docs/shots/pill-charging.webp` | 360×84 |
| `shots/pill-message.webp` | `docs/shots/pill-message.webp` | 360×84 |
| `shots/pill-song.webp` | `docs/shots/pill-song.webp` | 360×84 |
| `covers/sunset.webp` | `docs/covers/sunset.webp` | 256×256 |
| `covers/tide.webp` | `docs/covers/tide.webp` | 256×256 |
| `icons/notchfolk-gemini.svg` | `docs/icons/notchfolk-gemini.svg` | SVG |
| `icons/notchfolk-openai.svg` | `docs/icons/notchfolk-openai.svg` | SVG |
| `icons/notchfolk-sparkle-symbolic.svg` | `docs/icons/notchfolk-sparkle-symbolic.svg` | SVG |

`docs/og.jpg` does not exist; social metadata uses
`images/banner.png` at its actual 2240×1120.

## Intentional differences from the old page

These are approved corrections, not parity failures:

1. Release content is Notchfolk 1.9.0 (published 2026-12-22) for 64-bit
   Intel/AMD Linux with GNOME Shell 46–51, replacing the stale 1.8.0
   copy. Single source: `site/lib/release.server.ts`.
2. Windows tabs, downloads, platform claims, and Windows-only
   instructions are removed (including the Windows 15 MB measurement).
   The install section is one factual Linux/GNOME path, not a tablist.
3. Removed controls (37 records): L042 Record screen chip, L069–L070
   Agents/Assistant canonical tabs, L091–L122 shape and face picker
   buttons, L124 Windows tab, L164 Credits link. Static shape imagery
   and copy may remain; no picker interaction returns.
4. The hero's simulated "downloaded and installed / extension enabled"
   terminal output is replaced with the real install command and a
   visible statement that the page does not install anything.
5. Assistant, alert, provider, and conversation content is labelled as
   local fixtures; no provider execution, recording, installation,
   calls, clipboard/phone access, or GNOME changes are simulated.
6. Calendar Join copy/control and Files drag/drop/phone claims are
   removed. GNOME-only actions stay disabled with an explanation or are
   removed.
7. Craft performance numbers, if retained, carry the explicit
   historical label "Measured with Notchfolk 1.8.0 on Linux"; they are
   not a 1.9.0 benchmark.
8. Clipboard copy of the install command runs only from a click
   gesture, with distinct success/failure text; the command remains
   selectable when the Clipboard API fails or is unavailable.
