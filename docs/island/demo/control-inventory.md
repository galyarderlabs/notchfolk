<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- Copyright (C) 2026 Galyarder Labs -->

# Island control inventory

Landing IDs follow the 164-record audit of `docs/index.html`. Renderer IDs refer to `docs/island/real.js` and the canonical Notchfolk sources named in the acceptance column. Every enabled control needs a real web, local, or source-fixture action. Desktop-only actions are disabled with an explanation or removed; they are never simulated.

Dispositions:

- `web`: a real link or browser API used after an explicit visitor gesture.
- `local`: explicit React or browser-local state.
- `source-fixture`: a local reducer derived from Notchfolk behavior.
- `disabled-gnome`: visibly disabled because the real action belongs to GNOME.
- `static`: read-only fixture content, not a control.
- `remove`: delete the misleading or unsupported control.

## Landing records

| ID | Control | Disposition | Acceptance |
|---|---|---|---|
| L001, L023, L072–L077 | Canvas and demo slots in `docs/index.html` | static | Renderer output or an independent labelled fixture; never a control or global listener. |
| L002 | Notchfolk home link | web | Real `/notchfolk/` route. |
| L003–L008 | Look, Features, Assistant, Pages, Install, Changelog links | web | Real fragment or changelog route. |
| L009, L136, L148 | Coffee links | web | Existing explicit Sociabuzz link; no automatic request. |
| L010, L021, L144, L147, L160 | GitHub repository links | web | Canonical Notchfolk repository. |
| L011, L024, L045 | Ask the assistant chips | local | Explicit labelled assistant fixture; Run remains disabled or removed. |
| L012 | Music hero button | source-fixture | Dispatch `island/page` with `page=music`. |
| L013, L055, L080 | Lyrics controls | source-fixture | Music plus `media/mode=lyrics`; not a canonical tab and no LRCLIB request. |
| L014, L083 | Focus controls | source-fixture | Dispatch `island/page` with `page=focus`. |
| L015, L056, L081 | Agents and Assistant fixtures | static | Labelled assistant fixture only; never provider execution or a canonical island tab. |
| L069, L070 | Agents and Assistant canonical tabs | remove | The extension has no canonical Agents or Assistant chat tab. |
| L016, L038, L058, L067, L082 | Alerts, Message, and Notifications controls | source-fixture | Dispatch `island/page` with `page=notifications`. |
| L017, L053, L146 | Version and release links | web | Replace stale 1.8.0 text and target with factual 1.9.0 in landing-parity. |
| L018, L143 | Get Notchfolk links | web | Real `#install` navigation. |
| L019, L029 | Download and More disclosures | local | Native `aria-expanded` and `aria-controls`. |
| L020 | See it in action link | web | Real `#features` navigation. |
| L022, L062 | Music and Usage demo slots | source-fixture | Independent React context per island. |
| L025, L051, L052 | Provider ask chips | static | Labelled fixture only; no simulated provider answer. |
| L026 | Sing along chip | source-fixture | Dispatch `media/restore` with `openPage=true`; restore only local playback and open Lyrics. |
| L027, L037 | Meeting chips | source-fixture | Select the Calendar fixture day. |
| L028, L030–L036 | System alert chips | static | Labelled alert fixture only; never claim real device or system state. |
| L042 | Record screen chip | remove | Never simulate recording or a privacy indicator. |
| L039, L084 | Reminders controls | static | Read-only fixture; CRUD is outside this plan. |
| L040, L089 | Plan limit and AI usage controls | static | Read-only fixture; no provider request. |
| L041 | Start a call chip | source-fixture | Explicitly labelled `call/set-active` demo. |
| L043 | Start focus chip | source-fixture | Select Timer; only Timer's own control dispatches `timer/toggle`. |
| L044 | Do Not Disturb chip | source-fixture | Select Notifications; DND changes only from its real control. |
| L046–L050 | Provider radios | local | Local provider-label fixture only; no credentials or request. |
| L054 | At rest tab | local | Explicit compact-frame selection. |
| L057, L088 | Devices controls | source-fixture | Canonical Devices navigation; internal actions remain static. |
| L059, L157 | Full changelog links | web | Real changelog route. |
| L060–L061 | Comparison radios | local | Explicit comparison state. |
| L063 | Previous button | source-fixture | Dispatch `media/previous`. |
| L064 | Next button | source-fixture | Dispatch `media/next`. |
| L065 | Pause button | source-fixture | Dispatch `media/play-pause` with icon and accessible name. |
| L066 | Music tab | source-fixture | Canonical Music page. |
| L068 | Calls tab | source-fixture | Render first only while the local call is active. |
| L071 | Your day tab | source-fixture | Canonical Home and `DEFAULT_HOME_CARDS`. |
| L078 | Try it live button | local | Explicitly open and scroll to the associated island. |
| L079 | Music feature tab | source-fixture | Explicit Music selection. |
| L085 | Calendar feature tab | source-fixture | Explicit Calendar selection; delete unsupported Join copy and control. |
| L086, L087 | Clipboard and Files controls | static | Read-only Shelf; no unasked clipboard read, drag/drop, or phone claim. |
| L090 | Screen time tab | static | Read-only Apps or Vitals fixture. |
| L091–L122 | Shape and face buttons | remove | No shape-picker interaction or invented `shapes.js` approximations in this plan. |
| L123 | Linux tab | static | Single factual Linux/GNOME label, not a one-item tablist. |
| L124 | Windows tab | remove | Notchfolk 1.9.0 does not ship Windows. |
| L125 | Copy install button | web | Clipboard API only from a gesture, with success and failure text. |
| L126 | Debian package link | web | Actual v1.9.0 `.deb` release asset. |
| L127 | Fedora package link | web | Actual v1.9.0 `.rpm` release asset. |
| L128 | Arch PKGBUILD link | web | Canonical `packaging/aur`; do not claim external AUR publication. |
| L129, L155 | Installation guide links | web | Canonical `docs/install.md`. |
| L130, L161 | GitHub issue links | web | Canonical issue tracker. |
| L131–L135, L137–L139, L141–L142 | FAQ buttons | local | Native disclosure with `aria-expanded`, `aria-controls`, stable layout, and factual answers. |
| L140, L158, L163 | Privacy and Security links | web | Canonical `SECURITY.md` section or file. |
| L145 | Footer home link | web | Real route. |
| L149–L154 | Footer fragment links | web | Real `#demo`, `#new`, `#features`, `#assistant`, `#pages`, and `#install` fragments in record order. |
| L156 | Releases link | web | Canonical releases page. |
| L159 | D-Bus API link | web | Canonical `docs/dbus-api.md`; the demo never calls D-Bus. |
| L162 | Contributing link | web | Canonical `CONTRIBUTING.md`. |
| L164 | Credits link | remove | Remove until a canonical Notchfolk credits destination exists. |

