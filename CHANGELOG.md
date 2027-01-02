# Changelog

All notable changes to Notchfolk are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). Notchfolk began its own version
sequence at 1.0.0 (2026-11-04); everything under "Upstream history" below is
Isle's changelog from before the fork, kept for reference.

## [1.16.0] - 2027-01-02

### Added

- Experimental MacTahoe GDM theme for GNOME 51, opt-in through
  `./install.sh --with-gdm`: Misty Coast wallpaper, large date and clock,
  lower account and password controls. A GDM-specific resource overlay
  leaves distribution files in place and falls back to stock resources if
  the theme, Shell library, or unit changes; removal and TTY recovery are
  documented. Actual GDM login still needs verification on a real seat.
- Desktop choices restore across activity profiles.

### Changed

- Cupertino lock screen refined: notes stay above the media card, current
  and next synced lyrics show on two rows, fingerprint indicator beside
  the password field when the session offers it.
- System version details aligned with the specifications.

### Fixed

- More P2 audit findings: rebuild guards, async IO, leaks.
- Redundant Control Center button hidden in the notch.

## [1.15.0] - 2027-01-02

### Added

- Lock screen bundle: the WACK lock screen runtime and Lock Bar Clean ship
  with the setup, so the lock screen bar stays clean like macOS.
- Desktop setup with activity profiles, portable desktop presets, and
  local backup.
- Backup and restore for selected Notchfolk data.
- Private content hides itself while sharing or recording.
- About This System in the web desktop demo.

### Changed

- Control Center arrangement reworked, with a Done button.
- Widget gallery and editor performance: previews and placed cards are
  reused, the gallery mounts after its cards are built, preview order
  survives gallery search.
- Duplicate theme assets are shared in packaging.
- Resource claims updated with current VM measurements; idle GNOME
  benchmarks recorded with the daemon active.
- Pages deploy exclusively from GitHub Actions, releases serialized.

### Fixed

- P1 performance and quality audit findings.
- P2 audit findings: leaks, blocking IO, MCP scopes, and a broad batch of
  smaller fixes.
- Main pill stays centred with split capsules.
- js-yaml updated to 4.3.3.

## [1.14.1] - 2026-12-30

### Fixed

- Desktop Photos widgets keep their picture across Overview, stay clear of
  the dock, and lose the square shadow behind rounded photos.

## [1.14.0] - 2026-12-30

### Changed

- Weather and App Usage pages redesigned.
- Desktop widgets refined: Notes layout, per-widget Photos pictures with a
  chooser, centred movable widget gallery, right work-area alignment.
- Show Apps sits after the pinned file manager in the dock.

### Fixed

- The global menu and other left bar items come back when the island shrinks
  instead of staying hidden.

## [1.13.0] - 2026-12-30

### Changed

- Music player redesigned, with shuffle and repeat playback modes.
- Water Reminder, Vitals, Reminders and Terminal pages redesigned.

### Fixed

- The logo menu and the clock anchor the bar's edges: they no longer shift or
  disappear when more features are enabled; items nearer the island give way
  first.
- About This System device image keeps its proportions.
- Updated zbus for RUSTSEC-2026-0740.

## [1.12.4] - 2026-12-29

### Added

- About This System in the logo menu: the machine's name, OS, processor,
  memory, GNOME and NotchFolk versions, with a laptop or desktop picture
  matching the chassis and a red close dot, macOS style.

### Changed

- Camera viewfinder and controls redesigned.

### Fixed

- GSConnect event queue deadlock.
- Camera retry.

## [1.12.3] - 2026-12-29

### Changed

- Router dashboard and calories page redesigned.
- Bundled wallpapers are now the project's own Misty Coast (the default for
  both light and dark) plus four CC0 photographs from the WordPress Photo
  Directory; the previous set carried no redistribution licence and is gone.

### Fixed

- README licence notes now cover every bundled desktop module, the appearance
  bundle and all seven provider logos.

## [1.12.2] - 2026-12-29

### Fixed

- Control Center no longer leaves blank bands between its controls: grid rows size to their own controls instead of the two-row media card, and when some adopted toggles are absent on a fresh machine the visible ones reflow into one line instead of keeping holes.

## [1.12.1] - 2026-12-29

### Fixed

- Control Center starts on GNOME 46-48 again: the panel buttons use Clutter.ClickAction there, ClickGesture only existing from GNOME 49. Without it the right side of the bar, Spotlight and the date vanished on a fresh install.

## [1.12.0] - 2026-12-29

### Added

- The extension bundles the MacTahoe GTK and Shell themes, icon and cursor themes, Inter, and JetBrains Mono, with license notices and checksums. User installs apply the appearance once; system packages provide non-locking dconf defaults and enable Notchfolk at login.
- Settings → Control Center → Appearance now has an apply/restore switch and light/dark application and monospace font pickers alongside the existing theme and wallpaper choices.

- Desktop widgets for GNOME: calendar, weather, clock, battery, photos, AI usage, notes and daily-life cards, edited from a bottom gallery; clicking a widget opens its Island page. Crystal is the default style, with a wide note card and a seconds hand on the analog clock.
- Bundled wallpapers, settable from Notchfolk, including the misty-coast wallpaper.
- The Global Menu is bundled, GlideDock's Show Apps button is on by default with the MacTahoe icon, and the Prayer page is redesigned.
- The website demo shows the full desktop: menu bar, dock, widgets, Spotlight and Control Center matching the codebase, scaled down whole on mobile.

### Removed

- NixOS packaging (flake, modules, guide). Notchfolk focuses on GNOME.


- The world MCP domains (System, Browser, Memory, Notes, Skills, Office, and
  Composio) and their Settings group and scopes. Beyond the island, the single
  `forge_call` tool reaches the Forge Anything installed on this machine, which
  owns that ground; duplicating it here is no longer needed.

### Fixed

- Desktop profile settings fall back to system-compiled schemas when a package does not ship `gschemas.compiled` inside the extension.
- Appearance updates no longer replay the preset, restores preserve changes made outside Notchfolk, and imported Control Center profiles keep their own settings.
- A missing appearance enable key now defaults to off, leaving older imported profiles unchanged.
- Empty appearance values no longer overwrite newer user choices, and unsafe Shell theme names are rejected before filesystem access.
- Debian and RPM packages declare the dconf CLI required by their post-install scripts.

## [1.11.0] - 2026-12-28

### Added

- Notchfolk Desktop brings Logo Menu, Notchfolk Dock, and Notchfolk Control Center into one GNOME extension. The desktop layout is enabled by default for new installations. Bar & Dock settings include logo presets, a custom logo picker, and import options for compatible settings and artwork.
- Notchfolk MCP can call Forge Anything through the optional `forge_call` tool, using a local Forge installation or a configured remote endpoint.

### Changed

- Spotlight, system indicators, and the corner clock share the right side of the top bar. The expanded notch shows its Assistant sparkle when the top bar button is unavailable.
- Building the core and daemon from source requires Rust 1.89.

### Fixed

- Desktop controls are removed on lock and restored after the session unlocks.
- RPM packages include the schemas for the bundled desktop modules.

### Security