## Renderer controls

| ID | Control | Disposition | Acceptance |
|---|---|---|---|
| R-home | Four default cards | source-fixture | Task 10 uses `DEFAULT_HOME_CARDS` and `CARD_PAGES`; each whole card opens its canonical page and summaries remain read-only. |
| R-water | Drink/Settings | remove | Read-only fixture from `pages/water.js`; no daemon or Settings action. |
| R-timer | Reset/Start/More/steppers/presets/switches | source-fixture | Task 6 applies `timerRules.js` and the Rust Pomodoro transitions. |
| R-phone | QR/Ring/Send clipboard | remove | Replace the random QR with `Phone pairing requires GNOME`; no pairing or transfer claim. |
| R-devices | Ring/Send clipboard | remove | Read-only device and battery fixture from `pages/gsconnect.js`. |
| R-notifications | DND/Clear/dismiss/drag/swipe | source-fixture | Task 8 applies `notificationRules.js` and the Notifications page timing and swipe rules. |
| R-notifications-activation | Row/app/action activation | disabled-gnome | Dim with `Available in GNOME`; never open an app, reply, or mark a real notification seen. |
| R-tasks | Add/Edit/Remove/toggle | remove | Read-only Reminders fixture from `pages/tasks.js`. |
| R-calendar | Month/day/Today/World/own-event form | source-fixture | Task 9 applies `calendarRules.js`; desktop events are read-only and no Join exists. |
| R-music | Transport/modes/seek/choose/dismiss/output | source-fixture | Task 5 uses local fixtures from `pages/media.js` and `playback.js` only. |
| R-lyrics | Transport/seek/line/output | source-fixture | Task 5 shares the Media store; line activation seeks only the local fixture. |
| R-usage | Provider dots | static | Read-only selected markers from `pages/usage.js`, not buttons and no provider request. |
| R-call | Mute | source-fixture | Microphone and mic-off icons with Mute and Muted text from `pages/call.js`. |
| R-call | Open call | disabled-gnome | Dim in place with `Open call requires GNOME`; never raise a fake window. |
| R-call | Speaker/Camera/End | remove | These controls are absent from `pages/call.js`. |
| R-shelf | Tabs/search/filter/send | remove | Read-only Shelf fixture; no clipboard or sharing claim. |
| R-terminal | Open terminal | disabled-gnome | Dim in place with `Open terminal requires GNOME`. |
| R-calories | Remove/Add/form | remove | Read-only intake fixture; no food or calorie mutation. |
| R-camera | Thumb/shutter/record/timer | remove | Show `Camera controls require GNOME`; no capture or recording simulation. |
| R-agents | New chat/History/Ask/Run/Deny | remove | Static labelled conversation only; no command or provider execution. |