- Upgrade the D-Bus library to zbus 6.9.0 to address [RUSTSEC-2026-0724](https://github.com/RustSec/advisory-db/blob/main/crates/zbus/RUSTSEC-2026-0724.md).

## [1.10.2] - 2026-12-27

### Added

- External MCP clients can list current GNOME notifications or get a text-free summary by app with the `notifications:read` scope.

### Fixed

- The main karaoke pill shrinks for short lyrics and expands for longer ones, with cover art at the left edge and the wave at the right. The focus timer retains its separate split pill.
- AI Usage shows the Mistral logo and reports the Vibe subscription tier when Mistral provides one. Weekly and monthly allowance figures still appear when the tier is unavailable.

## [1.10.1] - 2026-12-27

### Added

- AI Usage shows Mistral Vibe's monthly allowance and weekly limit when available, with reset times and threshold alerts.

### Changed

- Vitals displays per-fan RPM and compact history sparklines alongside the More metrics, with no oversized standalone Fans card. The section fits up to three fans before scrolling and shrinks when fans are absent.

### Fixed

- Resolve a Clippy lint in the Mistral Vibe dotenv parser.
- Split Pills keeps the focus timer ring centered in its capsule as karaoke lines change width.

## [1.10.0] - 2026-12-26

### Added

- **Selective Vitals and optional Home tiles.** `Vitals1.SetConfig` accepts the twelve metric IDs `cpu`, `memory`, `swap`, `temperature`, `network`, `disk`, `uptime`, `load`, `processes`, `cpu_frequency`, `gpu` and `fan`. An absent `metrics` member preserves the eleven legacy pre-fan metrics, while each snapshot's `sampled_metrics` prevents stale readings from appearing fresh. Visible consumers request only their union and sampling stops when none is visible. Home keeps Bars as the default and gains opt-in Tiles in CPU, GPU, Memory, Disk order through `vitals-card-look`.
- **Read-only per-fan RPM and histories.** `vitals-fan` (on by default) discovers stable hwmon channels without shell commands or PWM writes. The full-width scrolling Fans section distinguishes a real `0 RPM` from an unavailable `null` reading and keeps an independent 60-second history per fan, with a 1,000 RPM graph floor. There is no Home fan tile, fan alert or fan control.
- **Timed dock auto-hide.** Settings → Bar & Dock → Hide automatically offers Off, When a window overlaps and Always, with window-coverage settling, spring sliding and a timed bottom-edge reveal for pointers and drags.

### Changed

- **Touch, icon and reflow interactions share one motion language.** Button presses, icon changes, choice highlights and list reflow use fixed timings independent of the island's open/close speed, run only while visible with system animations enabled, and preserve hit boxes and settled removal behavior. Vitals card and fan histories follow the same visible/mapped-only recording rule.

### Fixed

- **Closed timer rings are plain progress arcs.** The main and split-capsule timer rings no longer draw a radial hand through their centre; draining progress and phase colours are unchanged.
- **Karaoke empty lines restore the normal compact layout.** A lyrics publication no longer resets the held width on every refresh. An empty current line hides karaoke and restores the clock, assistant and normal width; nonempty lines resize within the existing shrink/grow band.
- **Settings migration avoids SIGPIPE false negatives.** Schema checks consume the full `gsettings list-schemas` stream, so a slow producer cannot make a valid schema appear absent and divert migration to an empty dconf fallback.
- **Settings previews cover the new choices.** Home card look opens the Home preview, Fans opens Vitals, and dock auto-hide keeps an explicit no-preview decision because the dock is outside the island's page previews.
- **Glass, alert text and multi-display desktop integration.** Glass uses visible window-frame bounds rather than larger buffer bounds, peek subtitles are larger and brighter, competing top-bar clocks yield to an island on displays without GNOME's panel, and Settings requests activate an existing Notchfolk Preferences window instead of opening duplicates.
- **OpenCode authentication and executable selection.** User-scoped auth and quota calls remove `DISPLAY`, `WAYLAND_DISPLAY`, `WAYLAND_SOCKET`, `DBUS_SESSION_BUS_ADDRESS` and `XDG_RUNTIME_DIR` while preserving PATH and the intended data folder. The OpenCode desktop application is no longer mistaken for its CLI.
- **List removal, voice timing and alignment.** Clipboard, Files, Reminders and Usage settle removals and reflow without frozen rows; a refused reminder deletion restores its row; new voice work resets both working clocks without duplicating the existing 8-second delay. Calendar empty states, resource-scale file-name splitting, reminder checks and Home/Shelf alignment are polished.

### Not ported

- Windows-only behavior, Isle website/AUR version changes, branding, images and release assets are excluded. Notchfolk's identifiers, schemas, icons, documentation, version sequence, migrations, custom pages and sounds remain its own.
- Notchfolk Vitals remains the only monitoring backend. No second System Monitor page or JavaScript sampler, `isle-peek-large` expansion, duplicate “Still working” delay, fan alerts, PWM/fan control or Home fan tile was imported.

## [1.9.0] - 2026-12-22

### Added

- **Configurable island motion and lock-screen levels.** Settings → Island → Behaviour → Open and close speed covers 250–1000 ms in 50 ms steps, defaulting to the existing 550 ms; growth-linked fades, slides, and screenshot waiting keep pace, while warm-up gaps and other independent timers keep their own timing. Volume now follows mixer and hardware-button changes, and Volume/Brightness use Notchfolk's black level pill on the main display's lock screen when Replace OSD is on, with an atomic lock/unlock handoff and no other island UI there.
- **Optional Codex permission cards.** Settings → Integrations → AI Agents can return new and already-pending Codex permission requests directly to Codex while preserving done alerts and every other provider's approval flow. The additive `agent-asks-codex` and `island-motion-ms` choices migrate only onto compatible default targets and have explicit Settings-preview decisions.
- **Per-provider thinking levels.** Settings → Assistant can offer the thinking levels a selected provider/model actually advertises, with Medium initially when available and an explicit Provider default. Unsupported saved choices fall back without being rewritten, unknown capabilities keep the row hidden and legacy behavior, and changes apply to new conversations only. Hermes supports exact advertised provider/model routes through `model_options.reasoning_effort`; generic OpenAI-compatible/BYOK endpoints remain legacy because no uniform capability contract is verified. See `docs/thinking-levels.md` for sources and provider limits.
- **More assistant shapes and display scaling.** The assistant gains 25 object shapes, Natural colours, per-shape eye fitting, and palette/part transitions. GNOME Text Size and display scale now reach the island and Shelf helper without stacking zoom twice, while Large type has its own generated 1.12× stylesheet.
- **Crystal, desktop integrations, and new bar surfaces.** Crystal joins Black, Glass, and Clear Glass. Optional Blur My Shell delegation/following and cached overview blur are local-only integrations. The standalone island opens native Quick Settings, top-bar items and menus are opt-in, and the new opt-in dock supports looks, magnification, running indicators, Trash, and overview coordination.
- **A more useful closed island and Home.** Date visibility is configurable with fresh-install/upgrade preservation, status icons open their pages, the closed timer has a draining dial and second countdown, DND uses a crossed-out bell, and Home cards use balanced rows with Music weighted as two slots.
- **Media, Timer, Calendar, Call, and Devices updates.** Optional cava-driven bars and album-cover hiding are additive, failed covers retry with capped backoff, and a hung MPRIS player is isolated from healthy players. Timer gains page presets and legacy auto-start settlement, Calendar gains a timetable and current-time rules, Call gains labelled controls and a fallback frame, and Devices gains an opt-in tiled layout.
- **Notifications, Apps, Clipboard, and Vitals redesigns.** Notifications gain urgency styling, fold/clear and swipe dismissal, replace/transient updates, and draggable alerts. Apps bars use icon colours and Clipboard shows source app/age. Vitals gains CPU/memory/GPU/network cards, bounded graphs, explicit unavailable-versus-zero states, and sampling only while a visible consumer needs it; Notchfolk's additional More metrics remain.
- **Vertical Clipboard and independent paste.** Clipboard supports horizontal/vertical layouts, one to three columns, saved dimensions, two-dimensional keyboard navigation, and proportional image previews. Keyboard and mouse auto-paste are independent, with mouse paste off by default and existing privacy guards intact.
- **GNOME clock preservation and Settings previews.** `keep-gnome-clock` can leave GNOME's clock in the bar and restore its exact placement later. `preview-settings=true` maps every public key to a bounded page preview or an explicit no-preview decision, including Notchfolk-only pages and provider/route/thinking exclusions.
- **NixOS, Home Manager, and Bluetooth guidance.** A local-checkout flake provides the Notchfolk package and both declarative modules; NixOS uses system dconf and Home Manager writes only absent settings. The README also documents BlueZ/WirePlumber recovery for headsets that report no battery information.

### Changed

- **Settings are organized by purpose.** Nine top-level pages replace the catch-all layout while preserving existing deep links and every custom Router/MCP/Daily Life page. About now carries Notchfolk's own logo, name, and version; upstream attribution remains in the repository and licence notices.
- **Two applicable dependency patches.** `env_logger` moves from 0.11.11 to 0.11.13 and `tokio` from 1.54.1 to 1.54.2. `serde` stays at 1.0.230, `ureq` at 3.6.0, and no `jiff` dependency or unrelated lockfile update is added.

### Performance

- **Less Glass, Blur My Shell, text, and calendar work.** Glass-family blur uses a reduced frame and radius with irrelevant-window gating; the optional Blur My Shell target is a cleaned-up sibling below the island rather than a child rescanned with it. Read-only labels drop GNOME's unused text actions without touching selectable Chat text, calendar day-face widgets exist only for busy days, and title alignment reads the date number directly. Hardware performance and shader-output measurements remain a manual verification item, not a claimed benchmark.

### Fixed

- **Bar, dock, screenshot, and session teardown follow the real desktop.** A black island blends only into a genuinely black bar, including an opaque black external bar; running dots follow style and allocation changes, dock corners are clamped on GNOME 46, panel idle work is cancelled at destroy, and screenshot capture waits for geometric rest and one painted frame.
- **Split pills include a timer on its own.** With Split pills on, a running or paused timer gets its own capsule even without music, a call, or a recording. An idle timer still shows no capsule, music alone keeps one pill, and the saved split shape is applied before the initial compact measurement.
- **Isle migration no longer blindly overwrites Notchfolk settings.** Generic and System→Vitals values require a compatible target at its default, explicit user values are preserved even when equal to that default, malformed source values are rejected, missing or incompatible targets stay unchanged, and an unreadable target snapshot fails closed. Raw dconf fallback has no bulk-load path and never flattens nested groups into root keys.

## [1.8.0] - 2026-12-21

### Added

- **The assistant's answer glows as it is written.** The newest words of a streamed answer come in in the island glow's colours and turn white as the writing moves on, and the light bursts up from the bottom edge as the assistant opens and as a file lands on the Shelf, then settles round the edge (ported from upstream 829f294, as it stands in the final upstream tree).
- **Split pills.** Settings → Island → Appearance gains "Split pills" (off by default, the Pill shape only): the first activity and the clock stay together in one pill, and a second and a third activity at once (a call, the music, the timer, in that order after a recording) each take a round capsule of their own beside it, as wide as the pill is tall and 4 px apart, their sign in the middle (a cover there is the ring's size, round). The capsules part once the island rests, joined at first as a drop pinching in two (320 ms); while it moves, and for the open island, the small tab and alerts, it keeps a single outline. The Notch shape keeps every activity in the island. A call in a capsule keeps its mute sign on the main pill's end, so muting stays visible.
- **The clock's seconds, and where the clock sits.** Settings → Appearance gains "Seconds" (As system, Show or Hide: the island's clock and the top bar's show 20:40:15 and turn each second, or follow GNOME's own Seconds setting; times in lists never show seconds), "Show AM/PM" (on: a 12-hour clock keeps its AM or PM; off, it shows 8:40 alone — times in lists keep AM or PM either way), "Clock in the island" (on; off, the closed island keeps its size with the clock's and the date's room left empty, and the open island's header keeps its clock), "Clock in the top bar" (Off, Left or Right: Notchfolk's own clock at that end of the bar, after the items already there and never moving them, hiding by itself while its side is too full and never covering the island; a click opens the Calendar page), "Top bar clock shows" (Time, Day and time, Date and time, or Date only), and "Colour the top bar" (on; off, the bar's colour, transparency and text are left to the theme or another extension, and Notchfolk only sizes it round the island, which then hangs below the bar as a notch).
- **The island follows GNOME's Text Size.** GNOME's own Text Size setting (Accessibility) scales the island with it — every label, icon and CSS length — capped so the open island at its widest and tallest still fits the display (on a narrow display, never below 80% of its usual size).
- **A Home page of cards.** The open island gains a Home tab, first of all: responsive cards that fill the row and wrap to another when one does not fit, each its page's own summary. Settings → Home picks the cards (Notifications, Focus, Reminders and Calendar at first); a card shows only while its page has a tab, and Music's only with a track.
- **Events can be added, edited and removed on the Calendar page.** A new event takes a line as before or the time picker's own start and end; Notchfolk's own events keep their id when changed, and a writable desktop calendar's events are edited or removed through Evolution Data Server — a read-only calendar is refused, a conflict fails rather than merging, and invitations are left alone. Reminder matching reads Evolution's (and GNOME 51's) reminder ids, so a desktop reminder is tied to the event occurrence it belongs to.
- **Lyrics from NetEase Cloud Music too, when LRCLIB has none.** Settings → Alerts → "Lyrics from NetEase too" asks music.163.com for a song LRCLIB missed, sending its title and artist; NetEase's answers are cached apart from LRCLIB's (`~/.cache/notchfolk/lyrics-netease`), and a failed lookup leaves LRCLIB's answer standing. Off until turned on, and greyed out while lyrics are off.
- **The seekbar can wave with the music.** Settings → Alerts → "Seekbar moves with the music" draws the played part of the scrubber as swells as loud as the song, fed by cava (which must be installed; the switch says so when it is not). Cava runs only while a song plays on the open player or lyrics, listens on this computer and sends nothing anywhere; paused, closed or on another page, the line is plain.
- **A pin on the lyrics.** The Music page's lyrics view carries a small pin right of the title that asks for the island's own pin (the header's): one pin, kept in step between the two buttons, lasting one opening as the header's does.
- **The song's title and artist in the closed island** (Settings → Island → "Song title in the island"): while a song plays they take the clock's and the date's place, cut short past 200 px; the karaoke line, when on, keeps the centre to itself.
- **Antigravity, OpenCode and Qwen Code plans on the Usage page.** The Usage page and Settings → AI Usage now cover the backends notchfolkd gained: Antigravity's Gemini, Claude-and-GPT and Argon pools (read with `agy --print /usage` when the page opens), OpenCode Go's limits and Qwen Code's Token and Coding Plan quotas. Each has its own switch, off until turned on, found from its own sign-in (agy's keyring item, OpenCode's `auth.json`/`opencode.db`, Qwen Code's `~/.qwen`); a plan whose switch is off leaves the page and warns for nothing. Settings → AI Usage → Order reorders the plans, Layout shows them one at a time (the default), all in rows, or all side by side, and an Antigravity pool's alert shows Antigravity's own logo and colour rather than the AI its pool is named for.
- **The open island's tabs are yours to shape.** Settings → Appearance gains "Icon-only tabs" (off: no tab says its page's name, the open one's pill rounds its icon alone), "Capture button" (off: a screenshot button beside the assistant's sparkle closes the island and opens GNOME's own screenshot tool) and "Switch tabs on hover" (off: the pointer resting 150 ms on a tab opens its page, never in the first 400 ms after the island opened); Settings → Island → Pages gains arrows to reorder the tabs, with Reset Order putting Notchfolk's own back — the open island and Ctrl+1–9 follow at once, and the Call tab always comes first during a call.
- **Auto-hide can rest as a small tab.** Settings → Appearance → Auto-hide gains "Rest as" (Out of sight, or A small tab): the hidden island shrinks to a flat 64×6 px tab hanging from the top edge, and resting the pointer on it 100 ms opens the island in one move, while a pointer only passing by does not; never a tab over a full-screen app.
- **A push at the top edge reveals the island over a full-screen app.** Settings → Appearance → "Reveal in full screen" (off): pushing the pointer up against the top of a full-screen app shows the island, held for the pointer to come onto it (a second at most) before it hides again.
- **Clear Glass, a third island appearance.** Settings → Island → Appearance gains "Clear Glass" in the Island row, beside Black and Glass: a near-transparent glass that lets most of what is behind show through, keeping the blur and the light-catching edge — one fixed look, the tint slider is Glass's alone.
- **A taller Notifications page, and how long an alert stays.** Settings → Alerts gains "Taller page" (off: the Notifications page opens taller than the others, by up to three notifications) with "Only as tall as needed" (on: it grows by whole cards with the notifications there are, down to the middle of the display; off, it is always at its tallest), and "Show for" (4 seconds at first, from 4 to 8: how long an app's notification alert stays; a critical one stays 20 s and a passing one 2.5 s).
- **The clipboard history stays hidden while sharing, unless you say otherwise.** Settings → Clipboard → "Hide clipboard history while sharing" (on by default, greyed out while the Shelf page or the history is off): while the screen is shared or recorded the cards stay out of the island, and turning it off lets them show, visible to whoever is watching.
- **Vitals gains the GPU and a network history.** The Vitals page shows a GPU row — its busy share and frequency — where a card reports them (AMD's `gpu_busy_percent`, Intel's own counters, NVIDIA's tool where its driver is loaded), and the network's two rates gain a minute's graph, download a filled area and upload a dimmer line, scaled to the window's busiest sample. The storage meters glide to each new sample instead of teleporting, the warning colour following the travelling bar, and a row's figure splits from its detail.
- **Mistral Vibe is an assistant provider.** Settings → Assistant can use Vibe 3.2.1+ through `vibe-acp` over ACP v1, reusing your own Vibe sign-in, configuration, models and sessions. Answers and tool activity stream into the island, PNG input follows the agent's advertised support, and cancellation and workspace-scoped session deletion are supported. Native tools use Notchfolk's approval card (allow once, session-only Always, or deny); Vibe is forced to `ask`, outside-workspace access is denied, and permission bypass, telemetry and update checks are off. See `docs/vibe-acp-provider.md` and SECURITY.md.
- **Pictures can be pasted into a request.** A pasted image rides along with the request to Claude Code, Codex, opencode or Vibe (when its agent advertises image support); the other providers refuse it before anything is saved or sent. The pictures (scaled to 2576 px on the longest side, at most four PNGs of 16 MiB each) and their thumbnails live in `~/.local/share/notchfolk/chat-images`, kept while a chat refers to them — see SECURITY.md.
- **OpenCode 2.x sign-ins and models.** opencode 2 keeps its sign-ins in its database (`opencode.db`) rather than `auth.json`: Notchfolk reads them with `opencode auth export` and shares only API-key and OAuth rows into its own sandbox, so a 2.x sign-in is found and used like a 1.x one, and a sign-in opencode renews during a request is handed back to your own database. The model list comes from 2.x's own API (names, prices, and which models think at medium), and the 1.x catalog is fetched again when a day old. See SECURITY.md for what is copied where.

### Changed

- **Every AI thinks at medium.** One shared effort for every provider, and not a setting: Claude Code gets `--effort medium` (your own effort setting is not read), Codex and Grok move from their old low to medium (the `NOTCHFOLK_CODEX_EFFORT`/`NOTCHFOLK_GROK_EFFORT` overrides are gone), agy's models are listed once each at medium, and opencode 2.x runs a model as `model#medium` where its API says that variant exists. Where a model has no medium, it thinks as it does by default.
- **The assistant's model lists follow your own CLIs.** A catalog's default becomes the model your own CLI uses when the list has it, so Settings' "Default (…)" names what a turn really uses (Codex, agy, Grok); Grok's list is read with any bullet a newer Grok may use (`*`, `-`, `•`); and with a ChatGPT sign-in in opencode, an OpenAI model Codex does not list for the account is not offered, since the request would be refused.
- **The island fits the top bar as it actually is.** The bar's own box is followed — where it runs along the top, including one slid out of sight for a moment, but not one moved to the bottom or kept for the overview alone — the island's room is reserved beside another extension's items so they line up without moving them, and the closed island's signs (cover, ring, bars, icons) shrink to fit a short bar rather than overflowing it.
- **Voice answers grow gently, and the island redraws once per change.** An answer that comes in while the assistant is already showing grows on a gentle height spring that settles without the island spring's overshoot; renders are coalesced, so several changes made as one show once they are all made (opening the voice view and the history included), and a cold chat is warmed up ahead so its first open does less work.

### Fixed

- **Calendar dates keep the day the Date holds after a time-zone change.** Event times, weekday and day labels, and Home's month heading are built from the JavaScript Date's own fields, so the calendar and its alerts do not shift a day while GLib's and JavaScript's zone caches differ (ported from upstream 3f459e2, as it stands in the final upstream tree).
- **A second damaged settings file no longer overwrites the first backup.** Corrupt store files now use the first free of ten `.corrupt` backup names instead of always the same one, and the daemon's `dirs` (7) and `qrcode` (0.15) dependencies are updated with compatible lockfile changes.
- **The assistant's glow is sharp at the edge and smooth inwards, and the glass does less work.** The edge glow is worked out per pixel (a crisp line at the edge, a smooth fall inwards, a touch of noise against banding), with a bloom that rides the motion; the glass backdrop blurs over a frame kept still as the island settles — where it rests, where it is and as far as it may overshoot, let go in steps while it shrinks — leaves out windows wholly covered by others, and copies the overview itself while it is up (ported from upstream dd29447, 829f294 and 1ba509d, as they stand in the final upstream tree).
- **A song's elapsed and remaining times show the player's own second.** The times turn just after the shown second does (never "-0:00" while the song plays), and new lyrics fade in over 320 ms rather than appearing at once. The music bars share one timer between every set on show.
- **The microphone starts on older PipeWire too.** `pw-record --help` is asked once whether it lists `--raw`, and the flag is passed only where it exists: PipeWire 1.0 (Ubuntu 24.04) refuses the option, and asking for it there meant the recorder never started at all. The daemon's HTTP library is updated to ureq 3.6.0 (from 3.5.1).
- **A refused model stays refused, and a hung helper is killed with its group.** A model the AI refuses is left out of Settings' list for a week, then offered again (a plan may have changed meanwhile), and the next request answers with the provider's own default; opencode's model listing and version checks run in a process group of their own, killed whole after a bounded wait instead of hanging.
- **Picking stays inside the island's own shape.** Every shape and body pick box is clipped to the island's actual allocation, so rows of the drawn shape can no longer cover the native terminal's input area and intercept its typing and selection.
- **Teardown and signals are guarded.** The island's destroy paths stop following the focus window, read what they need lazily and disconnect once, without post-destroy actor reads; the window group's visibility re-syncs fullscreen (the overview over a full-screen app); and notchfolkd skips a player's property changes it never shows instead of reading the player again for them.
- **Notifications, battery and lists are polished.** The Notifications list shows up to 50 rows progressively, with bounded text layout, row reuse and whole-row snapping; a device's battery is a drawn pill with the percentage inside, on the Bluetooth and USB cards alike; text is cut at a word boundary rather than mid-word; an alert hung from the notch keeps crisp corners however tall it is, a copy on another display shows the alert only where no full-screen app takes that display (unless Settings allow it), and the timer ring refreshes on the minute's turn; the charging bolt is Notchfolk's own icon, not the Isle one embedded by mistake.
- **Documentation captions treat tab text as text.** The documentation island builds captions with DOM text nodes instead of `innerHTML`, so markup in a label cannot be reinterpreted as HTML (CodeQL #40); a payload regression test covers it.
- **The glow test helper strips nested tags completely.** Its tag replacement repeats to a fixed point rather than leaving markup after one pass (CodeQL #43).
- **Smaller fixes.** Grok's usage reads only x.ai/grok.com sign-ins (a third-party session in its `auth.json`, such as Cursor's, made the billing proxy refuse the token); a reminder's strike-through is measured at the display's own scale, so it fits the title on a 200% display; the seekbar and volume stay white on translucent looks; the clipboard's arrows choose a card, also among those a search shows; and GNOME's calendar no longer opens and sticks from the arrow keys or the pointer while Notchfolk hides the clock.

## [1.7.11] - 2026-12-17

### Fixed

- **A photo came out black, because it kept the camera's first frame.** A still grab reads one frame and stops, and the camera's auto exposure starts dark: measured on the laptop this was reported from, frame 1 was mean 1.2% brightness and frame 15 (about 0.5 s) was 12.5%, so the photo was practically black. The live preview never showed this because its stream stays open, so exposure settles while it runs. The grab now discards frames until 0.6 s have passed and keeps the first one after that, so a photo is as bright as the preview beside it.

## [1.7.10] - 2026-12-16

### Fixed

- **The live preview still juddered, because its frames arrived in pairs and stopped in dim light.** It streamed at 3 fps, so movement read as a slideshow; it now asks for 30 fps at 640×480, the rate the camera does at that size and about a fifth of one core. Two things outside ffmpeg's arguments broke that rate: the service's 50 ms timer slack made ffmpeg write two frames every ~60 ms instead of one every 33 ms, and `exposure_dynamic_framerate` stretched each frame to ~100 ms in dim light. The ffmpeg child resets its slack to 50 µs, and the daemon writes `V4L2_CID_EXPOSURE_AUTO_PRIORITY` to 0 before opening the stream. The page checks for a new JPEG every 10 ms, reads `time::modified-usec` as the uint32 it is so every frame is seen, and lets the GPU scale a covering actor instead of cropping and scaling each frame in GdkPixbuf (~60 ms a frame). The camera page is 480 px tall (540 on Large), with its bar at the foot and its hint pill at the top.
- **Every two seconds the camera preview froze for about 300 ms.** The vitals sampler read CPU counters 250 ms apart with a blocking sleep on the daemon's single runtime thread, so preview writes and D-Bus stopped for the whole wait. The wait is an async timer now, and a regression test checks that a vitals sample cannot hold the runtime for 100 ms.
- **A new login could skip the greeting on a machine left running.** The greeting note was a plain file in `/run/user`, which outlives a logout there, so the next Shell thought it had already greeted. The note now records the Shell's start time from `/proc/self/stat`, so a new login greets again and a rebuild of the extension does not. A greeting held back by an alert asks again when the alert goes.

## [1.7.9] - 2026-12-15

### Fixed

- **The live preview never showed a picture because the path it was given was a list.** A D-Bus method's out
  values come back from GJS's proxy wrapper as an array — one element for the one string these methods answer
  with — so `StartPreview` answered `['/home/…/camera-preview.jpg']`, and the page kept the array as its path.
  `Gio.File.new_for_path()` refuses an array, so every tick threw, and the pill said, truthfully and uselessly,
  *the frame could not be read: expected type string for argument 'path' got the array*. The daemon was writing
  good frames the whole time. The answer is unwrapped to one name now, and the last line before Gio refuses
  anything that is not a name, so a shape from the bus can never be the explanation for a missing picture again.
- **The preview asks the camera for its own compressed format.** `ffmpeg -f v4l2 -list_formats all` on the machine
  this was reported from lists `Raw: yuyv422` and `Compressed: mjpeg` at 640×480, and a v4l2 open that names no
  format is given the driver's default — the raw one: 614 400 bytes a frame read off the wire, converted and
  JPEG-encoded in software, where the camera already has a JPEG encoder. Both the stream and the still-grab
  fallback ask for `-input_format mjpeg` now; a camera that will not take it is asked plainly from then on, so
  nothing that worked before stops.
- **The greeting is the island's very first shape, not a word that lands on the notch.** The last attempt asked
  for it before the *first render it controlled*, but the resting notch had already been drawn a build step
  earlier, and the pages load in between: at a login the notch came up, then seconds later the word appeared on
  it, and after a lock and unlock the word did not appear at all. The greeting is now decided at the one moment
  the island shows its first shape, before any page is imported, and the word is drawn from its own size there —
  the notch follows it. Its three seconds start when the build is over and the word is still up, so a slow load
  can no longer spend the greeting it is delaying; a build that never finishes still lets go of it after 15 s.
- **The load is timed, because "the load is heavy" has been reported five times and never measured.** The start,
  the end of the pages and the end of the load are logged with their milliseconds to `~/.cache/notchfolk/hello.log`,
  any build step that holds the Shell for 250 ms or more is named, and so is every session-mode change — an
  unlock the Shell never announced looked exactly like an unlock it announced and was not greeted at.

## [1.7.8] - 2026-12-15

### Fixed

- **The greeting is the island's first scene, not the notch with the word on top of it.** It was asked for half a
  second after the island was built, so at a login the notch appeared first and the word landed on it. It is asked
  for before the first render now: the shape that appears is the word, and the notch comes after it. An arrival
  that lands on a busy island still waits for it, and the unlock re-arms it as before.
- **The greeting's log is in a place that can be read.** The first attempt used `console.debug`, which GJS drops
  unless `G_MESSAGES_DEBUG` is set: the journal had nothing at all, so the very line meant to explain a missing
  greeting was itself missing. It is `console.log` now — the journal keeps it — and it is also written to
  `~/.cache/notchfolk/hello.log`, forty lines, so it can be read without knowing which unit the Shell runs as.

## [1.7.6] - 2026-12-15

### Fixed

- **The camera page's heat, found at last: the sensor was being read at its largest size, continuously.** Every
  preview frame was its own `ffmpeg` opened on the device with no `-video_size`, and a v4l2 open that says nothing
  takes whatever the device offers — a laptop camera's largest mode. And because a grab takes longer than the
  interval between frames, the "pause" was always zero: the sensor streamed at full resolution, back to back, for
  as long as the page was open. That is what took a machine to 90 °C, and re-pacing the same grabs could not have
  fixed it. The preview is now **one long-lived `ffmpeg`**, holding the device, asked for 640×480 at 3 frames a
  second, its MJPEG images written to the JPEG the page reads as they complete; a camera that gives that stream
  nothing falls back to the still grabs a photo is, now asking for 640×480 too and pausing a whole interval
  between them.
- **A live preview of a black picture said nothing.** A camera behind a closed shutter, a cover or a privacy
  switch sends black frames, and a preview of black reads exactly like a preview that does not work. A run of
  near-black frames now says so: *the camera is sending a black picture — check its cover or shutter*.
- **A picture that is starting is no longer a picture with nothing to read.** `StartPreview` cleared the frame
  file before taking a new one, so between two starts the page had a path, no file, and said it could read none
  of the 2689 bytes the daemon had written — a good picture blinking to black, reported as a camera that wrote no
  frame. The last frame is kept until a new one lands, and cleared only when it is older than ten seconds, so
  yesterday's picture is never shown as the camera. A frame the page cannot read now says what Gio said
  (`the frame could not be read: …`) instead of failing in silence.
- **The greeting says why it did not come.** Every decision now leaves a line in the Shell's own journal —
  already said, the island was not ready, `hello-greeting` is off in Settings, painted after N ms, never painted —
  so a greeting that does not appear can be asked why instead of guessed at.

## [1.7.5] - 2026-12-15

### Fixed

- **The greeting's time starts when the word is on screen, not when it is asked for.** At a login the Shell is
  still laying out everything it owns, and the three seconds ran from the ask: a slow first paint spent them,
  and the greeting was only ever seen when Settings → Show asked for it later, on a machine that had settled.
  The word's time now starts once it is mapped with a size (looked for every 100 ms, for up to 6 s, and let go
  if the island never shows it), and an arrival that lands on a busy island is looked for again for up to ten
  seconds rather than four.
- **The camera says which half failed, and which build it is talking to.** "The camera wrote no frame" with an
  empty journal answered nothing at all: the page's own sentence, and nothing in the log saying a preview had
  ever been asked for. `Camera1.State` now carries the service's own `version` and `frame_bytes` — what the
  daemon itself put in the preview file — and the page uses them in that order: the daemon's words, then how
  much it wrote, then `notchfolkd is 1.7.3 and Notchfolk is 1.7.5 — restart notchfolkd` when the service is not
  the build the extension was made beside. A service kept running across an update breaks a preview in ways its
  own log cannot describe, because the old code is what runs; now it names itself. `StartPreview` also says
  itself in the journal — the ask and its node, a refusal of the first frame, and the first frame that landed
  with its size and path — so "the logs are empty" can no longer be true of a camera page that was opened.

## [1.7.4] - 2026-12-15

### Fixed

- **The camera page stopped cooking the laptop.** The preview is one `ffmpeg` per frame, and it was being run
  eight times a second at the sensor's own size, then decoded and scaled again by the page: an open camera
  page held a whole core and took a machine to 90 °C. The daemon now takes two and a half frames a second
  (400 ms apart), downscaled to 640 px wide inside `ffmpeg`, and waits two seconds after a grab the camera
  refused instead of asking again at once; a preview grab also gets its own four-second timeout, not the
  photo's fifteen, because a camera that answers nothing spent fifteen seconds of `ffmpeg` polling the device
  before coming back for more. The page looks for a frame every 250 ms instead of every 125 ms. The waits
  are slept in short slices and give up when the preview is told to stop, so a photo — which stops the
  preview first and then waits for it — is not held behind a dead camera's backoff.
- **A camera that gives nothing says so, in words.** A grab that exited nought having written an empty file
  was counted as a frame, so the page showed a black preview and then guessed at its own sentence. An empty
  file is now a refusal — `the camera wrote an empty frame`, with ffmpeg's own last line when it left one —
  and a silent `ffmpeg` is quoted with its exit status rather than an empty message. The page keeps the
  daemon's words from the answer that failed, not only from the state that follows it, and says them again
  when they change, so a still-blank preview is a readable reason rather than "The camera wrote no frame".
  A pill the page clears itself (the camera turned off) forgets what it was saying, so the same cause coming
  back is said again instead of being taken for a reason already up.
  Each refusal is also written to the journal once per change.
- **The greeting comes back after a lock.** It was noted once per session, and the note was a file in the
  runtime directory — which a login empties and a lock does not. Notchfolk runs on the lock screen
  (`unlock-dialog`), so nothing reloads it at an unlock either: the greeting was spent for the rest of the
  session, and the report was a locked screen that came back to a plain island. The note is now lifted when
  the screen unlocks, and the word is said once the island is up again: hello for a login, hello for a lock
  and unlock, and still one word per arrival rather than one per rebuild of the island. An arrival that
  lands on a busy island — an alert still up, the island already open, a full-screen app — is looked for
  again a few times over the next few seconds rather than lost, and let go if the island stays busy.

## [1.7.3] - 2026-12-14

### Fixed

- **The greeting is fitted to its box the way this Shell understands.** 1.7.2 asked for
  `background-size: 100% 100%`, and St drops a size it cannot parse: every letter painted at the drawing's
  natural size, so the pill was a handful of shifted fragments — which is what the report showed. Each letter
  is now fitted with `contain`, the sizing the rest of this Shell already relies on, in a box of the letter's
  own aspect; the word's flatter-than-the-drawing shape is one `scale_y` on the container the four letters
  sit in, a paint transform rather than a size the CSS parser has to understand. Nothing is clipped, no
  percentage is asked for, and the word is whole before anything animates.
- **The camera's preview is made of still grabs.** 1.7.2 asked `ffmpeg` for a stream and waited for a frame;
  on the camera that reported it the stream opened, said nothing, and wrote no file at all — while every
  photo it took worked. The preview is now the same still grab a photo is, taken again every few frames'
  while and renamed into place, so a reader never sees half a frame and the picture moves without a stream
  that may never deliver. `StartPreview` takes one frame before it answers, so its answer is a picture the
  page can read; a grab that refuses becomes the state's own words, cleared by the next frame that lands. The
  page checks the file is there and has something in it before it decodes, and says a frame will not decode
  only when a real frame will not.

## [1.7.2] - 2026-12-14

### Fixed

- **The greeting paints, on every Shell.** 1.7.0 and 1.7.1 wrote the word by clipping it with Clutter's
  `set_clip` — first to a width read from an allocation that did not exist yet, then to a width of its own —
  and on the machine that reported it nothing painted at all: the island sat empty at exactly the size it
  should have been. The clip is gone. Each letter is now one widget the size of its own ink, with that
  letter's drawing stretched over it, and the four placed where the word puts them: what paints is the
  child's own allocation, which every St widget paints. For that the letter files are cropped to their ink
  (a test holds the crops and the code together), and the reveal is a staggered fade and a small growth —
  the one animation primitive this Shell runs everywhere — so a Shell where the animation does not run, or
  where animations are off, still says hello, whole.
- **And the greeting is bigger.** The wordmark is 320 px in a 352 px island (280 in 312, and 220 in 252 in
  1.7.0): the same shape — 2.48:1 — drawn 14% larger, so the hello reads as a greeting rather than as a
  label. The letter box is the ink of its own letter, so the whole of the extra size goes to the letters.
- **The camera says which half is at fault.** `StartPreview` waited only for a live `ffmpeg`, so a device
  that accepts the open and then delivers no frames left an empty JPEG behind — and the page, reading it,
  said "the preview frame would not decode", which is a guess about the wrong half. The daemon now waits up
  to 2 s for a first frame **and a child still running to write the next one**, clears the last preview's
  frame before it starts (so a stale picture is never shown as live), keeps the child's last `stderr` line,
  and refuses with it: `the camera wrote no frame`, or ffmpeg's own words. A device that delivers one frame
  and then dies is a frozen picture reported as live no longer. The page checks that a frame is there and has something in it before it decodes, and
  says "The camera's frame would not decode" only when a real frame will not decode.

## [1.7.1] - 2026-12-14

### Changed

- **The greeting is wider.** The wordmark is 280 px in a 312 px island (220 in 252 in
  1.7.0): a greeting, not a label. It is drawn flatter to pay for most of that width —
  0.72 of the script's own proportion against 0.86 — so 60 px of width cost 6 px of height:
  the word is 96 px tall against 90, the island 128 against 122, 2.44:1 where it was 2.07:1.

### Fixed

- **The greeting paints nothing on the first showing.** 1.7.0 wrote the word by clipping
  each letter to the width the letter had been *given*, read back from its allocation —
  and the greeting is written the moment it shows, before the first layout has run. Every
  clip came out with no width: the island appeared, empty, and only a second showing (its
  letters allocated by then) said hello. The clips are now drawn from the size the view
  sets, and each letter's reveal window covers its ink whole, so no first or last stroke is
  cut away as it is written.
- **The camera's live preview shows.** The page uploaded each frame with the GNOME 48 signature of
  `St.ImageContent` on every Shell, and 46 and 47 take it without the `Cogl.Context` — a `TypeError`
  on every frame, which the page read as "Preview failed" and answered by stopping the preview for
  good. Both shapes are tried now, `set_bytes` before `set_data`, so a frame is uploaded by whichever
  this Shell takes. The page also reads the JPEG `StartPreview` *answered* with instead of waiting for
  the state to carry it, crops to the page when its box has not been laid out yet, and says so in
  words — "The camera started no preview" — where it used to keep a black rectangle with nothing to
  read and nothing to press.
- **The preview moves eight times a second, not once.** The key a frame is re-read by came from
  `time::modified`, whose whole seconds made seven frames of every eight look like the one before
  them; it comes from `time::modified-usec` now.
- **A preview ffmpeg that died is restarted.** The daemon answered "already running" for a child that
  had exited, so the page held a still frame and never asked again; `StartPreview` reaps it and starts
  the picture over.

## [1.7.0] - 2026-12-14

### Added

- **Settings → Look: a Show button beside Hello greeting.** The island greets once a
  session, so a second look has to be asked for; the button asks.

### Changed

- **The greeting sits wider and shorter.** The wordmark is 220 px in a 252 px island,
  drawn a little flatter than the script's own proportion, with 16 px round it instead
  of 20: it reads as part of the island rather than hanging below it.
- **The greeting writes itself.** Each letter is revealed across its own stroke, the way a pen
  would, rather than fading in and growing; a letter takes 480 ms, 200 ms after the one before
  it (350 and 130 before), so the four take ~1.1 s instead of ~0.7, and the word rests in view
  for 3 s in all, not 2.5.

### Fixed

- **The camera's picture starts by itself.** A page opened while the daemon's probe had
  run before the camera answered — at login, on a slow one — stayed black until a
  button asked again; the page now asks again every 4 s, ten times at most, and stops
  the moment a preview runs.
- **Hello once per session, not once per rebuild.** Locking and unlocking no longer
  greets twice: the greeting writes its marker in the session's runtime directory,
  which a logout clears and a lock does not.

## [1.6.0] - 2026-12-13

### Added

- **Hello, once per load.** The island greets you the first time it is built: "hello"
  in a flowing script, white, its letters fading and growing in one by one, up for
  2.5 s or until the island is opened, clicked away or an alert comes (Dancing Script,
  OFL, drawn as paths — one per letter — since Pango's font loading needs GNOME 47 and
  Notchfolk runs on 46 too). Off with Settings → Hello greeting.
- **Island sounds.** Island gestures answer in audio: a swell as it opens, the reverse
  as it closes, a tick as a tab turns, a click as a control is pressed, a pop as a
  message goes, and a two-note chime as the assistant answers. Successful water
  and meal logs also get a clear glug and a rounded bite/crunch. Never stacked (nothing within
  80 ms of the last), silent under Do Not Disturb and on the lock screen, with one
  switch for all of them (Settings → Alerts), on by default but mastered quiet.
  The sounds are Notchfolk's own synthesis, CC0.
- **Terminal.** Run a shell inside the island. Pin it above other windows while
  you work, switch pages without ending the job, or move the shell to a desktop
  terminal from its header.
- **Camera — a photo, or a video, with the computer's camera.** A page in the expanded island (off by default; turn it on in Settings → Pages): a live preview filling the page, a shutter button for a photo, a record button that starts and stops a video, and the last capture as a thumbnail — tap it and it opens in the default viewer. The daemon owns capture (`Camera1` over ffmpeg, as the spoken-reply decode does): a photo is one frame, a video is libx264 (or mpeg4 when libx264 is not there), saved in Pictures as `notchfolk-YYYYMMDD-HHMMSS-photo.jpg` / `-video.mp4`, and the preview is a still grab, renamed into place in the cache dir a few times a second. No camera or no ffmpeg is said in the page's own words, never a blank page; a capture lights the privacy dot, as it should. The preview stops while a photo is taken, and starts again after; a recording writes it itself, so the picture keeps moving while it records, and the video carries the microphone when there is one (a machine with none records silently). The bar's two ends weigh the same, so the shutter stays centred, and a page that cannot show the preview says why in a pill over the picture instead of moving it.

### Changed

- **The chat and the speech each have their own API key.** The chat key lives in
  Settings → Assistant and is saved to ~/.config/notchfolk/ai.env; the speech router
  keeps its key in the keyring, and Settings now labels it Speech API key. The speech
  key is never sent to the chat gateway. Anyone who previously relied on the speech key
  standing in for the chat key must set the Chat API key once.

## [1.5.0] - 2026-11-13

### Added

- **Vitals — the machine's own pulse in the island.** A page in the expanded island:
  the CPU load and the temperature (colour-coded, its band in words) big with the last
  minute of load drawn as a sparkline between them; each core a bar; the load averages
  and the process count; memory, swap and disk as bars with their bytes; the network's
  rates, the battery and the uptime. The daemon samples every vital itself every 2 s
  from `/proc`, `sysfs` and `df` — uptime, load, processes and the CPU's frequency
  included — and publishes them over D-Bus as the weather is. The page grows a little
  above the base height for its content, and (optionally, off by default) one vital
  rides the closed island beside the wave
  (issues #104-#109, plan: `docs/vitals-spec.md`). One less extension on the machine.
- **The world MCP: the Skills domain.** The world knows how to do things: the skill trees on
  the machine (two roots of the user's own configuration), read directly - seven read-only
  tools on the default key's skills:read: the list and the search of the catalogue, a skill
  whole with its files, a file read (credential-like files refused on sight), the stats, and
  the index's refresh. A tree that is not there is skipped; none at all, the domain is not
  offered.
- **The world MCP: the Office domain.** The world makes documents: one tool,
  office_create_document, behind its own scope - the resident OfficeCLI binary proxied over
  stdio, its subprocess kept warm across calls; no shell, no system access, paths under the
  user's home or /tmp. The binary absent, the domain is not offered.
- **The world MCP: the Composio domain.** The world reaches your accounts - mail and drive,
  the only cloud-touching value in the set. Four read-only tools (search and read mail,
  search and read drive) on the default key; four behind composio:write (send and delete
  mail, share and write drive). The local CLI is the only process that leaves the machine;
  authentication is Composio's own OAuth, never a token in the keyring; slugs resolve at
  runtime through the CLI's own search, cached. The CLI absent, the domain is not offered.

- **The pin: keep the open island open.** The header's pin holds the island open when the
  pointer leaves - for reading lyrics, watching a timer, or dragging files to the shelf
  while working in another window. Pressed again it unpins; Esc and the pages' own closes
  still close; and a pin lasts one opening only - the next time the island opens, it is
  unpinned (issue #91).

- **The karaoke compact.** While the Music page's Karaoke switch is on, a song plays and its
  lyrics are synced, the closed island's centre becomes the line being sung - the cover left,
  the wave right, the clock and the date waiting. The line fades between lines, ellipsizes
  when one runs long, and keeps the assistant's own click: nothing the mode shows costs the
  assistant its home. Off, paused, or a song without synced lyrics, the closed island is
  exactly what it is without it.
- **Weather reads in your own unit.** Settings → Weather carries the temperature unit -
  auto (the locale's own), Celsius or Fahrenheit - and the page, the alert and the closed
  island follow it (issue #112).
- **The shelf's Files row scrolls, and its capacity is yours.** A row of files longer
  than the shelf's width scrolls instead of overflowing, and Settings → Shelf carries
  how many files the shelf holds - set it free, from a handful to as many as the row
  can scroll through (PR #117).
- **The chat's own close.** A conversation open above the pill carries its close in its
  header - one × where there was none, and never two. A new chat opens in the chat's own
  layout (the header, the empty list, the entry field as the input), not a small floating
  field; and the History list carries the conversation going on.
- **Settings carries the world.** The three MCP domains have their own face in
  Settings: the scope picker for each (the default key, or a scope of its own) and a
  switch for every backend, so the world offers only what is turned on and what it can
  reach.
- **The Router page tells its own time.** The Today / 24h / 7d periods are the island's own
  segmented toggle (the Apps page's own shape), the page grows for its content, and the
  recent requests scroll when they run past the room.
- **The Prayer page knows the time of day.** The next prayer's card carries the sky it falls
  in - dawn for Subuh, sun for Dzuhur, afternoon for Ashar, sunset for Maghrib, night for
  Isya - beside its UP NEXT eyebrow.

- The model row in Settings says it is fetching while the router thinks - no silent
  wait for a list that is on its way.

### Fixed

- **Settings opens without waiting.** The model lists load asynchronously - the
  window never hangs while a provider thinks - one fetch per provider per window
  (not one per row), a late list lands on the row safely, and the row says it is
  fetching while the answer is on its way.
- The karaoke line centres in the width its last long line held: a short line after a long
  one no longer leaves a dead wing between the word and the wave.
- The vitals and the router pages grow at build time, not only when Large toggles - their
  content no longer clips at the base height.
- The new chat's entry field stays in view: the "Started a new chat" note above it is
  measured with it.

## [1.4.0] - 2026-11-12

### Added

- **The world MCP: the Memory domain whole.** The Hindsight backend's 39 tools (1.3.0's
  release) now stand beside the Obsidian backend's 16 - notes, and memory's fallback: the
  overview, the guide, the sync status, search, list, read, recent, backlinks, the templates
  and the workflow skills to read; create, update, patch and move to write (create never
  overwrites, updates and moves require the current SHA-256, there is no delete - archive or
  move instead). Every path through one gate: vault-relative only, no `..`, no hidden parts,
  no symlinks, the private internals never reachable. Offered only when a vault answers.
- **One endpoint, one place: the Base URL and the API key are shared by the assistant's
  chat and its speech.** The compatible-API provider had a row for its model and none for its
  endpoint - the base URL and the API key lived in ~/.config/notchfolk/ai.env, edited by hand -
  and the speech side kept its own router URL and key, two of everything for what is one
  endpoint. Settings → Assistant carries one Base URL row and one API key row, always
  visible beside the model: the URL feeds speech from the setting it always read and chat
  through ai.env (chmod 600, written by the row itself), the key lives
  in the desktop's secret store as it already did. The model choices stay their own - the chat's
  model id, the speech-to-text model, the text-to-speech model. And speech may live elsewhere:
  a Speech base URL row overrides the shared one when the chat rides an official provider
  (DeepSeek carries no speech endpoints) while speech sits on another endpoint - empty follows
  the shared, as it does for those who never need the difference. The chat's own key (ai.env)
  wins over the shared one, for the same difference on the key side. The ai.env file still
  works for those who set it before the rows existed.
- **The Weather page grows its forecast and the earth.** The next hours walk a drawn curve -
  the Prayer page's arc, for the sky - each hour its temperature, the warmest hour lit; the
  days beneath (five of them, today first, each its warmest and coldest, from met.no's
  forecast); and the earthquakes near the chosen city - BMKG for Indonesia, USGS for
  everywhere else and for the gaps, each with its magnitude, where it sat, how deep and
  when, refreshed every 15 minutes while the page is open. The page names its sources at
  the foot, as the Prayer page names Kemenag.
  And the Settings catch up with the page: its switch sits in the Pages group with every other
  tab, and it takes a shortcut of its own (Settings → Shortcuts) to open from anywhere.

### Fixed

- **The Weather page's hero renders.** Its paint called `addColorStopRgb`, a method the
  Cairo binding does not carry - its names are `addColorStopRGB`/`addColorStopRGBA` - so
  every paint threw and the hero (the disc, the temperature, the summary) stayed empty
  while the location and the facts around it rendered alone. The paint follows the Prayer
  page's pattern now, guards first (issue #85).
- **The Weather page's forecast has its times.** The hours were read with `get_timestamp`,
  a method GWeather does not carry - every slice answered no hour, and the curve, its
  labels and the days hid themselves. The slice's own update time is the hour it is for,
  and the page grows for the sections it shows instead of cutting its bottom (the Shelf
  page's pattern).
- **The assistant's endpoint reaches the daemon.** Two faults under "No AI is set up" with
  everything green in Settings: `ai.env` was chmod'ed with `GLib.chmod`, a function GJS does
  not carry, and landed world-readable - which notchfolkd refuses to read; and the Base URL
  row wrote the file only on its own change, so a URL that was already there never reached
  it. The file lands 0o600 through Gio's own attribute, and the URL syncs whenever the
  compatible provider is the one picked.
- **The Weather tab's icon fills while its page is open**, and the quake section's
  container is no longer shadowed by its watcher (the page crashed on open until it was).
- **The installer restarts the daemon**, so what was just installed is what answers - and
  a restart that fails says so instead of passing silently.

## [1.3.0] - 2026-11-11

### Added

- **The world MCP: the System and Browser domains.** The MCP server learns domains beyond the
  island's own data. The System domain (14 tools) maintains the machine: stats, logs, file
  listing, reading, search, process listing and toolchain status are read-only on the default
  key; running commands, writing, patching, file operations, service control, killing processes
  and updating the system or a toolchain are restricted behind `system:write`, with the guards
  the reference taught (write roots, blocked commands, kill rules) and `system_update`'s
  check-then-confirm rule. The Browser domain (10 tools) sees and uses the web through a real
  browser: over the Camoufox server's REST contract, or, opt-in, over CDP to a Chromium-family
  browser of the user's own. A domain whose backend is absent is not offered at all, and a
  restricted tool is not visible to a key without its scope.
- **The Weather page.** The sky as a page of its own, like Focus and Calendar: the location,
  the current conditions large (the condition's icon on a drawn sky disc, what it feels like,
  the humidity and the wind beneath), and the next hours as cards, refreshed while the page is
  open. Its switch is the Weather group's own in Settings, with the city beside it.

### Changed

- **The closed island is as quiet as you draw it.** Its statuses are switches in Settings -
  Island: the timer, calls, the unread bell, the paired phone, the AI router and the privacy
  dots. The default is the quiet layout: the assistant in the middle, the clock and its date to
  the left, the music in the corners, nothing else. The weather has left the closed island
  entirely; it lives on the Weather page.
- **The closed island's date is numbers.** "Sen 9 Nov" beside the clock is now "9/11" - the day
  before the month, in the clock's own size and tracking; the pages keep their words.
- **The privacy dots obey their switch, and say what they are.** Their own update had been
  deciding their visibility from what was on, so the switch hands it an empty set when off; the
  open island's dots show the same set as the closed one (the phone share dot had been dropped
  from the open island's set); and the Settings row names each colour: green camera, orange
  microphone, blue screen share, purple phone share.
- **The closed island's ends are flush.** The row's fixed end padding held the cover and the
  bars off the notch's edge; only the pads that balance the sides sit between them and the edge
  now.
- **The Shelf is one row.** Twelve files fill one row from the middle out to the edges, and
  past the width it scrolls - the island no longer grows tall for a second stacked row.
- **The glass bends as a dome.** What is behind the glass island bends across its face, most at
  the rim and flat at the centre, as thick glass does; a glass too small to hold the band gets
  a smaller dome, its height and its bend scaled together.

## [1.2.10] - 2026-11-10

### Added

- **The closed island shows less, by choice.** Settings → Island has a switch each for the
  timer, calls, the unread bell, weather, the paired phone and the AI router. The default is the
  quiet layout: the assistant in the middle, the clock to its left, the weather to its right, the
  cover in the left corner and the bars in the right corner while a song plays. The recording dot
  and a service failure always show.
- **A Devices page of connected Bluetooth devices**, a card each with its battery and level, from
  the daemon's BlueZ watcher. Off until turned on; its tab shows only while a device is connected.
- **The USB devices on the bus, on the same page**: notchfolkd reads them from udev and follows its
  monitor, and each shows its name, what it is (a drive, a keyboard, a mouse, a headset, a camera,
  a phone) and an icon to match. USB carries no battery to read, so a card shows its kind where a
  Bluetooth one shows its level.

### Changed

- **The GSConnect page is now Phone**, as it always was a phone's page: its battery, a ring to find
  it, the clipboard sent over. Its tab, switch and shortcut follow the name.

## [1.2.9] - 2026-11-10

### Fixed

- **Settings opens again.** The Shortcuts group listed a shortcut for every page, including Notchfolk's own
  Calories, Water and Prayer pages, whose keys the schema did not carry: opening Settings answered
  "GSettings key shortcut-calories not found". The three keys are in the schema, and a shortcut set for
  one of those pages now opens it.

## [1.2.8] - 2026-11-10

### Added

- **Pill shape.** Settings → Shape: the island as a round pill floating just below the top bar, on every
  display, or the notch joined to the top as before — the same island either way, black or glass.
- **A shortcut per page.** Settings → Shortcuts: every page can be opened from anywhere with a shortcut
  of its own, recorded in Settings. Super+V opens the page Settings says — the clipboard history by
  default, as before.
- **Size: Large.** Settings → Size: the open island 720 px wide instead of 600, every page taller,
  each laying itself out for the room — a larger cover, timer ring and month, more rows and cards.
- **The island on all displays.** A mirror of the island on every monitor, not only the main one.
- **Bluetooth devices' low battery** warns in the island (20, 10, 5%, once per level on the way down),
  beside the GSConnect device alerts.

### Fixed

- **The installer asks GitHub again** when it times out or is busy for a moment (a 408, 429 or 5xx),
  instead of failing the one-line install.
- **opencode 2: deleting a session** runs with `--standalone`, so it no longer starts a background
  service on a port the user's own may hold.

## [1.2.7] - 2026-11-08

### Fixed

- **Speech recordings are written out.** The speech dump folder is created before writing, so
  `NOTCHFOLK_SPEECH_DUMP` no longer fails silently on a fresh folder; the write runs off the
  async runtime thread.
- **Shortcut labels cannot carry markup.** The key is now the text after the last `>`, with any
  leftover angle brackets stripped, so a label can never contain `<script` (CodeQL #37, #38).

## [1.2.6] - 2026-11-07

### Fixed

- **Spoken replies reach the router, and are heard.** A router that names its voices in the model id
  (ElevenLabs' `el/<model>/<voice>`) takes no separate voice field: sending both left the model bare,
  which it answered with a gateway error. Routers also answer MP3 whatever was asked for, and
  `pw-play` cannot open a pipe, so the reply is decoded with `ffmpeg` into a WAV first, and only once
  `ffmpeg` has finished writing it.

### Documentation

- **Spoken replies are written down.** The assistant guide says what **Speak the replies** needs, how a
  router that names its voices in the model id takes them, why the answer comes back as MP3 and is
  decoded with `ffmpeg`, and where to look when nothing is spoken; the README lists `ffmpeg` with the
  voice assistant's requirements.

## [1.2.5] - 2026-11-07

### Fixed

- **Speech is heard without a pause first.** The room's noise was the tenth percentile of every
  chunk recorded, so a request that began at once filled the recording with the speaker's own
  voice: the noise floor became that voice, and the threshold three times it, which nothing could
  clear. The quietest tenth is averaged instead, so speaking straight away is heard as it is.

## [1.2.4] - 2026-11-07

### Fixed

- **The microphone is heard again.** `pw-record` writes a WAV container to stdout unless told
  otherwise, and the recorder read every byte as a sample: the container and the float samples
  came through as saturated PCM, so every recording looked like noise at full scale and the
  endpointer answered "heard no speech" however loudly one spoke, and however the gain was set.

## [1.2.3] - 2026-11-06

### Changed

- **The log says which speech router it tried, and for how long.** A request that could not reach
  the router now names the URL as the daemon built it and how long it tried, instead of a bare
  error — a refused request, a wrong URL and a network that stalls no longer look the same.

## [1.2.2] - 2026-11-06

### Changed

- **No speech router is assumed either.** The base URL starts empty in Settings too, so a fresh
  install has nothing pointing anywhere until the user fills it in; an empty one leaves the cloud
  engine unconfigured (local whisper answers).

### Fixed

- **The speech router gets one language code, not local Whisper's list.** Settings' language is a
  list local Whisper uses to tell languages apart ("id,en"); sent as-is to the router it was a
  code the router refuses, so a healthy router still failed every request and local Whisper took
  over. Only a list of one is sent now; a longer one is left out, and the router detects the
  language itself.
- The log says why the speech router could not hear it (the error itself, or that it took too
  long), instead of naming neither.

## [1.2.1] - 2026-11-06

### Changed

- **No speech model is assumed any more.** The speech router's models and voice start empty in
  Settings and nothing fills them in behind the user's back: an unset speech-to-text model means
  the cloud engine is not configured (local whisper answers), and an unset text-to-speech model
  or voice means the reply is not spoken.

## [1.2.0] - 2026-11-06

### Added

- **Speech recognition can run on an OpenAI-compatible router**, the default engine: recordings go
  to its `/v1/audio/transcriptions` (the model named in Settings) instead of local whisper.cpp, with the
  base URL, model and API key set in Settings — the key kept in the desktop's secret store, and the
  endpoint paths editable for a router that does not use the OpenAI-compatible ones. Local
  Whisper stays as the offline choice in Settings and takes over by itself when the router cannot
  be reached.
- **The replies can be spoken**, through the same router's `/v1/audio/speech` (model and voice set
  in Settings): the answer is shown in the island all the same, and a request that arrives cuts
  the spoken one short.

## [1.1.0] - 2026-11-07

### Added

- **The last week of shown reminders stays as a history.** A reminder that fired during login,
  or that was simply missed, can still be looked up: the Reminders page has a "Last 7 days"
  section, and agents can read it with the new `list_reminder_history` tool (56 tools now).
  The one-shot island alert is unchanged.

### Fixed

- **opencode 2 works again** (from upstream Isle's PR #45, by AlphaBeast97): the model list
  fills and requests answer, with `--standalone` and the plain `opencode models` output 2.x
  uses, while opencode 1.x keeps its own flags.

## [1.0.2] - 2026-11-05

### Fixed

- **The installer replaces the MCP folder outright**, so an Isle-era `server.py` that reaches the
  data folder can no longer keep serving under the old bus name.
- **The migration now stops and replaces the Cloudflare tunnel service too**, and drops the saved
  update-check state, which names Isle's version sequence and would otherwise offer a
  downgrade-looking "Notchfolk 1.6.0 is out" until the next check.

## [1.0.1] - 2026-11-05

### Fixed

- **The MCP service in the .deb and .rpm packages** carried a literal `@BINDIR@` path, so it
  could not start; the unit is now written with the real path. The tarball install was never
  affected. The AUR package, new in 1.0.1, installs it correctly from the start.

## [1.0.0] - 2026-11-04

The first Notchfolk release, on a fresh version sequence. Upgrading from an Isle
installation is one run of [the migration
script](migrate-from-isle.md) after installing.

### Changed

- **The rebrand is done: Notchfolk's own identifiers everywhere.** The extension is
  `io.galyarderlabs.notchfolk` (schema `org.gnome.shell.extensions.notchfolk`), the daemon
  answers on `io.galyarderlabs.notchfolk.*` as `notchfolkd`, the commands are `notchfolk-setup-voice`,
  `notchfolk-setup-mcp`, `notchfolk-mcp`, `notchfolk-mcp-keygen`, `notchfolk-mcp-tunnel` and
  `notchfolk-charge-limit`, the environment variables are `NOTCHFOLK_MCP_*`, and the data,
  config, cache and state folders are `~/.local/share/notchfolk`, `~/.config/notchfolk`,
  `~/.cache/notchfolk` and `~/.local/state/notchfolk`. Settings, data, keyring credentials
  and services carry over with
  [the one-time migration script](migrate-from-isle.md).

---

# Upstream history (Isle)

Everything from here down is upstream Isle's changelog, kept for reference:
the numbers are Isle's releases, which ran beside Notchfolk's own sequence
above, and their compare links lead to Isle's repository.

## [1.6.1] - 2026-11-04

The first Galyarder Labs release: MCP write tools answer the key they were made for, the agent can read app usage and
the clipboard, and installs and updates come from this repository.

### Fixed

- **MCP write tools honor the key's scopes.** A client key with a write scope can use the matching write tools; the
  `ISLE_MCP_WRITE_TOOLS` allowlist now only governs keyless loopback connections, so enabling write actions when
  making a key is enough.
- **App usage and clipboard reads through the extension.** `get_app_usage`, `search_clipboard` and
  `get_clipboard_text` no longer fail with "only GNOME Shell may call this": the extension answers them in Shell's
  name, and says so plainly when it is not running.
- **`get_latest_update`** read a plain version string as JSON and failed; it now returns the version, or empty.
- **The tarball** was missing `isle-mcp-keygen` and `isle-mcp-tunnel`, so installing it failed.

### Changed

- **Installs and update checks come from this repository (`galyarderlabs/notchfolk`).** An upstream release no longer
  shows up as an update that would overwrite this build.

## [1.6.0] - 2026-11-03

Send files between the Shelf and your phone, auto-hide, alerts over full-screen apps, a black top bar beside
your windows, and opencode in the assistant. Calls, music and notifications behave better too. To update:
click Update on the new-version alert (or Settings → About → Update), then log out and back in.

### Added

- **Send files to and from your phone (#28).** In the Shelf, open Files → Phone and scan the QR code with
  your phone's camera. A page opens in the phone's browser (any phone, nothing to install) where you can save
  the Shelf's files and send photos and files to the Shelf. The island asks before each phone gets in, with a
  4-digit code the phone shows too. Sharing works only on your own network, behind a secret link, and stops
  by itself after 10 idle minutes, when you press Stop, lock the screen, or the network changes. A violet dot
  on the closed island shows while you share. If a firewall (ufw) blocks phones, the island shows the one
  command that lets them in. See SECURITY.md.
- **Save to Downloads.** Files the Shelf keeps itself (from your phone, or a copied picture) have a ↓ button
  that saves a copy in your Downloads folder. It never overwrites a file you have.
- **Auto-hide (#19, #22).** Settings → Appearance → Auto-hide: Always (after the pointer leaves it for a few
  seconds), With the top bar (when another extension hides the top bar), or Beside windows (while a window is
  maximized or reaches the top). Alerts, the open island and the assistant still show. Point at its place in
  the top bar to bring it back. Off by default. Based on Ashish Ranjan's pull request #20, thank you!
- **Alerts over full-screen apps (#22).** Settings → Alerts → Over full-screen apps: notifications, calls and
  timers show over a video or game, then the island hides again. Off by default.
- **Black top bar beside windows (#26).** Settings → Appearance: with a see-through or grey top bar, the bar
  turns black while a window touches it (maximized or tiled to the top), so a bright wallpaper doesn't
  distract you while you work. Off by default.
- **opencode in the assistant (#4).** The fifth AI, found by itself once opencode is installed; pick it in
  Settings → Assistant. The Model list only offers what your opencode can use: the models you used last (the
  last one is the default), those of each provider you signed in to with `opencode auth login` (for example
  GPT with your ChatGPT account), OpenCode's free models, and your Zen or Go plan's. opencode runs in Isle's
  own folders and can't run commands, change files or read your files: like the other AIs it only answers,
  and anything that changes your computer waits for you to press Run. Needs opencode 1.4.8 or newer. There is
  no usage card for it, as OpenCode has no way for apps to read a plan's usage.

### Changed

- **Notifications show more of their text (#29).** Up to three lines under the title, instead of one line cut
  short. Click one to read it all.

### Fixed

- **Calls (#35).** Only a real call shows as a call: a call app (WhatsApp, Telegram, Discord, Zoom, Slack,
  Teams…) or a browser on a call page (Meet, Zoom, Teams…). Dictation, voice assistants, and apps that record
  their own sound (Swiftify's equaliser, visualizers) no longer show a green phone. The call preview shows the
  right window.
- **Music (#36).** A video or voice note in a browser tab (WhatsApp Web, X, YouTube) no longer stays in the
  closed island after it ends. Once it's over, or paused for a minute, the island goes back to the clock, or
  to the song paused in your music app. Songs paused in a music app stay as before. The Music page also has a
  × to hide something paused until it plays again.
- **Notifications.** Every notification can be removed with × or Clear, as in GNOME. One an app keeps (a
  recorder's "Finish Recording") couldn't be before. Turning Notifications off in Settings also removes the
  ones already in the island.
- **Glass (#31).** With the Glass look and a see-through top bar, the bar no longer flickers with Blur my
  Shell's panel blur.
- **Shelf.** Opening the Shelf with files in it no longer shows their names doubled, as if bold, for a moment.
- **Assistant.**
  - Antigravity (agy 1.4 and later) shows as signed in again, with all its models in Settings.
  - When the assistant doesn't catch what you said, the log now says why (#37), without your words. See it
    with `journalctl --user -u isled`.
  - An AI agent's switch in Settings no longer turns itself off at login.
  - Turning the assistant off or on with the island open resizes it at once.
- **Settings.**
  - Changing the clock format updates the Calendar and Usage pages at once.
  - Drop-down choices show in full, nothing is cut in a narrow window, and Settings updates when something
    is changed elsewhere.
  - Rows that don't apply (clipboard history with the Shelf page off, the shortcut with the assistant off)
    are greyed out.
  - "You're up to date" only shows once GitHub has actually answered.
  - Reset all settings resets the timer's lengths too.
- **Uninstall** also removes Isle's folders for Grok and opencode and its other leftovers.

### Performance

As light as 1.5.3. Measured on GNOME 51 with an Intel GPU, the same 22 actions (opening and closing the
island, tabs, lyrics, the assistant, alerts, the Shelf), and each closed island at rest:

| | 1.5.3 | 1.6.0 |
|---|---|---|
| Drawing work per frame (p95), Black | 4.23 ms | 4.58 ms |
| Drawing work per frame (p95), Glass | 4.29 ms | 3.43 ms |
| GNOME Shell CPU while the island works, Black | 17.7 % | 16.2 % |
| GNOME Shell CPU while the island works, Glass | 17.6 % | 14.7 % |
| Closed island with the clock | 4–6 frames a minute | 4–6 frames a minute |
| Closed island with a timer | 62–64 frames a minute | 62 frames a minute |
| isled at rest | 0 wake-ups a minute, 4–8 MB | 0 wake-ups a minute, 4–9 MB |
| isled sharing with a phone connected | – | 16 wake-ups a minute, 0 % CPU, about 9 MB |
| Memory after 100 opens and closes | no leak | no leak |

A few tenths of a millisecond or a point or two of CPU either way is within what one run differs from the
next. What keeps 1.6.0 light:

- Phone sharing runs only while you share: no server, port or timer otherwise, and it stops by itself after 10
  idle minutes. The phone's page asks for news once every 25 seconds and does nothing else in between.
- Auto-hide listens to the window signals Isle already had, with no timer while it is off; the black bar
  beside windows watches windows only while it is turned on.
- Call detection asks PulseAudio once per new stream, shared with the privacy dots, never on a timer.
- opencode runs only while it answers, like the other AIs.

## [1.5.3] - 2026-11-01

A quick fix for 1.5.2's clock. To update: click Update on the new-version alert (or Settings → About →
Update), then log out and back in.

### Fixed

- The island's time no longer shows with the wrong sizes after the clock's format changes while it shows (Settings
  → Appearance → Clock, or GNOME's own 12/24-hour setting): "01:57" could come with its last digit small, or
  "1:57 AM" with a full-size AM, until the next minute. The time and its AM or PM are now two labels, each
  with its own size, in the closed island and the open island's header (#25).

## [1.5.2] - 2026-11-01

Sharp clipboard pictures, AM/PM and a 24/12-hour choice for the island's clock, and Glass no longer makes
apps flicker beside Blur my Shell. To update: click Update on the new-version alert (or Settings → About →
Update), then log out and back in.

### Added

- With a 12-hour clock, the island's time shows AM or PM beside it, a little smaller, in the closed
  island and the open island's header (#25). A Clock choice in Settings → Appearance picks 24-hour
  (20:40) or 12-hour (8:40 PM) for every time Isle shows, or follows GNOME's clock as before.

### Fixed

- Clipboard images are sharp on their cards, also on a 200% display (#24). Thumbnails are made for
  the card's shape at twice its pixels, and a screenshot too small or thin to fill the card (a 1913×56
  strip, a small icon) shows at its own pixels in the middle instead of blown up into a blur. Images
  copied with an earlier version get the new thumbnails by themselves shortly after Isle starts.
- With space below the island (Settings → Appearance), the top bar keeps its height and the closed
  island is a little shorter instead, so the bar's other buttons and icons stay centred (#14).
- A right or middle click on an empty part of the top bar no longer leaves a maximized window following the
  pointer (#27). GNOME 50 and later start that drag with any button; while Isle is on, only the left button
  drags a window down from the bar again, as before GNOME 50.
- The assistant's command card shows whole, with its Run and Deny buttons: after a long run of steps it
  could slip below the island's edge. Beside a card the oldest steps give way (all of them stay in the
  conversation), and each step reads as one plain line, without bold or code marks.
- With the Glass look, apps under the island no longer flicker when Blur my Shell blurs them (its
  "liquid glass" and other pipelines) (#23). Glass copies only an app's own picture to blur behind the
  island, not what other extensions add to its window.

### Performance

As light as 1.5.1 or lighter. Measured on GNOME 51 with an Intel GPU, the same 60 actions three times each
(opening and closing the island, tabs, lyrics, the assistant, alerts, the Shelf), and a minute of each closed
island at rest:

| | 1.5.1 | 1.5.2 |
|---|---|---|
| Drawing work per frame, Black | 3.16 ms | 2.49 ms |
| Drawing work per frame, Glass | 3.42 ms | 3.25 ms |
| GNOME Shell CPU while the island works, Black | 24.2 % | 19.7 % |
| GNOME Shell CPU while the island works, Glass | 25.2 % | 24.4 % |
| Missed frames at 60 Hz, all actions | 9–10 | 9–10 |
| GNOME Shell CPU, closed island with the clock | about 1 % | about 1 % |
| isled at rest | 0 wake-ups a minute, 4–8 MB | 0 wake-ups a minute, 4–8 MB |
| Memory after 100 opens and closes | no leak | no leak |

A point or two of CPU either way is within what one run differs from the next. What keeps 1.5.2 light:

- Glass copies only the picture of the apps that are under the island, not the rest of their windows, so it draws
  less and never sets off another extension's effects a second time.
- Clipboard thumbnails are made by isled on a thread of their own, never in GNOME Shell. They are made once for
  the card's size, so GNOME Shell holds no bigger picture than the card shows; those from an earlier version are
  made again only once, one at a time, 15 seconds after Isle starts.
- AM/PM is part of the clock's own text, redrawn only when the minute changes; the clock choice adds no timer.
- The assistant's card and steps are measured once per change; the steps that give way are only hidden.
- As in 1.5.1, isled sleeps while nothing needs it, and the music bars rest while you are away from the computer.

## [1.5.1] - 2026-10-31

A tidier closed island that fits what it shows, Glass made new with a slider from clear to dark,
lyrics that stay in time for the whole song, a smoother and lighter island, typed timer lengths (thanks
to @Ashishranjan980), and many fixes. To update from 1.5: click Update on the new-version alert (or
Settings → About → Update), then log out and back in.

### Added

- With the island inside the top bar, a little space now stays below it, so it no longer touches
  maximised windows (#14). It is on by default; Settings → Appearance → Space below the island
  turns it off for the earlier look.
- Scrolling or swiping over the open island's tabs changes the page again: one page a swipe or wheel
  click, stopping at the first and last page. Scrolling over a page's own content (lists, lyrics,
  calendar) still never changes the page (#13).
- The timer's Work and Break lengths can be typed: click the minutes, type a number, and Enter or a
  click elsewhere keeps it (Esc restores the old length). Thanks to @Ashishranjan980.
- With the timer as the closed island's only activity, it shows its time left beside the clock:
  dimmed while paused, green on a break (#17).
- With two activities at once, the closed island shows each as one small sign, one on each side of
  the clock (a song's cover, a call's phone, the timer's ring), with the privacy dots beside them, all
  in the one island; anything more is in the open island.

### Changed

- The closed island is as wide as what it shows: its signs sit evenly at both ends, as far in as from
  its top, the clock stays exactly centred (the Do Not Disturb moon sits before it), and it grows or
  shrinks with its content instead of stretching to a fixed width.
- During a call the closed island shows the green phone and the time; the call's length is on the
  Call page.
- The Focus page is called Timer, in its tab, in Settings and in the Pages list; the phase inside it
  still reads Focus (#17). Its lengths hold still from Start until Reset, so a session can't change
  part way.
- Glass is new: clearer and calmer, an even frosted look over light pages, gentle colour over bright
  wallpapers, a clean dark closed island, a soft lit edge, and every button, row, field and alert made
  of the same glass. Toggles that are on take your accent colour; grey text reads better over bright
  windows. Glows follow the island's shape on Black and Glass alike. Your Glass setting from 1.5
  carries over.
- A Glass slider in Settings → Appearance runs from clear glass to dark smoked glass, as GNOME's own
  blurred menus: what is behind dimmed, its colour kept, never a flat grey. Its buttons, rows and
  fields follow it. Rows, cards and fields are plain fills, never outlined boxes, on Black and Glass
  alike.
- The open island's pages have the same room on every side, rows and columns line up across each
  page, and buttons and switches come in one size each. Super+V moved to Clipboard History and the
  privacy dots to Appearance in Settings.

### Performance

Smoother and lighter. The island's shape and the assistant's light are drawn on the graphics card
rather than redrawn each frame, the island widens in whole pixels so text stays sharp, lyrics draw
only the lines in view, the Shelf and Notifications are ready before you switch to them, and isled
sleeps while nothing needs it. Measured on GNOME 51 with an Intel GPU, before and after:

| | 1.5.0 | 1.5.1 |
|---|---|---|
| Opening lyrics, slowest first frame | 47–50 ms | 14–16 ms |
| GNOME Shell CPU while a song plays | 15–17 % | 13–14 % |
| Opening the Shelf or Notifications the first time | 40–54 ms | 7–20 ms |
| Missed frames at 144 Hz (Glass, one set of actions) | 45–55 | 20–35 |
| Drawing work per frame while the island animates | 0.5–0.75 ms | 0.18–0.29 ms |
| Music bars, drawing per frame | 1.35 ms | 0.9 ms |
| GNOME Shell CPU with the assistant open | 24–32 % | 15–20 % |
| Frames that shimmer while the island widens | 21–36 | 0 |
| isled wake-ups a minute while idle | 6–16 | 0 |
| Memory after 200 opens and closes | no leak | no leak |

### Fixed

- Lyrics stay in time for the whole song: while the island shows the music, Isle checks with the
  player every second, so buffering, ads, seeks made inside the player and speed changes no longer
  leave them ahead or behind, also when a player changes speed without saying so. With the island
  closed, Isle checks nothing (#15).
- The top bar no longer flickers beside the island when Blur my Shell 76 or later is on, and Isle's
  top bar colour works beside it again: Isle now keeps its colour alongside other extensions that
  style the top bar.
- Typing in the island's fields works on GNOME 50 and 51: a click into a field gets the keyboard.
  On GNOME 46, a click outside the island ends typing without opening it again.
- The timer's Resume button is no longer cut to "Resu…", and a typed "180" shows in full.
- The calendar's six-week months fit their page.
- The open tab's name is no longer cut after changing the display's scale while Isle runs.
- A player that stops answering no longer holds up the music in the island, and Isle stops asking a
  player for its position if GNOME Shell goes away.
- The island announces a new version again (since 0.7.0 only Settings → About did).
- Uninstalling stops Isle's background service even where no user service manager runs.

## [1.5.0] - 2026-10-29

A glass look for the island, an Apps page for your screen time (thanks to @Ashishranjan980), events
that go to your real calendar, smoother page switches, and many fixes, among them Zen and Firefox
music keeping its place and a sun or moon on each world clock (thanks to @caffeinepx). To update from
1.4: click Update on the new-version alert (or Settings → About → Update), then log out and back in.

### Added

- Events you add on the Calendar page, or ask the assistant for, go to your real calendar: Google or any
  account in Settings → Online Accounts. A chip in the add field shows which calendar; click it to pick
  another (each account's calendars, or Isle on this computer). Offline or signed out, the event stays in
  Isle instead of being lost.
- World Clocks show by each city whether it is day, evening or night there: a sun, a setting sun or a
  moon, in Isle's own icons. Thanks to @caffeinepx.
- Glass: Settings → Appearance → Island can make the island dark glass instead of black, showing what is
  behind it (windows and wallpaper) blurred, as GNOME's menus look with Blur my Shell, cut cleanly to the
  island's shape. On glass its buttons are see-through, an answer (Allow, Run) takes GNOME's accent colour,
  and the assistant's and the alerts' light keeps to the edge without burning to white. Black stays the
  default, and as it was.
- App usage: an Apps page shows how long each application was in front today, over the last seven days
  or the last 30, most used first. Off until its switch in Settings → Pages is turned on; only then is
  the app in front timed, and its tab shown. Five minutes without input pause it, unless a video keeps
  the screen awake, and locking the screen stops it. Kept only on this computer, for 30 days; Settings
  can clear it. With every page on, the open island grows evenly on both sides to fit its tabs. Thanks
  to @Ashishranjan980.

### Fixed

- Switching pages in the open island no longer stutters the first time after changing the island's
  look, accent colour or text size: the pages are laid out again ahead, out of sight, as after a login.
  A switch now only touches the two tabs that change.
- With Codex as the AI, a request no longer fails with "failed to initialize sqlite state runtime" when
  Isle started two Codexes at once (an answer and the model list) on a new day. And a short command
  ("kunci layar") no longer sometimes waits two minutes to fail: Codex could get stuck writing only
  blank space after the action; Isle now stops it there and runs the answer it wrote.
- The Shelf's Files tab no longer keeps a file's tile after it is removed quickly, nor shows a black box
  the first time it opens: its drag-and-drop window now always draws.
- Music from Zen and Firefox keeps its place: the bar no longer jumps back to the start when they report
  0 while playing, a seek lands where it was made, and a length they drop after a seek is kept. Thanks
  to @caffeinepx. A player that starts the same song over (repeat one), or goes back to its start, is
  followed there, and the next video in Firefox starts from its own start, not where the last one was.
- A call in Google Meet no longer shows as WhatsApp when WhatsApp Web is open in another window: of the
  windows naming a call service, the one showing a call under way (a meeting's code, "call", "meeting")
  comes first, then the one in front.
- Notifications show their app's own colour icon at full size (Ghostty, Chrome), rather than shrunk
  onto a grey badge as if it were a one-colour icon.
- A reminder added with Enter keeps a sharp tick ring: opening, its row no longer squeezes the ring,
  which left it a blurred blob.
- Adding an event: Enter clears the field and shows the event at once, faint until its calendar lists
  it, so a slow server no longer invites a second Enter that added it twice. A line refused (a time
  alone) comes back to the field.
- New events no longer offer, or try, calendars that only read, such as a subscribed holiday calendar.
- An event added while its account's calendar is out of reach (offline, or the network up but the
  server not) is kept in Isle with a ring for its dot, "Offline · syncs once online", and sent there
  once in reach, never twice; before, it could sit in Evolution's own queue and never be sent.
  Deleted in Isle while it was being sent, it is taken out of the calendar too.
- An account's calendar no longer goes missing from the choice for the session when isled asked
  about it while offline, or just as it was opening.
- A time written in four digits, last ("Dinner 1930") or after "jam", "at" ("jam 1800"), is read as
  one; a year ("Reunion 2015") stays in the title.
- As an event is typed, the field shows when it takes place, as it will be read ("8:00 PM",
  "All day"), so a 12-hour clock's "8:00" is seen to be the morning's before Enter. A range on a
  12-hour clock says AM or PM once when both share it ("9:00 – 10:00 AM").
- An empty Shelf says one thing as the island opens, "No files on the shelf", in the island and in
  the drag-and-drop helper alike. The island's own words said the helper was missing (it had
  answered before the island listened) until the helper's other words took over: a blink. Its icon
  and words no longer turn bolder a moment after it opens either: the island alone draws them.
- The Shelf's files grow in with the island as it opens: the drag-and-drop window drawing them came
  in whole while the rest still faded in, and a one-line name and the × moved as it took over. It now
  waits for the island, fades in over the island's own tiles, which match it.
- A video with no title tag (in VLC, for one) shows in the island under its file name, rather than
  "Nothing playing"; and a player stopped since no longer hides a paused song in another.
- Isle says things in plain words: no program names, commands, exit codes or raw errors on screen.
  Voice that isn't set up points to Set up; the assistant's steps name folders and what it checks
  ("Checking what's installed…"), not paths and command lines; a command that didn't finish says so;
  and Settings' update, bug report and AI alert messages say what happened and what to do.
- Logging out on GNOME 51 with alerts waiting no longer leaves errors in the log.
- The Shelf's dashed outline stays the same wide dashes as its drag-and-drop window comes over it (it
  turned to fine dots, a flicker), and flashes as a file lands.
- In the island's fields, the cursor no longer runs into the placeholder's first letter.
- A call in the Discord app shows as Discord, with its window in the preview and Open: its microphone
  goes by its voice engine's name, so it showed as "WEBRTC VoiceEngine" with nothing to open. Isle now
  asks the sound server which app holds the microphone, and never shows an engine's name. A call
  keeps its own app when another app opens the microphone too.
- The Calendar page shows every month's events, keeps today's loaded for the event alerts however
  long the session runs, and opens without reloading: GNOME's own calendar and Isle kept asking for
  different dates, each dropping the other's.
- Claude Code and Codex ask in their terminals at once while Isle can't answer (the screen locked,
  Isle off), rather than waiting minutes for it; Always is offered only where it is kept.
- When Codex turns a request down, the assistant says why rather than waiting until it times out.
- An event, task or reminder the assistant adds is added even when the AI splits its title and time
  (Grok did): it said it was noted, and nothing was.
- Do Not Disturb follows a focus session only while it runs (not while the next one waits to start),
  and stays off for the session once you turn it off.
- A notification that comes while you are away waits on screen, unread, until you are back; an
  "Offline" alert no longer shows after the connection is back.
- Pausing and resuming a video in Zen or Firefox, or changing its speed, keeps its place; the player
  switch offers only players with something to show; lyrics are looked up only when turned on.
- A password stays out of the clipboard history when its password manager quits before clearing it.
- Isle keeps running when a Shelf file sits on a network drive that went offline, and the Shelf keeps
  its files in view while Isle restarts.

### Changed

- While Isle's event alert is on, GNOME's own calendar reminder for the same event no longer comes
  too: it showed as a second alert, and clicked, opened a cramped Reminders window with Dismiss and
  Dismiss All. Only a reminder of the very occurrence Isle alerts of, or did alert of, goes; others
  (an all-day event, a task, a day ahead, a meeting under way, one Do Not Disturb kept quiet) come as
  before.
- The day's events are grey rows with a dot of their own calendar's colour (Google's, holidays'),
  rather than every one tinted blue with a bar down its side.
- isled holds about 10 MB, and no longer grows over hours (it reached 16 MB): big blocks it frees
  (a cover, a download) go back to the system, and its libraries are built for size, as isled
  itself is (isle-whisper's keep full speed).
- The open island changes page only by its tabs: a sideways swipe, or a scroll over a page with no list,
  no longer turns the page by surprise. Lists and lyrics scroll as before.
- Alerts fit what they say, with the same room on every side (12 px round the icon, its corners curved
  round it), rather than a short one sitting in a wide island. Off a black bar they no longer leave more
  room above than below.
- The assistant at work in the closed island is as far from its edge as the song's cover on the other
  side, and a little smaller (17.5 px in the top bar, 19.5 below it), as a solid shape looks bigger than
  a picture.
- Alerts with buttons (a call's Accept and Decline, an agent's Allow) fit what they say too, from a short
  one to 440 px, with small buttons under the words; no more wide empty space beside them.
- The Notifications list shows each notification as a card of its own, its buttons on a line under its
  words rather than crowding them when the pointer is over it.
- Buttons are never cut short: an alert widens for them (up to 560 px), and those that still don't fit go
  on to a line below, in the alert and in the Notifications list. A single button beside words that
  would be cut moves under them, and a notification's words take up to two lines.
- Alerts lit along their edges (an agent's ask, a command to run) keep their buttons clear of the light.
- The island sits centred on its display to the pixel, on every display.
- Lighter: a song playing under the closed island costs GNOME Shell about a sixth of the CPU it did (the
  bars move as before, on a timer rather than through every frame of the display), and so does the
  recording dot.
- The open island's tabs show their icon in lines, and filled for the page that is open; icons are the same
  weight and look the same size side by side, drawn sharp at their own size, and light up more calmly under
  the pointer. The calendar's icon is new, after Lucide's (ISC; see gnome-extension/NOTICE-lucide.txt).
- The button to press is the right one: Allow (not Always) on an agent's ask, and a notification's last
  button only when it doesn't turn something down (Accept, not Decline).
- Shelf files look as they do in Files: a PDF or other document shows its first page whole, made as Files
  makes it when there is no thumbnail yet; files without one keep the theme's icon.
- Bluetooth speakers, game controllers, laptops and tablets get icons of their own; other devices show the
  Bluetooth icon.
- The assistant's light tells what it is doing: while it works, the light running round its edge shines
  brighter, and it brightens a moment as the answer arrives; at rest it glows as before. An agent's ask
  breathes gently a few times while it waits for you, and a done alert lights up once as it shows. A file
  landing on the Shelf flares a little longer.

## [1.4.0] - 2026-10-27

### Added

- Updating takes a click: when a new Isle is out, its alert's Update opens Settings → About, where Update
  downloads it, checks it and installs it (no terminal, no password), then Log Out finishes it. If it
  can't, it says why and offers the terminal command. It goes on if Settings is closed. A .deb, .rpm or
  Arch package install says how to update its package.
- Settings → Island → Pages turns each tab of the open island on or off: Music, Notifications, Focus,
  Reminders, Shelf, Calendar and AI Usage. A page turned off takes what goes with it: Music its song in the
  closed island, its bars and the new-song alerts; Notifications the unread dot; Shelf gives Super+V back
  to GNOME. One page always stays on.
- The AI assistant can be turned off in the same place (and first thing on Settings → Assistant): the ✦
  and Super+I go, and Isle never asks an AI.
- World clocks: the time in other cities, under the day's events on the Calendar page; click them (or the
  globe) for how far ahead or behind each is, and its day when it isn't yours. It's GNOME's own list, the
  one in its calendar menu and the Clocks app; add and remove cities in Settings → Island → World Clocks.
- The top bar beside the island goes from glass to black on a slider, rather than a choice of the two;
  the island itself stays black. Your choice carries over.
- The assistant offers only the models your plan includes, by their full names (Opus 5.5, GPT-6.1-Sol,
  Gemini 3.8 Flash), read from your own account, with your plan's name in Settings. When a plan no
  longer includes the model you picked (a subscription that lapsed), the assistant uses your plan's
  default and says so once; your pick comes back by itself when the plan allows it again. A request
  refused for its model is answered with the default rather than failing.
- Grok (xAI's `grok`) as a fourth AI for the assistant, found by itself once installed and signed in,
  with your plan's models, and its plan on the Usage page (a Free plan's week, though Grok doesn't say
  how much of it is used). It runs in Isle's own folder, kept to answering: no commands or files of its
  own, and none of your Claude Code setup. Thanks to @caffeinepx.
- A notification's alert shows all of its buttons, as GNOME's banner does ("Decline" and "Accept", not
  just the first), and a click does what GNOME's would: the app is told, and the notification goes,
  unless it is one that updates itself.

### Changed

- Codex is listed as "Codex (ChatGPT)": it is how Isle uses ChatGPT, with your ChatGPT plan.
- Plans are named as the apps name them: ChatGPT "Pro" (was "Pro Lite"), as Codex does.
- Claude's Fable models are not offered: in the assistant they would use your usage credits without asking.
- The open island's tabs and its pages line up: the open tab's pill, each page's first and last items
  and the settings icon sit on the same left and right edges.
- Settings → Island → Alerts starts with a Notifications switch, on: apps' notifications in the island.
  Turned off, GNOME shows its own banners (it was "GNOME's notification banners", off).
- Opening, closing and switching tabs do less work: the island's shape is drawn once a frame instead of
  twice, and a tab's name is measured once, so the motion stutters less, most of all on fast displays.

### Fixed

- In GNOME's light style the top bar's icons and text turned dark on Isle's black or glass bar; they stay
  white.
- With the top bar hidden by another extension (Hide Top Bar, Just Perfection), or on a display without
  one, a maximized window such as Firefox covered the whole screen and GNOME stopped drawing the island
  over it: it vanished while still taking the pointer, came back with a website's menu or tooltip, and
  flickered. It is drawn now, as GNOME's own menus and notifications are, while such a window is there.
- Hide Top Bar turned on (or updated) while Isle ran put the bar over the island, so hovering it didn't
  open it while the bar showed. The bar goes back below the island.
- An update that fails part way (a full disk) leaves the installed programs and extension whole, and two
  installs at once (Settings and a terminal) can't mix: the second says so and stops.
- Hovering or clicking a notification alert opens the Notifications page; with that page turned off, it
  opened another one.
- A call's preview showed another window of the browser when the call's tab was in, or moved to, a window
  of its own: it follows the window that shows the call.
- The first Codex request of a day could fail: the daily clean-up could delete Codex's databases while
  Codex was starting.
- Settings listed Codex's models as saved under an earlier plan, offering models the plan no longer (or
  not yet) included; picking one made every request fail.

## [1.3.1] - 2026-10-26

### Fixed

- The Usage page shows your ChatGPT plan and limits as they are now, as Codex's /status does, rather than
  as Codex last logged them: after an upgrade or downgrade it said the old plan (and its old limits) until
  Codex was used again. It asks at most every 10 minutes, or when the page opens, as for Claude.
- Settings → AI Usage lists ChatGPT as soon as Codex is signed in, even before Codex was first used.

## [1.3.0] - 2026-10-25

### Changed

- Alerts go sooner: a notification after 4 seconds, as GNOME's own banner does, and a passing one such as
  "Screenshot captured" after 2.5. Once the pointer leaves an alert it goes 1.5 seconds later, its button
  included, rather than starting its time over. An answer from the assistant stays at most 8 seconds.
- Under the pointer, an alert that the pointer doesn't open (one with a button, such as "Show in Files")
  and an answer from the assistant show a small × on their icon to put them away. It closes them while the keys are with another app, where Esc can't reach the island.
- Do Not Disturb shows as a moon before the time (or a call's or recording's length), whatever the island
  holds beside it. Before, music, a timer or the unread dot hid the moon. The Notifications page says what
  still gets through while it is on.
- An answer from the assistant cut short in its alert says "Click to read more".
- The music bars move about 60 times a second on any display. On a 144 Hz one, music playing costs GNOME
  Shell a third less; everything else moves at the display's own rate.
- Settings → About shows whether Isle is up to date ("You're up to date · Checked today"), or which newer
  version is out, with How to update and Copy command. The switch for checking moved there from Alerts.

### Fixed

- A file on the shelf no longer widens its tile to take up the rest of the row (seen after dropping a
  file in). Every tile keeps its own width, as in the island.
- Resting the pointer on an answer from the assistant holds it to read, with its ×. Before, the island
  opened on its pages (often Music) and the answer was gone.
- With the assistant at work in the background, resting the pointer on the island shows its progress, and
  the island goes back to the background when the pointer leaves. Before, it stayed open and kept the
  keyboard from the app. A click still keeps it open, and Esc puts it back.
- After typing in the island (to the assistant, a to-do), alerts and answers go on time again. If the
  pointer left the island while it had the keyboard, Isle went on thinking the pointer was there, and
  alerts waited for it to leave.
- The Caps Lock arrow comes in smoothly with its alert, rising as it fades in. Before, the badge showed
  empty for a moment, and the arrow then blinked out and back as it settled.
- On GNOME 46, a long answer from the assistant in the background shows again. Cutting it to three lines
  failed there, so the answer never showed and later alerts waited behind it.
- An alert that fails to show no longer holds up the alerts behind it, and if Isle's volume or brightness
  alert fails, GNOME's own shows instead.
- After a fullscreen window, alerts go on time again. As with typing, a pointer on the island when it hid
  was still counted as there.
- Closing the island just as you finish speaking no longer loses the request. It carries on in the
  background, its actions run and its answer comes as an alert. Before, the assistant waited unseen.
- The assistant says "Getting ready…" until the microphone really records, rather than "Listening…" while
  the AI or the speech model is still starting: words said then were lost.
- Asked to switch the power mode, the assistant uses Isle's own switch, and only where power-profiles-daemon
  is missing offers a command that works (`sudo tee`, as sudo does not reach a `>` redirect).
- Asking while the assistant is still answering says so, rather than showing "Listening…" until the last
  request ends. A microphone that sends nothing says so after 4 seconds, rather than listening forever.
- Turning the assistant off while it works in the background stops the request. Before, clicking the
  island did nothing until it ended, up to 10 minutes with a command waiting for Run.
- Updating without a user service manager (no `systemctl --user`) now runs the new isled within seconds.
  Before, the old one went on running until the next restart.
- If part of Isle fails to start, it takes away what it had set up, so GNOME's volume pop-up and the
  assistant's shortcut keep working. Turning Isle off also stops watching notifications it showed.

## [1.2.1] - 2026-10-25

### Fixed

- With Codex, the assistant answers an English request in English: it often replied in Indonesian.
- With Codex, asking for a file to be made ("make notes.txt saying hello") offers a command to run, rather
  than saying it cannot write files.
- When the assistant says it cannot look at the computer or find something without having tried, Isle
  tells it that it can, and it looks before it answers.
- "Switch to Chrome" brings Chrome's window up with Codex, rather than going to the focus timer.

### Changed

- The README shows a new demo of the assistant, a command waiting for Run, the island's pages and an agent
  asking, with a link to the full video.
- The installation guide shows how to install on Arch Linux step by step, and says Isle is not in the
  AUR yet.

## [1.2.0] - 2026-10-24

### Added

- The assistant finds out what is wrong with the computer before it answers, as an expert would: it looks
  at the power mode, battery and its health, Wi-Fi and the network, sound, Bluetooth, logs, temperatures,
  drivers, disks and what is running (only commands that look, run at once; anything that changes the
  computer still waits for Run), then says what it found and offers the fix.
- It can switch the power mode (power saver, balanced, performance).

### Changed

- The assistant talks things through: explanations, discussions, research and what it found out get a full
  answer (with short lists, **bold** and `code`) instead of one or two sentences, it gives its own opinion
  when asked, and it never says it may not look at the computer.
- The assistant's pill moves more smoothly: what comes into it (its steps, a command card, a hint) fades
  in as the island grows to it instead of showing cut off by the edge, and the answer fades in where its
  steps were rather than replacing them in one frame.

## [1.1.0] - 2026-10-24

### Changed

- The Files tab always takes dropped files: when it settled without a later change (its fade cut short),
  its drop window could stay away until the island was opened again.
- With AI usage on, Isle's service no longer reads Codex's logs every minute while the screen is locked;
  it reads them again as it unlocks.
- A typed request that cuts listening short lets the speech model go at once, rather than keeping it in
  memory until the island closes.
- While the assistant runs a command, Isle's service sends its state to GNOME Shell only when something
  shows differently: about once a second instead of two or three times, and never the same state twice.
- Opening the island on a song with synced lyrics no longer eases each lyric line behind the player
  before its first frame, and lyrics out of sight no longer wake Isle at every line: they are set as
  they show.
- The closed island no longer runs fades to the opacity its music bars and clock already have each time
  a song, the timer or a call changes.

### Fixed

- Ticking a reminder off no longer drops a frame as its strike draws: only its title and tick box are
  restyled, not every part of its row.
- Super+I starts listening at once even while the AI is still starting (Codex from cold): the AI starts
  as you speak, so the first words are no longer lost.
- Installing Isle again after uninstalling it keeps the top bar look chosen before, instead of resetting it.
- A new version alert tells those who installed a .deb, .rpm or AUR package to install its new package,
  not to run the install command, and the install guide says how.
- Two clipboard images put in Files within the same second both stay: the second no longer replaces the first.
- On a 200% display without fractional scaling (GNOME 46–49), the island, its pages, the assistant and
  alerts are drawn at the right size.
- Dragging files onto the shelf is smooth: the Files tab no longer blinks while the island opens on it
  (its window went away and came back about ten times), nor jumps as a file comes near (the window grew
  over the whole island and back), and the "Drop here" tile no longer pushes the files aside. A file let
  go anywhere on the island still lands on the shelf, and the island's tabs keep their clicks.
- In the Activities overview the Files tab shows its files instead of an empty tray.
- Maximizing and arranging windows by voice no longer logs warnings on GNOME 49 and later.
- The .deb, .rpm and AUR instructions turn Isle on after logging out and back in, not before: until
  then GNOME Shell does not know the new extension, so `gnome-extensions enable` failed and Isle stayed off.
- Installing Isle again after uninstalling it turns it on: the uninstaller left it on GNOME's list of
  turned-off extensions, which outranks the list of turned-on ones, so it stayed off with no word why.
- `isle-setup-voice base` (or another model named) also picks that model in Settings: before, it was
  downloaded but the assistant went on asking for the one chosen there. Settings offer Tiny (44 MB) too.
- The guide says to run `isled --unhook-all` before removing a .deb, .rpm or AUR package (the AUR
  package says so too), so Claude Code and Codex are not left calling a removed `isled`, and to remove
  Isle with `isle-uninstall` rather than the Extensions app's Remove button.
- With the assistant's AI on Automatic, Settings list the models of the AI it answers with (the first
  you are signed in to), not of the first one installed.
- Settings → AI Usage finds Claude Code and Codex where Isle does: in `CLAUDE_CONFIG_DIR` and
  `CODEX_HOME` when set, and Codex's sessions in Isle's assistant, so "Show AI usage" is no longer
  greyed out while the island shows the usage.
- The installer says when `~/.local/bin` is not on the PATH, and the guide gives Isle's commands
  with that folder (`~/.local/bin/isled --doctor`), so they run where their names alone are not found.
- The one-line install works where `/tmp` is mounted `noexec`: it ran the package's installer from
  there directly, which such a system refuses.
- Installing from source goes on without the shelf's drag-and-drop helper when it does not build (it
  needs Rust 1.92), instead of stopping the whole install.
- The installer no longer stops without a word when isled cannot be set to start with the session; it
  says so and finishes.
- The installation guide and settings descriptions are up to date: the installer's last lines, a
  current version to pin, an `ERROR` state as a bug to report, the link for building from source, and
  the voice assistant's AI as Claude Code, Codex or Antigravity rather than only agy.
- An alert that asks (Allow or Deny from Claude or Codex, Run or Deny from the assistant) or has a button
  (Join, a critical notification's) no longer goes 1.5 seconds after the pointer leaves it: it keeps its
  own time. An agent's ask went back to its terminal, and the assistant's command waited unseen.
- Closing the assistant while its command waits for Run or Deny no longer puts an alert that waited in
  place of that ask: the ask was gone, and the command waited unseen for ten minutes.
- Opening the assistant over an alert puts the alert back in line without answering it: Claude's or
  Codex's ask no longer went to the terminal and then came back with Allow and Deny that did nothing. An
  alert already answered is not shown again when another one replaces it.
- Showing the assistant at work again (a click, or its shortcut, while it answers in the background) no
  longer leaves the alert under it to run out unseen; it shows once the assistant closes.
- When a fullscreen window hides the island, the alert on screen waits until it shows again instead of
  running out unseen (a critical notification was marked read, a reminder gone), and Claude's or Codex's
  asks go to their terminals at once, as asks that come while it is hidden do.
- Locking the screen or turning Isle off sends Claude's and Codex's waiting asks to their terminals at
  once; Codex waited nearly ten minutes.
- A notification keeps text in angle brackets, as GNOME shows it: "Ann <ann@example.com>",
  "Vec<String>" and "a < b > c" lost those words in the island.
- A calendar event's alert that waited (the island open, or a fullscreen window) says how many minutes
  are left when it shows, not "in 5 min" from when it was due, and no longer shows once the event is over.
- Do Not Disturb also holds back the AI plan usage warnings, new song alerts and the new version alert,
  as it does the island's other alerts.
- A notification its app takes back goes from the island at once, also while the screen is shared, rather
  than staying for its whole time.
- A notification updated while it waited its turn shows its new words, not the first ones.
- Run or Deny on the assistant's command alert answers that command only, never a newer one, and Run shows
  "Running" for its moment before the alert goes. A notification's title on several lines shows on one.
- Closing the assistant (Esc, or an answer that types or takes a screenshot) right after an answer in the
  conversation no longer leaves the keyboard taken by a closed island.
- The assistant opened with the shortcut listens in the pill again instead of showing the conversation
  left open last time, and no longer switches to typing once it answers.
- The assistant reopened at work from the closed island closes again with Esc or a click elsewhere, and
  Enter or Esc answer a command waiting there for Run or Deny.
- With Isle's service stopped or refusing a request, the assistant says so and closes instead of showing
  "Listening…" or "Thinking…" forever with the keyboard taken.
- Typing right after pressing the shortcut, before the assistant has started listening, stops the
  listening, so the typed request is answered and "Didn't catch that" no longer replaces the field.
- The mic in the open island shows a request still at work instead of starting one that was lost, and a
  request at work when the screen locks carries on afterwards: its answer comes as an alert, and a command
  it waits on asks again.
- Once a command it ran has ended, the assistant keeps its Stop button while it still works on the
  request, instead of offering to type a new one.
- An error no longer shows with the command card of an earlier request, and the assistant's face no longer
  looks glad over an error that came after its command.
- A typed request starts its steps and "Still working" time afresh even when the field opened while an
  earlier request was at work.
- Undo after starting a new chat no longer pops the conversation open on a later change when the old one
  did not come back, nor while the island is closed.
- After Isle's service restarts, the assistant's first answer does what it says (opening an app, say)
  instead of sometimes skipping it.
- A command card that comes after one put away while it waited takes no Enter or click in its first half
  second either, so a key meant for something else never runs it.
- Opening the island (Super+V, say) while the assistant waits for Run or Deny keeps the question: it shows
  as an alert once the island closes, instead of going and leaving the command to wait ten minutes.
- A long answer is cut at the end of a word, never through an emoji or leaving stray bold or code marks;
  the answer as it is written is cut the same way instead of running past the pill; and a cut answer
  always has the chevron to read it whole in the conversation.
- Browsing the calendar to another month no longer empties today's events or stops the "starts soon"
  alerts; a meeting alert still comes after the computer sleeps, and not a second time after unlocking.
- The calendar writes the month as it stands alone, tells weekdays apart in every language ("CN T2"
  in Vietnamese), gives its example time as "8:00 PM" whatever the locale, shows an evening event's end
  on the day clocks go back, and redraws its times when the clock switches between 12 and 24 hours.
- A reminder renamed and left by closing the island shows its title again, not an empty field.
- Scrolling on the volume slider over 100% no longer drops the volume to 100%.
- Previous, Next and Play are dimmed when the player can't do them.
- A song's new cover (and lyrics colour) shows when its player saves it under the last one's name.
- A usage limit's colour follows the percent it shows; a notification's title stays on one line.
- An agent's alert wraps its title at its full width, with the assistant level with it.
- Tidier pages: every page's content starts and ends on the same edges, secondary buttons share one
  grey, placeholders one brightness and no indent, empty lists one style, the Focus buttons one height;
  calendar times, usage percents and header icons line up, and a song counts down with a minus sign.
- A command's output with a letter such as "İ" no longer stops the assistant until Isle restarts, and
  a secret on such a line is still hidden.
- Isle starts even when the login shell leaves a job running (an agent started in `.bashrc`) that kept
  its output open, which left the island without its service.
- Taking a file off the shelf never deletes a file outside the shelf's own folder.
- An AI that hangs as it starts gives up after 20 seconds instead of leaving Super+I doing nothing.
- A quick command the assistant ran is no longer reported as interrupted the next time Isle starts.
- New chat, Undo, Clear conversation and a command's end that come while a request is answered are
  carried out once it is answered instead of being lost, and a request typed while listening is answered.
- An error such as "Didn't catch that" no longer shows the last request's command card under it.
- A command still running when its request is cancelled or runs out of time is followed to its end and
  told, and one running across two restarts of Isle is no longer lost.
- The assistant offers a command only through Isle's own checks, also in the answer it gives once its
  steps run out.
- AI limit warnings at 80% and 95% come once per window, not again when the reset time is read a moment
  off.
- Claude Code gets the sign-in from its settings in a file only you can read, no longer on its command
  line, where other users could see an API key.
- A quiet conversation is cleared when its 30 minutes, 2 hours or day are over even while nothing is
  asked, and at midnight even after the computer slept.
- Moving a browser's tabs, or text, near the island no longer opens the shelf and takes the drop:
  only a drag of files (or links) does.
- If the shelf's drag-and-drop helper crashes, the Files tab shows its files again instead of staying
  blank, and a new helper starts; one that quits just as a file is dragged in no longer misses the drag.
- Cells copied from a spreadsheet are kept in the clipboard history as their text, not as a picture of
  them (a browser's Copy Image still keeps the picture).
- A very large copy is no longer read whole into GNOME Shell only to be turned away; reading stops at
  the history's size limit.
- A password a password manager copies, and clears again soon after, now leaves the clipboard history
  too, unless pinned.
- Dropping more files than the shelf has room for is turned away as you hover, with "Only 2 more fit",
  instead of some of them going missing while the island showed them landing.
- Dropping only links or files online on the shelf says "Only files on this computer" instead of
  lighting up as if they landed.
- The clipboard history's list, which any program can read, now gives only the 160 characters of
  each text a card shows, not 400.
- With the island following the display in use, it no longer stays hidden after moving off a display
  with a fullscreen window (alerts waited forever and Super+V did nothing), nor shows over a fullscreen
  video on the display it moves to.
- A screen share that began before Isle started (turned on again after unlocking, or updated during
  a call) now keeps notification text, the clipboard and the shelf hidden as one begun later does.
- An alert growing under a pointer that rests at the top of the screen no longer opens the island
  (with "open on hover"), nor stays on screen until the pointer moves: it counts once the pointer moves.
- Notifications opened by asking the assistant close with Esc or a click elsewhere, as with Super+V,
  instead of staying open until the pointer went over the island and away.
- On a touchscreen a tap on the island does what a click does (opens it, or an alert's notification),
  and a tap elsewhere closes it; before, taps did nothing and the clock under it could not be reached.
- With the island on another display, GNOME's clock in the top bar opens its calendar again instead of
  closing it the moment it opens.
- Turning Isle off, or leaving Super+V to GNOME, no longer undoes another extension's own Super+V calendar.
- The next alert after one that grew under a resting pointer, or one updated in place under it, runs out
  as it should instead of staying until the pointer moves (or for good, once the island shrank from under
  it), and the assistant's answer closes on its own when the pill grew under a pointer that never moved.
- With animations turned off, and when Isle starts again after unlocking, an island that appears or grows
  under a resting pointer no longer counts as hovered: an alert no longer opened the island ("open on
  hover") or stayed until the pointer moved. A pointer resting on the island as Isle starts again after
  unlocking opens it once it moves, instead of only after leaving it and coming back.
- Notifications still waiting their turn (behind an alert, or while the island was open) no longer pop up
  once Do Not Disturb is on, as when a focus session starts from the open island; they stay unread in the
  list, as those that come in Do Not Disturb do.
- With animations turned off, the open island no longer closes when it narrows from under a resting
  pointer (leaving the music page's lyrics for the Call tab); it waits for the pointer to move, as with
  animations on.
- Clicking the alert with the assistant's answer (or "Isle restarted", or a command's end) opens the
  assistant without that alert coming back once the assistant closes.
- Locking the screen while the assistant's command waits for Run or Deny in an alert no longer shows the
  notification waiting behind it as the screen locks, marking it read with its sound, unseen.
- On a 200% display, the Files tab's drag-and-drop window no longer comes out half the island's size
  when the shelf's helper starts before GNOME has told it the display's scale: it is set to match.
- On a 200% display without fractional scaling, the calendar writes the month whole ("OCTOBER", not
  "OCTOB…").
- A password a password manager clears again also leaves the clipboard history when you pasted it into
  another app (the manager clears it on a timer, with that app in front), and copying blank text no
  longer takes the last copy out of the history.
- Opening the Usage page asks Claude for new numbers at most every two minutes, as the guide says (every
  half minute only while offline); it asked every half minute, four times what the guide promises of an
  endpoint Claude does not document.
- isled no longer keeps a note of every Claude Code and Codex session it ever heard from, which grew
  for as long as it ran.
- isled no longer wakes every minute to check whether the assistant's conversation is over: it waits
  for the end of its quiet time or for midnight, and looks again on waking from sleep.
- The guides give the commands of a .deb, .rpm or AUR install by name (`isled --doctor`,
  `isle-setup-voice`): the `~/.local/bin/…` they gave is only there with the one-line install.
- The installation guide's .deb and .rpm commands match any release's file, not only 1.0.0's.
- A battery whose level reads a little up and down around 20%, 10% or 5% warns once at each, as
  meant, until the charger is plugged in; it warned again at every dip.
- Waking the computer no longer brings an "Offline" alert while Wi-Fi reconnects (with the screen not
  locked on suspend): the connection going with sleep is not one lost.
- The guides say to lift a battery charge limit the assistant set (`isle-charge-limit 100`) before
  removing a .deb, .rpm or AUR package: the limit stayed, with nothing of Isle left to lift it.
- Searching the clipboard history finds words anywhere in a copied text, not only near its start.
- The assistant opened (Super+I) over its answer's alert no longer brings that alert back once it closes,
  and clicking an answer that is over opens the conversation instead of an empty assistant that never
  closed.
- A request typed and sent just before the assistant was closed (its AI still starting) is answered as
  an alert and its actions run, instead of being worked on unseen and its answer dropped.
- Closing the assistant while it turns what was said into text no longer brings a "Didn't catch that"
  alert when nothing was said.
- "Still working" under a request opened again from the closed island counts from when it began,
  instead of showing late and short of the time it has taken.
- While the assistant works step by step, each step shows as it happens ("Searching ~ for “cv”…")
  instead of the words of its last answer staying until the next one starts.

## [1.0.6] - 2026-10-24

### Fixed

- A request typed in the conversation starts its list of steps afresh: the previous request's steps
  (and words it said on the way) no longer show under "Thinking…" for the new one.

## [1.0.5] - 2026-10-24

### Fixed

- Claude Code's and Codex's alerts no longer go missing when another window (an editor on the same
  project) names the project: the agent's own window is found by its process, and a title only counts
  as a whole word ("app" no longer matches "WhatsApp"). A terminal or editor with several windows is
  told apart too.
- A Claude Code permission the island could not ask itself (a long or many-line command) now gets an
  alert instead of nothing.
- The assistant's answers show their Markdown as formatting in the pill and as plain words in alerts,
  never as `**`; an answer with only actions no longer breaks the conversation.
- Stop while a command card waits drops the command for good; a card left unanswered is told to the AI
  as not run, not as denied.
- `sudo` is taken off only where a command starts (`grep sudo log` keeps its word), and a sudo run as
  another user is refused with why.
- Music, reminders, volume, Bluetooth and brightness say when they did not work, with the reason,
  instead of reporting success; a window named by its title is the frontmost, closest match.
- Hints name your own shortcut, Codex gets its approval hooks after an upgrade, a folder an AI cannot
  write is no longer called a used-up plan, and done alerts keep underscores in names.
- A shelf file's name takes two lines, so "Alex Morgan CV.pdf" shows whole; a charging alert never
  shows "0%" before it counts up; a finished command's step reads "Asked to run it".
- The hidden warm-up alert can no longer appear as "Charging · Isle · 0%".
- The conversation stays at its end as a command card below it grows, so the latest message stays in
  sight; an answer gets three lines in its alert, and a reminder and an agent's summary two.

## [1.0.4] - 2026-10-24

### Changed

- Isle speaks for itself: its settings, its description and its documents
  no longer compare it to other companies' products, and the README says
  who holds its copyright under the GPL.
- Isle is always set in Inter, the typeface it installs; it no longer
  switches to another company's font when that one is installed.

### Fixed

- When the password dialog for a command is closed, the assistant says so,
  instead of saying you pressed Deny.

## [1.0.3] - 2026-10-24

### Fixed

- Commands the assistant runs after you press Run (and, for root, enter
  your password) are followed to the end again: Isle told the AI each one
  had failed as soon as it started, so it never saw the result and said
  the password dialog was cancelled, with every AI.
- The battery charge limit can be set by the assistant on an Isle installed
  with the one-line installer: it now runs Isle's helper by its whole path,
  since root's PATH leaves out `~/.local/bin`.
- The assistant no longer says the terminal, Wi-Fi, Settings, a Chrome
  profile or music was opened when the app needed was missing.

## [1.0.2] - 2026-10-24

### Fixed

- Claude Code or Codex installed after logging in now gets its approvals on
  the island at once, as its switch in Settings says; before, it only did
  after the next login.

## [1.0.1] - 2026-10-24

### Changed

- The assistant's answers and the conversation are as wide as the open
  island (600 px instead of 460), with wider bubbles.
- A song and the focus timer together: the closed island keeps the music
  bars on the right, with the timer's time beside them as large as the
  clock and level with it, instead of a small ring.

### Fixed

- Pictures and text no longer shiver as the island opens, closes or shows
  an alert, as pages change, as AI usage switches plans or as messages
  come into the conversation: they slide by whole pixels instead of
  scaling or resting between pixels.
- Smoother assistant: its glow is drawn at most once a frame, which halves
  the frames that came late while it opens and closes.
- Files dragged onto the island land wherever they are let go on it, not
  only over the tray, and the drop light no longer blinks as the pointer
  moves across the island.
- Clicking an event from the desktop's calendars (Google and others) no
  longer opens another app, such as a text editor, when GNOME Calendar is
  not installed: those events are there to read.

## [1.0.0] - 2026-10-24

The first stable release: the assistant can install and fix things for
you, Claude Code and Codex ask you on the island, and the bot is yours to
shape and colour.

### Added

- **The assistant does things on the computer.** Ask it to install
  LibreOffice or the Codex CLI and it first checks what is already there
  (which Linux, which package managers, whether it is installed), searches
  the web when unsure, then shows the command it wants to run on a card:
  what it is for, the command, and what to know (it needs your password,
  it runs a script from the web, it removes files), with **Run** (Enter)
  and **Deny** (Esc). It runs in the background as a systemd unit of its
  own, so closing the island, locking the screen or restarting isled
  leaves it running; the card shows how long it has been at it and its last
  lines, and **Stop** ends it (a package manager asks twice, since stopping
  one halfway can leave things half installed). When it ends, the
  assistant checks it worked before saying so. Commands that need root ask
  with GNOME's own password dialog. Checks that only look run at once;
  anything that changes the computer waits for you, and clearly
  destructive commands are refused outright.
- **Answer Claude Code and Codex from the island.** When one asks
  permission to run something, an alert at the top shows the project and
  the command with **Deny**, **Allow** and, for Claude Code, **Always**
  (the rule Claude Code itself suggests). When one is done, an alert shows
  the first line of its answer. Answered in the agent's terminal instead,
  put away, or with the agent's window in front, it asks in its terminal
  as before. On by default for each agent found, also one installed later,
  with a one-time alert that it is connected; Settings → AI Usage → AI
  Agents turns each one off. Codex needs 0.124 or later, and asks once at
  its next start to trust Isle's hook.
- **The conversation.** The sparkle (or scrolling up) grows the pill into
  the conversation so far, with a field to type in and the mic beside it.
  Select text to copy it; click a command to copy it. **+** starts a new
  one, with **Undo** for 5 seconds. Settings → Assistant sets how long a
  quiet conversation is kept (until midnight, the default, 2 hours or 30
  minutes) and has **Clear the conversation now**; the AI's own copy goes
  with it. Your voice is never kept, only the words recognised.
- **A bot of your own.** Settings → Assistant → Look: eight shapes
  (circle, pebble, squircle, capsule, cloud, hexagon, drop, ghost), eleven
  colours or your own, shaded rather than flat, and a glow that matches the
  bot, the classic violet and blue, or a colour you pick, with a live
  preview.
- **The shelf lights up as you drop files.** A dashed drop zone brightens
  in the dragged files' colours as they come over it and flares as they
  land; a full shelf turns red and the island shakes; new tiles pop into
  place.

### Changed

- The bot has real eyelids, glances about on a spring, perks up and
  bounces with your voice, reads its answer along, nods at a yes, shakes
  at a no, and looks pleased, focused, puzzled or sleepy.
- The glow around the island is livelier: two highlights travel round the
  rim, and it brightens as you speak.
- The assistant answers sooner: its AI starts as the island opens and
  stays ready for 3 minutes after, Codex runs as an app server, and the
  answer shows as it is written. "Still working · 0:12" shows when a step
  takes a while, and the closed island's bot moves while it works.
- The assistant's page in Settings is named Assistant.
- Automatic uses the first AI you are signed in to, in the order Claude
  Code, Codex, Antigravity.
- Your own AI setup is followed: Isle finds the AI tools wherever npm (with
  a prefix of your own), nvm, volta, fnm, pnpm, bun, Homebrew, mise, asdf
  or Nix put them, and takes what your login shell sets for them (another
  config folder, an API key, a proxy). Claude Code signed in through an API
  key helper, Bedrock or Vertex works; Codex with `CODEX_HOME` or a
  provider of your own works; signing out of Codex or agy is no longer
  undone by Isle's copy.
- A model the AI cannot use (not on your plan, renamed) gives way to its
  own default, and a too-old AI tool or a missing Node.js says so.
- Sign in finds the AI tool where Isle found it, and opens Kitty,
  Alacritty, Konsole, Ghostty, WezTerm, foot and others too.

### Removed

- Alerts from Antigravity (agy), whose hooks never ran. agy still answers
  as the assistant's AI.

### Fixed

- An AI tool that runs on Node.js installed as a snap no longer fails to
  start.

## [0.9.0] - 2026-10-23

### Added

- Two things at once in the closed island: with music playing and the
  focus timer running, the cover stays on the left and the timer's ring and
  time left take the right; on a call, the song's bars or the timer do. The
  island widens only as much as they need, and the clock stays centred.
- A reminder before each event with a time in your desktop calendars
  (Google and others through Online Accounts), 5 minutes ahead by default.
  When the event has a Google Meet, Zoom, Teams or Webex link, **Join**
  opens it. Turned on or off, and how long before, under Alerts in Settings.
- Alerts from AI agents: when Claude Code needs your OK, waits for you or
  is done, and when Codex is done, with the project and what it asks for or
  did. **Show** brings its terminal or editor to the front, and nothing
  shows while that window is already in front. Off by default; Settings →
  AI Usage has a switch for each one installed on the computer, and none
  when there is none. Turning one on adds Isle's hook to that AI's own
  settings, and turning it off (or uninstalling Isle) takes it out again,
  leaving yours as they were.
- Reminders have their own tab, as wide as the island, and a long reminder
  wraps over as many lines as it needs.
- An alert waits while the pointer rests on it; on a touchpad, swipe up to
  put it away or down to open it.

### Changed

- The Focus page is a ring with the time left, the work and break lengths
  to change with − and +, and a Start button.
- Notifications are a plain list, newest first, one line each, with Clear;
  their buttons and × show as the pointer passes over.
- What the island shows grows and shrinks with its shape as it opens and
  closes.
- The assistant's button in the open island is a sparkle, not a microphone.
- Only numbers that change or line up (clocks, timers, percentages) keep
  their figures the same width; others read as ordinary text, and larger
  labels are set a little tighter.
- The closed island's signs sit as far in from each end, and the open
  island's tabs and gear line up with its pages.

### Fixed

- Lyrics of songs over an hour long (mixes, podcasts) are no longer asked
  of LRCLIB again and again: it refuses them.
- Clicking a reminder's or an event's × twice no longer asks isled to
  delete it twice.
- A clipboard card shows its text over all the lines it has room for.

## [0.8.1] - 2026-10-23

Lighter and smoother all round, with nothing changed in how Isle looks.

### Changed

- Logging in and unlocking no longer hold the screen still for a tenth of a
  second: Isle builds itself a part at a time, frames drawn in between.
- `isled` is 42% smaller (6.1 MB) and uses about a quarter less memory;
  the files tray's helper is 0.7 MB, loads no OpenGL or Vulkan driver, and
  quits 20 seconds after the tray closes instead of a minute.
- Claude's usage is not asked for while the screen is locked, and isled
  wakes for it only when it is due.
- A computer without Bluetooth, NetworkManager or a battery costs isled no
  wakeups: it waits for the service to appear.
- Speech recognition remembers a computer has no usable GPU and starts on
  the processor straight away.

### Fixed

- The one-line install works when GitHub's API has had enough questions
  from the address for the hour (an office or campus network): it finds
  the latest release from its page instead.
- Lyrics ease only the lines that change; opening the island on
  notifications, the clipboard, usage, the calendar or reminders keeps what
  is already drawn instead of building it again in the frames that animate.
- Searching the clipboard filters the cards it has instead of rebuilding
  them at each key; the music bars, the assistant's glow and the face leave no
  garbage behind each frame, so the shell pauses less to collect it.
- The island's shape is only redrawn when its size changes; the closed
  island's timers tick only while it is on screen.
- Lyrics a song has none of are looked up again after a week, not each time
  it plays; isled shares one connection for its web requests.
- isled saves its state off its event loop and flushes it when stopped.

## [0.8.0] - 2026-10-23

### Added

- Isle draws the island's icons itself, in one rounded style (volume,
  brightness, keyboard light, touchpad, airplane mode, camera, Bluetooth,
  Wi-Fi, display, warning, update, recording), with the system colours;
  a battery on its side replaces GNOME's upright one.
- Each alert's icon moves once as it appears: charging pulses the bolt, a
  reminder sways the bell, Caps Lock lifts its arrow, a stopped service
  shakes, and new notifications, versions and answers bounce. None with
  animations turned off.
- A ring alert (charging, battery, Bluetooth, AI limits) sweeps from empty
  as its badge pops in and its percentage counts up; a volume or brightness
  bar grows from empty; the speaker's waves come and go one by one with the
  volume, and muting fades to the slashed speaker.
- The assistant's face has expressions that morph into one another, after
  [bloub](https://github.com/jeremy-prt/bloub)'s: attentive, surprised at
  the first word, curious while it thinks, happy with an answer, confused
  when it heard nothing, sad on an error, sleepy when left alone. Its eyes
  sit on a ball that turns to the pointer.
- An assistant answer may take two lines in its alert.

### Changed

- Reminders' header and rows are 24 px, so five fit beside the timer.
- A running timer says when it ends ("Ends at 23:56").
- A notification's icon sits beside its text when it has buttons.
- Brightness and the keyboard light say where they apply.
- The assistant's messages and Isle's alerts use the typographic
  apostrophe ("Didn’t catch that").

### Fixed

- A reminder's row kept growing while it was renamed; its selection took
  the theme's orange.
- Long words (an e-mail address, a link) broke with a hyphen added.
- A queued alert is checked again when its turn comes: none for one read
  or withdrawn meanwhile, and only who it is from if the screen is now
  shared. A critical notification interrupted by another alert comes back.
- "N new notifications" counts each notification once, and plays one sound
  when it shows.
- Off states (Bluetooth off, no Wi-Fi, the camera switched off) no longer
  show the "on" icon.
- An alert that follows one of its kind (a second "Charging") animates in
  again, and an update to a ring alert mid-sweep no longer restarts it.
- Opening the island cancels a close still pending; "Isle restarted" no
  longer shows the first time isled starts; Reset all settings keeps focus
  mode's Do Not Disturb.
- The first alert after login is laid out ahead, so it doesn't drop a
  frame; the face draws each frame without leaving garbage to collect.

## [0.7.3] - 2026-10-22

### Changed

- The top bar is glass or black; the theme's own colour is no longer offered
  (a bar set to it before reads as glass).

### Fixed

- Antigravity's logs (one per request) are deleted at the end of the day,
  with its conversations, instead of piling up in Isle's folder.

## [0.7.2] - 2026-10-22

### Fixed

- The files tray's helper (`isle-shelf`) stayed in memory, about 130 MB,
  when something other than opening the tray started it (a drag passing
  the island, at login): it now quits a minute after starting unless the
  tray is shown, as it does after the tray closes.

## [0.7.1] - 2026-10-22

### Changed

- The assistant's steps read as what it does ("Setting the volume to
  30%…", "Turning Wi-Fi off…"), with each step done ticked on a line of its
  own; a long answer is set smaller and lighter, as a paragraph.
- New screenshots in the README: the notifications page, the files tray,
  the assistant at work and its three ways in, and the alerts.

### Fixed

- Alerts with nothing on the right (a reminder, a new song, a summary of
  notifications) sat off-centre; the alert's sides are now even.
- "5-hour limit" and other text in alerts and the assistant no longer has
  the clock's wide digits and dashes.

## [0.7.0] - 2026-10-22

### Added

- **The voice assistant works as an agent, in the background.** A request
  with several steps ("open Firefox, then put it on the left", "find my CV
  and open it") is done one step after another, each step seeing what the
  last one did. Close the island while it works: it carries on, with a small
  mic in the closed island, and the answer comes as an alert. Click the
  island or press Super+I to watch it, and Stop to end it.
- `isled --doctor` checks speech recognition and each AI: where it is
  installed and whether you are signed in, as Isle itself sees them.
  `isle-setup-voice` runs it at the end. Also `isled --version` and `--help`.
- **Type a request instead of saying it**: start typing while the assistant
  listens, or click the keyboard in its panel. No speech recognition runs.
- A Set up button when speech recognition or the model chosen in Settings is
  missing: it opens a terminal that downloads it, with no command to type.
- **Multiple displays**: the island can follow the display you are using
  (Settings), hanging from its top edge there; GNOME's own volume pop-up
  shows on a display the island is not on.
- **Privacy while sharing the screen**: alerts leave out what notifications
  say, and the clipboard history stays hidden, while the screen is shared or
  recorded.
- Notifications keep their buttons ("Mark as read", "Join") on the alert and
  in the list; critical ones and reminders wait until you are back at the
  computer; right-clicking an alert puts it away.
- A switch to another music player when two run, and lyrics online can be
  turned off.
- Settings: open on a click or after a chosen rest; each system alert on its
  own; GNOME's own banners or calendar menu instead of the island's; the
  assistant's shortcut; an About page with the version, help, a bug report
  to copy and a reset of every setting.
- The island says when a newer Isle is out (GitHub, at most once a day; can
  be turned off), and warns, with a Restart button, when its service stops.
- `isled --report` gathers what a bug report needs: versions, what works and
  recent logs.
- Packages: `.deb`, `.rpm` and an AUR `PKGBUILD`, each attested with build
  provenance, besides the one-line install.

### Changed

- **Speech recognition without Python.** The voice assistant now hears you
  with `isle-whisper`, built on whisper.cpp: no Python environment, and about
  a tenth of the space (the program 29 MB and the `small` model 265 MB,
  instead of up to 3 GB). On an NVIDIA, AMD or Intel Arc graphics card it
  runs through Vulkan, in about a second and with a third of the memory; on
  the processor it is about half as fast as before. Integrated graphics are
  not used (Intel UHD crashed). Updating moves a voice set up before over
  by itself: the installer downloads the new model and deletes the old
  Python environment and model (`isle-setup-voice --remove-old` does the
  same by hand). `isled --doctor` shows the models and where speech runs.
- **A calmer voice panel.** Light rises from the panel's edge and flows
  along the bottom, instead of drifting blobs of colour; it follows your
  voice, and your keys as you type. One round button sits at the end: the
  keyboard, Stop while it works, and Send inside the field as you type. The
  face's eyes read along as you type.
- **The assistant checks its work.** An answer's own actions run before it
  answers, so a step that failed is never answered as done: it tries
  another way or says what did not work. Closing an app counts once its
  windows are gone (one asking to save stays open, and you hear so). Out of
  steps, it says where it got to. Slow steps (opening an app, starting a
  player) get the time they need, and an answer in a code block or in plain
  words is read alike from all three AIs.
- Buttons in the island are translucent grey, and alerts take
  the island's own colours: the Claude and ChatGPT plans their own, red when
  nearly used up; reminders and Caps Lock neutral.
- **Nothing of the assistant runs while you are not asking.** The AI quits
  as soon as a request is done (it used to stay ten minutes) and speech
  recognition once your words are text; both run at a lower priority, take
  everything they started with them when they quit, and transcribing uses at
  most half the processor's cores.
- **Lighter when idle.** `isled` sleeps until its next real deadline instead
  of waking every 30 seconds, checks the clock again on waking from
  suspend, and asks nothing about AI usage while that is turned off; the
  files tray's helper quits a minute after the tray closes; on battery the
  music bars rest after 15 seconds without input.
- Updating keeps your top bar settings: the installer sets Isle's look only
  on a first install. It refuses to run as root, stops before changing
  anything on an unsupported GNOME Shell, and says what went wrong when
  GitHub cannot be reached.
- Uninstalling also removes speech recognition and Isle's caches, and lifts
  a battery charge limit Isle set.
- The installer no longer turns other extensions off (Blur my Shell's top
  bar blur, Hide Top Bar, other islands); it says which to turn off and how.
- Sharing the selected text with the assistant is off by default, and the
  spoken language is detected unless you pick one.
- The clock follows GNOME's own (right after waking from suspend and on a
  time-zone change), and times of day follow the 12/24-hour setting
  everywhere.
- `isled` keeps restarting after repeated crashes instead of giving up, and
  can never gain privileges.
- Building from source needs Rust 1.88 (1.92 with the shelf helper).

### Fixed

- **Smoother opening, closing and switching tabs.** The island no longer
  restyles every page whenever the pointer enters or leaves it, or as one
  page takes over from another. While it rests closed, the pages are
  prepared ahead, including any that changed meanwhile, so the frames that
  animate them only draw.
- **New songs no longer stall the island**: covers are decoded once, off
  the main thread, at the size they are shown, however big the cover a
  browser sends.
- Switching between the player, lyrics and outputs no longer restyles the
  whole music page.
- Opening the calendar or notifications no longer rebuilds them unless
  something changed.
- The assistant finds AIs installed with nvm, volta, fnm or pnpm, and the
  Node.js beside them.
- AI usage shows up soon after login: offline at first, Claude is asked
  again within a minute instead of 20; the Usage tab no longer goes
  missing when Isle starts before GNOME Shell asks for it.
- A second `isled` started by hand (`isled --version` did) no longer takes
  over the running one.
- Plugging in at a battery charge limit no longer repeats the Charging and
  On Battery alerts.
- **Nothing is lost behind a fullscreen window**: alerts, notifications and
  reminders wait and show once it is gone, instead of being thrown away; a
  burst of notifications comes as one; a notification counts as seen only
  once it was on screen. Super+I and Super+V do nothing while the island is
  hidden, so nothing listens unseen.
- A login renewed by Codex or agy inside Isle goes back to your own CLI, so
  neither is signed out.
- Reading files in the shell (thumbnails, clipboard images, covers) no
  longer blocks it.
- A song's cover could stay blank after logging in, deleted with the last
  session's covers as it was saved.
- The AI Usage page of Settings had no icon on GNOME's own theme, and the
  typed request's field took the theme's accent ring.

### Security

- Only GNOME Shell may read the clipboard history from Isle's service or
  steer its assistant; other programs on the session bus are refused.

## [0.5.0] - 2026-10-22

### Added

- **A voice assistant.** Press Super+I (or the mic in the open island) and
  ask, in English or Indonesian: play a song, find a file, open or close an
  app, put windows side by side or in a 2×2 grid, add a reminder or an event,
  change the volume, brightness or dark style, write where your cursor is,
  or ask a question. It works as an agent, looking things up on your computer
  and on the web and showing each step, with the AI you already use: Claude
  Code, Codex or Antigravity, picked in Settings → Voice. Speech is
  recognised on your computer; set it up once with `isle-setup-voice`.
- **AI usage**: how much of your Claude and ChatGPT plans' limits is used,
  one plan at a time with its logo, with a warning as a limit nears its end.
  Only the plans you are signed in to show.
- Reminders the assistant sets show as alerts when due.

### Security

- Each AI is started with only web search and reading pages; Isle runs the
  actions it answers with, opens documents and media but never programs,
  never reads folders that hold keys or passwords, even through a link, and
  treats text from other apps and the web as data, never as instructions.

## [0.4.1] - 2026-10-22

### Fixed

- **GNOME Shell could crash** when the island closed in the moment a ticked
  reminder folded away, or when renaming one reminder and then another.
- The island **no longer shakes by a pixel** while it grows and shrinks:
  its contents stay put on screen, and its edges no longer step back.
- **Switching tabs** no longer makes the tabs jump: names open and close
  smoothly, and the Focus page now fits the same width as the others, so
  the island keeps its size from tab to tab.
- One alert replacing another fades over instead of swapping in a frame,
  and an alert shown again while fading out no longer blinks.
- After adding a reminder with Enter, the field keeps the keyboard, ready
  for the next one.
- `isled` stops when its session ends instead of lingering in the
  background.
- Less work while music plays: synced lyrics no longer retry scrolling
  sixty times a second while hidden, the music bars animate without
  re-laying out the island, the output list is not rebuilt as the volume
  moves, and a cover is decoded once.
- Cached covers and lyrics are trimmed to the latest 500 songs.

### Changed

- The Focus page's Break and Focus are round buttons, lit in the phase's
  colour, so the timer and today's reminders share the usual width.

## [0.4.0] - 2026-10-22

### Added

- A **settings gear** in the open island's header, beside the clock.

### Changed

- **Focus and Reminders share one page**: the timer on the left, today's
  reminders on the right, so what to work on sits beside the time to work
  on it. The header has one tab fewer; this page is a little wider than the
  others to fit both.
- **Reminders** look cleaner: an orange title with the number
  still open, a thin ring per reminder that fills with an orange dot when
  ticked, the title struck through at once, then the row folds away; a
  last "New Reminder" row to add one. Four whole rows show before the list
  scrolls.
- **Alerts are slimmer**: as tall as their text (one line or two), with a
  smaller badge and tighter type, so a short alert wastes no room.
- The island opens when the pointer **rests** on it; passing over it on the
  way to the clock or a menu leaves it closed.

### Fixed

- The island no longer flickers open and closed when the pointer passes
  over the top bar, or when it shrinks under a still pointer after
  switching to a narrower page.
- Opening, closing and resizing settle cleanly, with no one-pixel wobble at
  the end, and stop drawing sooner.
- Closing the island right after ticking a reminder no longer leaves the
  list frozen; the reminder stays done.
- The volume alert no longer repeats "Volume" under its title.

## [0.3.0] - 2026-10-21

### Added

- **Calls** in the island, from any app or browser (WhatsApp, Telegram,
  Meet, Zoom, Discord…): the closed island shows a green phone and how long
  the call has lasted, and a **Call** page appears for as long as the call
  lasts. It shows the call live, so you see yourself and whoever you call
  while you work in other windows, with **Mute** and **Open** to go back to
  the call. The preview is drawn by GNOME Shell from the window already on
  screen, so it costs about nothing and records nothing; it hides while you
  share your screen. Both can be turned off in Settings → Calls.
- Right-clicking the closed island during a call brings the call to the
  front.

### Changed

- **Tasks are now Reminders**, laid out as a reminders list: an orange title
  and count, a round tick box, plain rows under hairlines and a New
  Reminder row last (Enter adds one and leaves the field ready for the
  next). A ticked reminder is struck through and folds away a moment later;
  tapping it again in that moment undoes it. Finished ones are no longer
  listed, and the progress ring is gone.
- The shelf holds six files, which still fit the open island's width.
- A file on its way to the shelf lights the drop area with a dashed, tinted
  outline, brighter under the pointer.
- On-screen displays that come with only an icon (touchpad, airplane mode,
  camera) get a title and an On/Off state in the alert.
- During a call the closed island stays slim: the camera and screen-sharing
  dots sit beside the activity, and the open island's header no longer
  repeats the call.

### Fixed

- Typing into the island (Super+V, a new reminder) works on GNOME Shell 50
  and later.
- The first paste from the clipboard history after logging in is no longer
  lost, and pasting works on every keyboard layout (Dvorak, Colemak, a
  Ctrl/Caps swap, Russian, Greek…) and in the Ptyxis terminal.
- A call's preview and Open stay with the window the call is in, and never
  pick another window of the same browser or an unrelated app.
- The microphone dot still shows when another app records during a call.
- The empty shelf shows the same icon in the island and in the shelf
  helper, whatever the icon theme.
- No more warnings in the log when Isle starts while the microphone is in
  use.

## [0.2.0] - 2026-10-21

### Added

- A **Calendar** page, as a calendar widget: the month on the left
  (today in red, a dot under days with events) and the chosen day's events
  on the right. It shows the desktop's calendars (Google and others through
  Online Accounts) and events written in one line on the island, such as
  "Dinner 8:00 pm" or "Standup 9:00-9:15". isled keeps them
  (`Calendar1` on D-Bus).
- Files on the shelf can be copied with a click: a picture as the image
  itself, so it pastes straight into WhatsApp, an AI chat or any web page,
  and other files as files. Double-click opens a file.
- When a file lands on the shelf, the island glows in its colour from its
  bottom corners.

### Changed

- The lyrics: the line being sung large and bright,
  the others smaller and dimmer, faded edges, breathing dots for pauses and
  a long intro, a clearer column for the player with the music bars by the
  title, and proper states for loading, no lyrics and the service being
  unreachable.
- Dropping a file on the island is much quicker: the shelf helper starts as
  soon as a drag begins and takes the drop as soon as the island opens over
  it (about 0.25 s, from over a second), showing where the file will land.
  A drag that goes off elsewhere closes the island again.
- The cover's colour for the lyrics wash is its main hue, not an average
  that could turn two colours into grey.
- The open island lays its pages out at full size from the start and
  reveals them as it grows, so nothing reflows during the animation.

### Fixed

- Files on the shelf keep their × to remove them: a picture's thumbnail
  made its tile grow until the × was pushed out of sight. Tiles now all
  have one size, the same in the helper's window and on the island.
- The island stays steady when a browser moves on to the next video: the
  song, its cover and the dancing music bars no longer drop out for a
  moment between songs.
- Big photos on the shelf no longer make the island stutter as it opens;
  previews are made off the shell's main thread.
- Lyrics opened on a song already playing scroll to the right line.
- No more warnings in the log when the island starts.

## [0.1.2] - 2026-10-20

### Added

- Support for GNOME Shell 47, 48, 49, 50 and 51 besides 46, so Isle installs
  on Ubuntu 24.04 up to 26.10 and the Fedora releases with those versions,
  looking and moving the same on each. Volume and brightness alerts follow
  GNOME 49's new way of showing them, per monitor.
- An [installation guide](docs/install.md): checking the desktop, installing,
  updating, uninstalling, installing offline and troubleshooting.

### Fixed

- Lists scroll with a mouse wheel again: notifications, sound outputs and
  tasks only followed a touchpad.
- The music bars in the closed island keep dancing when the song changes;
  players that drop the title for a moment between songs (Spotify) froze
  them until the island was opened and closed.
- The playing app's badge stays on the cover's corner: with Spotify the
  cover drifted left, leaving a gap before the title, and the badge sat
  apart from it. The same in the song alert.
- `install.sh` finishes without a user service manager (over SSH, say);
  isled then starts when the extension first calls it.

## [0.1.1] - 2026-10-20

### Added

- A one-line install that needs no compiler or cloning:
  `curl -fsSL https://raw.githubusercontent.com/zickrian/isle/main/get.sh | bash`.
  It downloads the latest release package, checks its checksum and installs
  it, leaving an `isle-uninstall` command.
- Release packages with the programs ready-built
  (`isle-<version>-x86_64-linux.tar.gz`), made by a Release workflow for
  every version tag; `install.sh` uses ready-built programs when present.
- Notifications from one app fold into a stack: the newest
  card, the next one's edge under it and "+2 more from Chrome", which
  unfolds them under the app's name with "Show less".

### Changed

- A paused song keeps its cover in the closed island, with the music bars
  resting and dimmed, until the player closes.
- `isle-shelf` draws on the CPU (GTK's cairo renderer): about 28 MB instead
  of 40. A renderer set with `GSK_RENDERER` is kept.
- D-Bus names move to the project's own namespace,
  `io.github.zickrian.isle.*` (`/io/github/zickrian/isle/…`).
  `./install.sh` removes the activation files of the old names.

## [0.1.0] - 2026-10-20

The first release.

### Added

- A code of conduct (Contributor Covenant 2.1) and a security policy.
- A README with a demo, screenshots, installation steps for Ubuntu and
  Fedora, usage, measured resource use, privacy notes and troubleshooting.
- One look across every page: Isle's own solid icons for
  play, pause, skip, close, check, add and the folding arrows instead of
  the theme's; controls are pills and cards share a 12 px corner; the
  Clipboard / Files switch is a segmented control whose chosen segment is
  raised.
- Music laid out as a now-playing card: a large cover beside the title,
  the scrubber and the controls, with lyrics and output as small buttons
  at the top right. Tasks stack today's progress under the ring, drop the
  repeated empty message, and scroll to the finished tasks when unfolded.
- Alerts: the first one shown measures its width right (Volume read
  "Vol…"); focus alerts tint their icon; a critical notification is red; a
  new song carries the playing app's icon; battery and Bluetooth rings hold
  a lit badge; "Keyboard brightness" reads "Keyboard light".
- The closed island keeps the clock centred and whole next to the privacy
  dots. Shelf files that are gone show a plain file icon.
- Tidier pages: Notifications fill the width under a slim row with the
  count and round Do Not Disturb and Clear All buttons; Focus shows the
  time inside its ring with the phase, today's total and one row of
  controls beside it; the clipboard search is a round button that opens
  into a field.
- Notification cards: the app's icon (a system one on a grey
  tile), the title with its time on the right, and a close button in the
  time's place under the pointer. Lists fade out at an edge that scrolls
  on instead of being cut.
- Alerts look cleaner: icon badges lit in the alert's colour with a soft
  gradient, and Caps Lock as its own icon with an "On" / "Off" pill.
- Type set in Inter, which the installer
  now puts in `~/.local/share/fonts/isle`; semibold titles, tighter
  tracking on large figures, medium-weight top bar text instead of the
  theme's bold, and the date without the year ("Tue 20 Oct"). The shelf's
  drag-and-drop window uses the same type.
- Tabs in the open island's header: one per page, the open
  one named on a dark grey pill, and a red dot while notifications are unseen.
  They replace the side arrows and page dots. The island
  reopens on the page picked last (for 5 minutes), and stays on the Shelf
  after a file was dragged onto it.
- The playing app's icon on the cover's corner, found by name when the
  player gives no desktop entry (Chrome).
- A glass top bar, the new default: see-through with no colour of its own,
  and the island as a black notch hanging from the top of the screen.
  "Top bar" in the settings picks glass,
  black (the island blends in) or the theme's colour.
- The closed island sits inside the top bar (32 px), like a notch:
  maximised windows start right below it and the island never covers an
  app. Alerts and the open island still hang below
  for as long as they are shown. "Island inside the top bar" in the settings
  turns it off.

- The island in the GNOME top bar: compact, alert and open presentations
  with spring-driven morphs and a black top bar it blends into.
- Music with cover art, scrubber, controls and synced lyrics (LRCLIB).
- GNOME notifications in the island, a Notifications page and Do Not Disturb.
- Pomodoro focus timer with phase chips.
- Tasks as a plain list with a daily reset of finished tasks: a progress
  ring, an always-ready add field, rename by clicking a title, and finished
  tasks folded under "Completed".
- File shelf with drag and drop through the `isle-shelf` helper.
- Alerts for charging, battery, losing the connection, Bluetooth, volume,
  brightness and Caps Lock.
- Privacy dots for the camera, microphone and screen sharing; a screen
  recording timer with a stop button.
- Volume and output device switching on the music page.
- Daily focus totals and Do Not Disturb during focus sessions.
- Rubber-band stretch when the volume is pressed past its limit.
- Clipboard history on the Shelf page (Clipboard · Files): the 20 latest
  copies plus up to 10 pinned, as cards with search and type filters; click
  to copy, Super+V and Enter to paste, hand-offs to Tasks and Files;
  password managers and chosen apps are ignored.
- The Files tab holds up to 5 files with no scrolling; dragging a file
  towards the island opens it and says whether the file can land, and the
  island stays open while a file is dragged out.
- Right-click brings the music player to the front.
- GNOME's calendar drop-down no longer appears alongside the island.
- Shelf files can be removed with × even without the `isle-shelf` helper.
- The focus timer, and Do Not Disturb during focus, survive the lock screen
  and an `isled` restart.
- `isled` D-Bus service, install and uninstall scripts, product spec and
  D-Bus API docs.

### Changed

- The extension's id is `isle@zickrian.github.io`. `./install.sh` replaces
  an install under the development id `isle@isle.github.io`, keeping its
  settings.

### Fixed

- Lyrics no longer say "Check your connection" when LRCLIB is only busy:
  busy answers are retried at once, and the island tells a busy service
  from being offline. Lookups for YouTube titles are more robust, and media
  without an artist (an Instagram reel) is no longer matched to a random
  song.
- Files can be dragged onto the shelf again: its drop window appeared in the
  middle of the screen instead of over the island.
- An app's logo sent in place of a cover (Chrome does when a page has none)
  is shown on its own, without a dark tile behind it.
- Swiping between pages no longer skips a page or stalls: each swipe was
  counted twice (as a smooth scroll and as clicks), and the leftover of one
  swipe carried into the next. Sideways swipes now turn pages even over
  lists and lyrics.
- Alerts on a glass bar no longer start with an empty black band, and fit
  their content instead of always being 380 px wide.
- With Blur my Shell's popup blur on, the Tasks and clipboard search fields
  were black on black: it restyles every text field in the shell.
- Lyrics over a grey cover are readable: neutral covers now tint the island
  dark, vivid ones bright.
- Text is at least 12 px throughout.

[Unreleased]: https://github.com/zickrian/isle/compare/v1.6.0...HEAD
[1.6.0]: https://github.com/zickrian/isle/compare/v1.5.3...v1.6.0
[1.5.3]: https://github.com/zickrian/isle/compare/v1.5.2...v1.5.3
[1.5.2]: https://github.com/zickrian/isle/compare/v1.5.1...v1.5.2
[1.5.1]: https://github.com/zickrian/isle/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/zickrian/isle/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/zickrian/isle/compare/v1.3.1...v1.4.0
[1.3.1]: https://github.com/zickrian/isle/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/zickrian/isle/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/zickrian/isle/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/zickrian/isle/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/zickrian/isle/compare/v1.0.6...v1.1.0
[1.0.6]: https://github.com/zickrian/isle/compare/v1.0.5...v1.0.6
[1.0.5]: https://github.com/zickrian/isle/compare/v1.0.4...v1.0.5
[1.0.4]: https://github.com/zickrian/isle/compare/v1.0.3...v1.0.4
[1.0.3]: https://github.com/zickrian/isle/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/zickrian/isle/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/zickrian/isle/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/zickrian/isle/compare/v0.9.0...v1.0.0
[0.9.0]: https://github.com/zickrian/isle/compare/v0.8.1...v0.9.0
[0.8.1]: https://github.com/zickrian/isle/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/zickrian/isle/compare/v0.7.3...v0.8.0
[0.7.3]: https://github.com/zickrian/isle/compare/v0.7.2...v0.7.3
[0.7.2]: https://github.com/zickrian/isle/compare/v0.7.1...v0.7.2
[0.7.1]: https://github.com/zickrian/isle/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/zickrian/isle/compare/v0.5.0...v0.7.0
[0.5.0]: https://github.com/zickrian/isle/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/zickrian/isle/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/zickrian/isle/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/zickrian/isle/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/zickrian/isle/compare/v0.1.2...v0.2.0
[0.1.2]: https://github.com/zickrian/isle/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/zickrian/isle/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/zickrian/isle/releases/tag/v0.1.0