## Implementation status

| Task | Commit | Evidence |
|---|---|---|
| Task 1 | `c047a4a6427` | Control inventory: focused 6/6 and site 12/12. |
| Task 2 | `7c6be6ef930` | Canonical assets: focused 9/9, site 15/15, lint/typecheck/build. |
| Task 3 | `da86c3cf702` | Isolated stores: focused 11/11, site 26/26, canonical extension 58/58. |
| Task 4 | `362f46387ca` | Mount cleanup: focused 8/8, site 34/34, extension 711/711. |
| Task 5 | `d3895a6fa06` | Music and Lyrics: site 48/48 and extension 715/715. |
| Task 6 | `6efff061a4f` | Timer: focused 14/14, site 62/62, extension 715/715. |
| Task 7 | `ddc29452817` | Call: focused 20/20, site 71/71, extension 715/715. |
| Task 8 | `cb81fc713b0` | Notifications: focused 13/13, site 84/84, extension 715/715. |
| Task 9 | `31097a6bb28` | Calendar: focused 11/11, site 95/95, extension 715/715, canonical Calendar 23/23. |
| Task 10 | `9de7aaf2299` | Control/assets/Home/default guard: focused 7/7, static 12/12, site 102/102, extension 715/715. |
| Task 11 | `3b14707cce43` | React integration: routes 8/8, site 108/108, extension 715/715, lint/typecheck/build, audit 0. |
| Task 12 | `f766420039ef` | Documentation and export contract; final disposable export evidence is a separate PR #161 checkpoint. |
| Task 12 browser fix | `399402961ee5` | Camera containment: RED 7/8, GREEN 8/8; the real-browser tab click path passed. |
| Task 12 browser fix | `68ee09bd388f` | Custom Timer focus: RED 8/9, GREEN 9/9; real-browser Work-field focus passed. |
| Task 12 browser verification | Playwright 1.66.1 / Chromium 161.0.8219.4 | 17 checkpoints and 184/184 enabled control keys; sandbox enabled; zero console, page, request, HTTP, or external errors. |

Tasks 1–11 and the automated gates use Node/VM/fake-DOM/SSR/static-build evidence. Task 12 also has the real Chromium evidence above; none of these is manual GNOME verification.

| Verification boundary | Status | Evidence required |
|---|---|---|
| Manual GNOME verification | Not run | Separate canonical GNOME environment and manual checklist. |
| Interactive browser verification | Passed with limits | Approved Playwright 1.66.1 and Chromium 161.0.8219.4 under `/tmp`: 17 checkpoints and 184/184 enabled control keys, with zero diagnostic errors. Offscreen used real IntersectionObserver; hidden used synthetic `document.hidden/visibilitychange` because headless Chromium exposes no native visibility CDP command. |
| External AUR publication | Not run | Separate maintainer release process; no package was published here. |
| Landing parity | Passed with limits | See `docs/island/demo/landing-verification.md`: site tests, build/lint/typecheck, mobile 390px + desktop browser evidence; no manual GNOME verification. |
