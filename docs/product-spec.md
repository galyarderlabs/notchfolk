# Notchfolk product spec

The single source of truth for how the island looks and behaves. Code that
disagrees with this document is a bug in one or the other; fix both together.

Settings has nine top-level pages: Island, Bar & Dock, Pages, Alerts, World &
Daily Life, Assistant, AI Usage, Integrations, and About. Page visibility and
order live in Pages; page-specific controls stay with that page. Router, MCP,
and external agents live in Integrations. Existing deep links keep their names
or resolve through explicit aliases. About shows the packaged Notchfolk logo,
name, and installed version; upstream attribution remains in the repository
and licence notices rather than in the Settings UI.

Settings → Island → Appearance → Preview changes is on by default. A changed
setting with a mapped page or Music mode opens that target for 4.5 seconds
after the last change; rapid changes share one bounded preview. Unavailable
pages and an island already opened by the user do not start one. Shell-written
state, shortcuts, assistant/provider/model/route/thinking choices, and the
preview switch itself never open the island. Pointer entry cancels the pending
close, and pointer or pin holds the preview open; otherwise it closes and the
earlier Music mode returns 700 ms after closing. Destroy cancels every pending
preview and restore timer.

## 1. Who it is for and what they need

| As a user I want to… | So Notchfolk must… |
|---|---|
| see the time and what is running at a glance | show the clock in the closed island, with live activities beside it (timer ring, music) |
| control music without switching windows | open on hover with cover, scrubber, controls; sing along with synced lyrics |
| keep an eye on a call while I work in another window | show calls from any app or browser: a green phone in the closed island, their length in the open one, a live preview of the call, mute and a way back |
| focus in blocks | run a Pomodoro timer that stays visible while closed (its time left beside the clock when nothing else runs) and chimes at the end |
| know where my time goes | time the app in front, if I turn it on, and show it today, over the last seven days or the last 30 |
| not forget small tasks | write them down in one line, tick them off; tasks survive reboots and power cuts |
| move files between apps | park files on the island and drag them out later |
| move files to and from my phone | scan a code on the island and use the phone's browser: no app, no cable, no account |
| know when something changes | show short, consistent alerts: charging, battery, losing the connection, earbuds, volume, brightness, Caps Lock |
| still get my notifications now that the clock is gone | show GNOME's notifications in the island, keep them in a list, and offer Do Not Disturb right there |
| know when I am being watched or recorded | show privacy dots for the camera, microphone and screen sharing, and a timer while the screen records |
| control sound without opening Quick Settings | change the volume and the output device from the music page |
| keep my laptop fast and cool | never poll what can be watched; animate only while something moves |

Out of scope for v1: water reminders (removed), notification banners in the
island, and desktops other than GNOME.

## 2. Presentations

The island is always in exactly one presentation. `P` is the top bar's
height: 32 px with the closed island inside it (34 px on Large); with the island
hanging below it, 26 px with the compact top bar (the default), GNOME's 32 px
otherwise. A pill keeps 2 px above and below, so its island is 28 px (30 on
Large). `B` is the band the closed island fills: `P` without the space
below the island (28 px in the bar with it on, the default; 32 px with it off).
All sizes are logical pixels.

| Presentation | Size (w × h) | Corner | Shoulder | Content |
|---|---|---|---|---|
| Compact | as wide as it shows, at least 144 (the clock alone) × B | 10 | 7 | Clock, centred; one sign each side (first activity left; a second activity's sign or what goes with the first right), privacy dots after it |
| Compact, hanging | as wide as it shows, at least 164 × (P + 30; Settings 24–40) | 16 | 10 | As above |
| Peek (alert) | fits its content, up to 400 wide × (P + 56); notifications start at 290 and new songs at 300 before growing; 56 high off a black bar; 12 px round the badge on every side, and the value or button as far from the right edge | 28 | 13 | Badge · title/subtitle (a notification's words on up to two lines) · value, level bar or button, centred |
| Peek with buttons | fits its words up to 440, its buttons whole up to 560; buttons that don't fit go on to a line below; 16 px round one lit along its edges | 28 | 13 | Badge · title/subtitle · code · small buttons under the words, from the left |
| Hello (greeting) | 352 wide × (P + 142); the wordmark 320 wide, 16 px round it on every side, drawn a little shorter than the script's own proportion so it sits wide | 28 | 13 | "hello" in a flowing script, white, centred; each letter fades in and grows into its place, one after the other, left to right (480 ms a letter, 200 ms apart); the island's first scene at a login — the word is drawn as the island's very first shape, before any page is loaded, and the notch follows it, so a slow load cannot show the notch first or eat the greeting; its 3 s start when the build is over, not at the paint — and once per arrival at the desktop (a login, or a lock and unlock; looked for again for up to ten seconds if the island is busy at that moment), not again on a rebuild of the island; every decision is logged to `~/.cache/notchfolk/hello.log` (the letters take ~1.1 s of it), or until the island opens or an alert comes; Settings → Hello greeting has a Show button to see it again |
| Expanded | at least 600 × (P + 170) on every page; wider when its tabs and status need room (about 650 with the usual tabs); 720 for lyrics (840 on Large). Never past the display less 16 px each side beyond the shoulders. In the top bar it keeps 8 px clear of the wider side's own items at their preferred width, and Home's cards wrap sooner to stay clear, where its least width still fits; with a side too wide for that, it opens over the bar's items at its required least width. On Home, as wide as its widest row (20 + cards + 8 px gaps + 20): up to three cards share one row, four or more use two width-balanced rows where height allows, and further balanced rows appear only on narrow displays, down to three quarters of the display. With Settings → Island → Appearance → Size on Large, 720 wide × (P + 230): every page 210 tall and laid out for the room, with page type 12% larger | 32 | 22 | Header row (tabs) · page, 20 px in from the sides and the bottom |

Every width is even, so the island sits centred on its display to the pixel.

GNOME Text Size uses one zoomed stylesheet and the same zoom for code-set sizes, never two stacked scale factors. Its fit calculation considers only displays where the island may appear: `primary` uses the primary display alone (or every display if none is primary), while `active` and `all` retain every monitor. Large's 12% page type is independent of that zoom. The Shelf helper receives the same zoom for its CSS, previews, icons, names, and close controls, while its window geometry uses display scale only.

**The closed island's width.** Every visible sign and status chip keeps its
natural width; items on one side have 12 px gaps (10 px in the bar). Balancing
pads keep Notchfolk's resting assistant exactly centred, and the total includes
both sides, their imbalance, the assistant or karaoke centre, and four outer
gaps. Clock-only — the clock with its optional date and Do Not Disturb bell,
but no activity, other status, split capsule, song title, or karaoke — uses 4 px
outer gaps instead of 12, taking 32 px off at 1× without hiding the assistant.
Notchfolk intentionally does not force upstream's 94/130 px clock-only widths,
which would require removing that resting assistant. Combined call duration,
cover, music bars, and a third activity's timer sign all contribute their full
measure; split capsules add their width and one normal gap. The island grows
and shrinks with what it shows, including a time changing from 9:59 to 10:00.

The top bar is slimmed to a thin bezel (status icons and the tray stay in
it) and see-through like glass, with no colour of its own. Settings → Bar & Dock → Top Bar Colour
→ Black top bar beside windows (off by default) turns a see-through or grey bar
black while an app's window on the main display reaches it (its top within 5 px
of the bar: maximized, tiled or moved up there), not in the overview; the bar
eases between the two as GNOME's does, and the island stays where it is. The island has
four looks, chosen in Settings → Island → Appearance → Island; Black is the default:

- **Black**: a black notch hanging from the top edge of the screen with
  concave shoulders.
- **Glass**: what is behind it (windows and wallpaper) blurred with GNOME
  Shell's blur (radius 22) and toned in the same pass. Notchfolk's brighter
  glass keeps colour in a wide band (`lo` 0.08, `span` 0.78), holds bright
  backdrops deeper from `knee` 0.35 (`deep` 0.30), and adds a cool milky fill
  of rgba(89, 97, 115) at 30%. Its custom dome lens bends the backdrop across
  the face (`lens` 64, `band` 32, `spread` 1.0), with sheen, a soft inner glow,
  and a white rim lit from 38% at the top to 24% at the bottom.
- **Clear Glass**: a lighter, near-transparent glass keeping Glass's blur and
  light-catching edge, under a faint veil of rgba(5, 6, 9) at 7% instead of
  Glass's milky fill. More of what is behind shows through: its lightness held
  in a wider, brighter band (`lo` 0.10, `span` 0.90, so a white page comes
  through at full brightness) and only bright highlights pulled down (`knee`
  0.55, `deep` 0.25), with crisp edge refraction (`lens` 24, `band` 26,
  `spread` 0.80, `rim` 0.55) and little sheen or glow. It shares Glass's
  translucent controls and accent styling, without the tint slider.
- **Crystal**: built-in rippled clear glass with no smoke and no requirement
  for Blur My Shell or another extension. It uses a smaller radius-12 blur,
  holds bright backdrops deeper (`knee` 0.30, `deep` 0.60), and adds still
  simplex-noise ripples (`frost` 0.1, `ripple` 0.5), fine grain (0.1), colour
  fringe (`spread` 0.117), and a round refractive bezel (`lens` 22, `band` 54).
  Its panes and selected tabs use a faint white glass layer rather than a dark
  smoke.

For **Glass**, a Glass slider beside it (Settings → Island → Appearance → Glass) runs from that glass to
dark smoked glass, as GNOME Shell's own blurred menus: what is behind dimmed to
about two fifths with its colour kept, under a thin dark smoke, no sheen or
glow, a faint rim. Buttons, rows and fields follow it; on the dark end they
are flat panes of white, so channels such as the timer's steppers still show.

Glass is cut to the island's exact shape, shoulders and corners included, so
nothing shows outside it. Ordinary windows contribute their visible frame bounds,
not their larger buffer bounds; override-redirect windows keep actor bounds and
the excluded window stays out. Its lit edge continues smoothly through the
shoulders, and its copy of the top bar uses the bar's transformed position
through every holder rather than assuming GNOME's original panel box. Everything
on it is made of the same material: buttons frosted (white at 14%, lit along
the top), rows and cards a pane with a lit rim, commands and code sunk in
darker wells, a call's preview with the glass round its corners, and greys a
step brighter so text reads over bright windows. An answer (Allow, Run, Join), a toggle that is on (Do Not Disturb,
Mute, lyrics, the output button, world clocks), the volume's fill and the
caret take GNOME's accent colour (the user's, from GNOME 47; blue before); an
OK stays white. The assistant's and the alerts' light follows the island's
shape on Black and Glass alike; on Glass it keeps to the edge, each colour
lit by its own lightness, so it never burns to white.

Colours fit the look. On Glass the signal colours are lifted a quarter
towards white, so they read on the lighter grey without glaring:
alerts' badges and icons, the agent's tick and cross, the recording and
privacy dots and the service warning; red, green and orange text (a
recording's length, a call's phone and length, Reminders' title, the
calendar's month) and links likewise. The timer instead uses orange while
focusing on Black, white on translucent looks, and green on every break. Text picked in a field takes
the accent. Small times and captions (a notification's or a chat's time,
a command's output) are white at 46% on Black, the least that reads at
4.5:1, and 64% on Glass. A control that can't act is dimmed to 35% opacity
on Black, 41% on Glass, and takes the new look's dimming at once when the
look changes. Usage bars and AI alert tones share the plan's exact mark colours; those AI colours stay
unchanged on Glass, Clear Glass and Crystal, while an unknown alert tone falls back to neutral.

Closed, the island sits inside the 32 px bar (34 px on Large, against 26 px
of bar when it hangs below instead), 28 px tall (30 on Large), so it stops
just short of maximised windows while the bar's other buttons stay centred
in its full height (Settings → Island → Appearance → Space below the island,
on by default; off, the island is as tall as the bar). Maximised windows
start below the bar, so the resting island never covers an app and no screen
space is lost to it. Alerts and the open island reach below the bar; they
cover windows only for as long as they are shown. Their content sits below
the bar's height, and the open island's header row fills the bar. In the
settings the closed island can hang below the bar instead ("Compact,
hanging"); Island height (24–40 px) then takes the place of the space below
the island.

**Hide the top bar** (Settings → Bar & Dock, off by default) lets windows use
the whole display. The panel stays mapped for GNOME's menu source but is
transparent, hidden from picking, and removed from struts and the input
region; Glass does not copy it. The island's Quick Settings button opens
GNOME's own grid, sliders, and actions after the bottom anchor's layout is
resolved, including GNOME 46. The menu takes the current Black/Glass look,
including Follow Blur My Shell, without replacing those controls. The
standalone island stays out of the overview/search path. Its edge-reveal
target follows the settled width on each display. Turning the setting off or
disabling Notchfolk restores the panel's opacity, picking, struts, input
region, and GNOME's own Quick Settings toggle.

Type is set in Inter (installed with Notchfolk), semibold for titles, nothing heavier than bold, and slightly tighter
tracking on large figures. Notchfolk adds no text or icon shadow to the top
bar; its camera, Home, alert and assistant styling keeps its own deliberate
shading.

A slider takes the bar from glass to its chosen black or white tone; the
island keeps its look. Dark tone is black with white text. Light tone is white,
with dark text from 35% opacity upward and wallpaper-dependent text below it,
read even when the separate dark-text switch is off. All the way to black, bar and island read as one shape:
the shoulders then curve out of the bar's lower edge instead of the screen's
top. That band above the shoulders goes and comes back with the bar: under a
full-screen app, or with the bar hidden by another extension, no black block
stays above the island with no bar behind it. On a first install, the bundled
appearance sets glass and the slim bar once per user on user installs; system
packages use non-locking dconf defaults, and updates do not replay the preset. Blur My Shell and extensions that take the island's place are
reported rather than changed. Settings → Control Center → Appearance selects
the bundled MacTahoe themes, icons, cursors, Inter, and JetBrains Mono, or
restores the desktop baseline.
Notchfolk's colour is one declaration in the bar's own style: it writes it only
when it is not in effect (however another extension spells or orders the style),
keeps other extensions' declarations as they are, puts its colour back if
another extension takes it out, and takes out only its own when it stops.

**Bottom-edge layouts** is off by default. When enabled, completing a
pointer window move in an outer quarter of the bottom monitor edge places
the window in the corresponding lower quarter of that monitor's workspace.
The top and side targets belong to Mutter. Keyboard moves and window
resize grabs keep their normal behavior.

**Wallpaper Schedule** is off by default. It applies the selected evening
image to both wallpaper slots at the chosen local hour and restores the
regular wallpaper for each color mode at the chosen daytime hour. The
appearance controller preserves a wallpaper changed through GNOME and
pauses the schedule. A color-mode change does not resume it.

First installation offers a staged desktop preview. Skip keeps the installation
defaults, while Apply writes the chosen island shape, material, wallpaper,
widget visibility, and Assistant shortcut. Previous installations can open the
same setup from Bar & Dock. Preset writes are checked before applying. Assistant
provider selection remains explicit.

Activity profiles hold a baseline for the settings they touch. Applying
Desktop Setup in Work, Gaming, or Meeting saves those choices to that profile.
Returning to Personal restores the island, wallpaper slots, widgets, and
Assistant shortcut that the profile changed. A direct edit outside Desktop
Setup survives later profile changes. Meeting and Gaming share Do Not Disturb
ownership with the focus timer. An explicit change to the GNOME switch is
respected for each active reason.

Spotlight answers arithmetic, compatible units, and IANA time zones locally,
with a single arithmetic answer when the GNOME Calculator provider is available.
The action copies the answer to the clipboard. GlideDock opens per-window
previews through its app context menu and removes closed windows while it is
open. Starting capture or activating presentation privacy closes the preview
menu and drops the live thumbnails.

With **Top Bar Colour** off, Notchfolk writes no bar colour, transparency, or
text style and only sizes around the island. A black island blends into a
Notchfolk-coloured dark bar only at 100% opacity, or into an external bar whose
actual background is opaque RGB 0,0,0; its shoulders then remain below the
bar's edge. Transparent overview, light-style, dark-grey, and unstyled bars do
not blend, so the island hangs below them as a notch. Panel style changes are
coalesced before redraw and emit only an actual blend change.

**Keep GNOME's clock** (Settings → Bar & Dock → Top Bar Clock, off by default)
keeps GNOME's own clock and calendar menu usable. Notchfolk moves the clock
only when it is still in GNOME's centre box, placing it in the right box
immediately before Quick Settings while a spacer reserves the island's room.
The original parent and index are restored when the option is turned off or
Notchfolk is disabled. A clock another extension already moved stays in that
extension's parent; if another extension takes it elsewhere later, Notchfolk
forgets its restoration record rather than pulling the clock back. While the
option is on, Notchfolk's extra bar clock is suppressed without rewriting its
saved choice, and the kept GNOME clock fills the bar-clock role below.

**Top bar items** are off by default. Their master switch adds the Notchfolk
menu (Settings, Lock, Suspend, Restart, Power Off), focused app and its window
actions, workspace dots, and assistant sparkle; each has its own switch. The
existing top-bar clock and colour settings remain independent. GNOME's Quick
Settings and other extensions' items stay in place, with overflow behind a
paging “+n” button; GNOME's workspace button is hidden only while Notchfolk's
dots replace it. The menus use the current island look, including Follow Blur
My Shell, and all moved or hidden items are restored on disable. With
**Keep the island's clock too** off, the closed island suppresses its duplicate
clock only while the active bar-clock role is visible—Notchfolk's own clock,
or GNOME's kept clock while Keep GNOME's clock is on—and restores it otherwise.
Thus Keep GNOME's clock never adds Notchfolk's extra clock as another duplicate;
turning Keep the island's clock too off leaves only the one bar clock. Panel
destruction cancels pending placement work and prevents new idle work during
session teardown.

**Dock** is off by default. It reuses GNOME's Dash on the main display, keeping
favourites, running apps, their order and menus, and Show Apps rather than
recreating them. Its 40 px icons sit 6 px from the bottom edge in an
independent Black, Glass, Clear Glass, Crystal, or custom-colour shape. Glass
tint and custom colour/opacity do not rewrite the island's choices. Magnification
is on by default: the pointed icon rises 4 px and grows to 1.3 times its size,
each neighbour half as much, without changing the dock's length. A 4 px
contrast-aware running dot stays between the icon's foot and the dock edge while
the icon rises, and is placed again after style, allocation, or visibility
changes without duplicate watchers. Dock corner radius is clamped to half its
current width and height so GNOME 46 cannot stretch an initially empty dock into
square corners. Trash is on by default, opens the local `trash:///` folder, and
shows whether it contains items; app names follow the dock look. Window
minimize/restore geometry points at each app's dock icon.

Settings → Bar & Dock → Hide automatically (`dock-auto-hide`, default `off`) can
keep the dock shown and reserve its room, hide it **When a window overlaps**, or
hide it **Always**. Overlap follows windows on the current workspace, with 100 ms
to confirm coverage and 250 ms to confirm a 12 px clear gap. A hidden dock returns
after the pointer rests 120 ms on the bottom edge beneath it (300 ms while
dragging, within 12 px of movement), not merely by passing through. After the
pointer leaves it waits 300 ms, or 100 ms once a click's action was used. Item
menus, icon drags, keyboard focus within the dock and the overview keep it shown;
a modal dialog or pressed mouse button suppresses edge reveal, except for a drag.
Fullscreen windows and another extension's replacement panel still take precedence.

The dock also stands in for GNOME's overview dash and yields to fullscreen
windows. Another extension's replacement panel blocks it and leaves a read-only
reason in Settings. Dash to Dock and Ubuntu Dock are disabled only after the
confirmation dialog; their approved UUIDs remain internal state. Turning the
dock off or removing Notchfolk restores them, while a temporary block restores
them without forgetting approval, and a queued disable rechecks a newly blocked
panel before acting. Overview dash visibility/height and the Activities button
are restored only while Notchfolk still owns those properties: an initially
hidden actor, or one another extension changed meanwhile, is not forced back to
Notchfolk's old snapshot.

Four optional appearance integrations are off by default and local only:

- **Blur pill with Blur My Shell** delegates only an eligible Glass or Clear
  Glass pill to Blur My Shell's Popups pipeline. Notchfolk keeps its own
  backdrop until Blur My Shell acknowledges the target; split, tabbed, lifted
  and otherwise unsupported shapes stay native. Crystal and followed looks
  never delegate. While the look, opt-in, and resting-pill shape allow
  delegation, the target is a sibling immediately below the island, never inside
  its actor tree, so Popups does not rescan the island. Split, tabbed, lifted, or
  invisible surfaces keep the target hidden and use the native backdrop; turning
  delegation off or tearing down destroys it. Reparenting, visibility, duplicate
  acknowledgement, and cleanup are handled explicitly. The Settings row is hidden
  when Blur My Shell is absent.
- **Follow Blur My Shell** reads the pipeline for the top bar from either a
  user installation's schemas or the distribution's system schemas. It covers
  the island and dock, leaves the top bar's colour to Blur My Shell, and gives
  Quick Settings and Notchfolk's bar menus the same followed look behind
  GNOME's unchanged controls. Open menus and the dock refresh when the followed
  pipeline changes. Saved Notchfolk looks and colour choices are not rewritten.
  Conflicting controls say “Controlled
  by Blur My Shell,” and the saved look returns as soon as following stops.
- **Blur the overview's background** caches wallpaper layers through GNOME's
  shared BackgroundManager/BackgroundSource instead of redrawing every frame,
  adding no separate wallpaper loader or request flow. It yields to an active
  Blur My Shell and destroys every layer when rebuilt or disabled.
- **Dark text on a light wallpaper** reads only native local wallpaper files,
  never the screen and never a network URI. Luminance hysteresis (0.62/0.54)
  prevents flicker; overview transitions suppress the light-bar class, and
  disabling the option or Notchfolk removes the reader, signals and class.

Notchfolk sends nothing anywhere through these integrations and adds no network
endpoint. Disabling Notchfolk or Blur My Shell restores the previous desktop
state without requiring either integration.

### State details

Every state change shows in the icon, not only in colour, so it reads at a
glance (and for colour-blind users):

| Control | Off | On |
|---|---|---|
| Do Not Disturb | bell outline, grey chip | crossed-out bell, indigo chip (the accent on Glass); crossed-out bell in the closed island while the clock is present |
| Timer | ▶ Start pill; Work and Break lengths can be changed | ⏸ Pause while it runs, ▶ Resume when paused; a round reset beside it once started; the lengths locked until Reset, in grey with faint − / + |
| Lyrics | speech bubble outline | filled bubble, lit button |
| Completed tasks | arrow pointing right, folded | arrow pointing down, listed |
| Play / pause | play | pause |
| Task | empty circle | white circle with a black check; title struck through |
| Mute (call) | microphone, grey round button, "Mute" | crossed-out microphone, white button (the accent on Glass), "Muted"; a red crossed-out microphone on the closed island's right |

Controls that cannot act right now (Clear All with nothing to clear) stay in
place, dimmed, so the layout never jumps.

### Motion

- Width, height, corner radius, shoulders, and pill gap use one spring for
  growing and shrinking: stiffness 155, damping 25 at the default 550 ms. Every
  geometry value approaches its target without crossing it and back; shader room
  reserved for growth is not an overshoot animation.
- **Settings → Island → Behaviour → Open and close speed** (`island-motion-ms`)
  covers 250–1000 ms in 50 ms steps, default 550. The same motion plays faster or
  slower: stiffness scales with pace squared and damping with pace, clamped to
  the schema range, so no speed overshoots. Existing values are not rewritten.
- Growth-linked content cross-fades, page slides, alert icon/level motion,
  warm-ups, and screenshot waiting use `paced()` and keep in step. At the default
  pace, content cross-fades are outgoing 160 ms and incoming 320 ms after a
  200 ms delay, and pages slide 48 px with a 260 ms ease-out fade. Auto-hide,
  alert durations, independent warm-up gaps, song fades, and the pointer-rest
  `hover-delay` setting keep their own time. Bot, notification, and music-bar
  animations keep their own motion.
- Buttons, cards, icons and choice rows share fixed touch motion, independent of
  the island's open/close speed: press 80 ms, release 200 ms, icon out/in 70/170 ms,
  appearance 180 ms and movement 220 ms. A press dips content by at most 4 px or 16%
  without changing its hit box; rows and cards dim to 185/255 instead. Icon changes
  use one actor, choice highlights slide to the selected button, and reflow slides
  existing children from their old whole-pixel positions while newcomers fade in.
  These run only while mapped with system animations enabled. Clipboard and reminder
  removals hold their lists still until fade/fold completes, a refused reminder deletion restores its row,
  and new voice work resets both the overall and per-step clocks without changing the
  existing 8 s “Still working” delay.
- Corners are clamped every frame so they never exceed the visible body: the
  outline stays clean at every size in between. Rings in alerts keep their
  existing sweep from empty to their value over 1 s, starting 350 ms in.
- With "reduce animations" on, everything jumps to its end state.

## Web demo runtime

The website demo is a local, memory-only fixture, not a connection to GNOME, notchfolkd, a provider, or a phone. Each island owns its state; reload restores the published fixtures. Canonical tabs follow `pageOrder.js`, Call appears first only while its fixture is active, and Lyrics is a Music mode. Music, Timer, Call, Notifications, Calendar, and Home controls change only their own island's fixture. Desktop-only actions are removed or visibly disabled; the demo never claims to open windows, execute commands, capture media, pair devices, activate notifications, or change system settings. Clocks and animations run only for the visible page and stop offscreen, while reduced motion jumps to the settled state. Every enabled control has an explicit action and accessible name; `docs/island/demo/control-inventory.md` records every legacy landing and renderer disposition.

## 3. Interaction flow

| Input | Closed / alert | Open |
|---|---|---|
| Pointer rests 120 ms (Settings: 60–1000 ms, or click only) | Open on the default page | – |
| Pointer on the hidden island (Settings: auto-hide) | Fades back in; then as the row above | – |
| Pointer rests 100 ms on the small tab (Settings: auto-hide → Rest as) | Open in one move, never by way of the closed island; a pointer only passing by doesn't | – |
| Pointer leaves | – | Close after 300 ms (not while typing or dragging a file) |
| Click | Open now (an alert opens on its page); a timer, cover/bars, call phone, or bell opens its own page, while elsewhere keeps the usual choice | Normal button clicks |
| Middle-click | Play / pause | Play / pause |
| Right-click | On an alert: put it away; else bring the call, or the music player, to the front | Bring the music player to the front |
| Pointer on an alert | Holds it; it goes 1.5 s after the pointer leaves (one asking, a reminder or an event keeps its own time). One the pointer doesn't open (with a button) and an answer show a × on their icon to put them away | – |
| Two-finger swipe up / down on an alert | Put it away / open it | – |
| Super+V (GNOME's calendar shortcut) | Open the clipboard history, search ready, held open (Settings → Pages → Clipboard History may leave it to GNOME's calendar) | Close |
| Super+I (Settings: any shortcut) | Ask the assistant; typing while it listens types the request instead | Speak again |
| Click a tab | – | Go to that page |
| Pointer rests on a tab (Settings → Island → Behaviour: Switch tabs on hover, off by default) | – | Go to that page once the pointer has rested on it 150 ms; never in the first 400 ms after the island opened, and not again while the pointer stays still as the tabs slide |
| Ctrl+Tab or Ctrl+PageDown/Up, Ctrl+1–9 (the open island holding the keyboard) | – | Turn the tabs (Shift goes back); pick the nth tab shown, in the order Settings gives |
| Scroll, or swipe with two fingers, over the header (tabs and status) | – | Change page: down or right the next, up or left the one before; one page a swipe, one a wheel click (at most one every 0.2 s while it spins); stops at the first and last page |
| Scroll, or swipe with two fingers, over a page | – | Lists, lyrics and the calendar's events scroll; the page never changes |
| ← → ↑ ↓ Enter (search field) | – | Choose a clipboard card in its row or grid; Enter pastes into the window in front when Auto-paste with keyboard is on, otherwise it only copies |
| Esc | – | Clear the search, stop typing or renaming; then close when opened with Super+V |

**Default page on open**, first match wins: the page of the alert being
shown → the page picked by hand (a tab, a Home card, or the Shelf after a file
was dragged onto the island), remembered for 5 minutes and forgotten when a
call starts → Call during a call → Notifications if some arrived unseen →
Home, when its tab is available. With Home turned off, the previous fallback
remains: Music with a current track → Timer once a session has started → the
first available tab.

Pages, in order: **Call** (only during a call) **· Home · Music · Notifications ·
Timer · Reminders · Shelf · Terminal · Calendar · Calories · Water · Prayer ·
Weather · Usage · Router · Apps · Phone · Devices · Vitals · Camera** (a page
with its own switch — Apps, Weather, Usage, Router, Phone, Devices — only with
it on; Usage only with an AI plan found, Phone and Devices only while one is
connected), one tab each in the header. Settings → Pages reorders them:
its arrows move each tab and Reset Order puts Notchfolk's own back (`page-order`,
empty for the order above, a page left out going after the one it follows
there); the open island and Ctrl+1–9 follow at once, and the Call tab always
comes first. Lists scroll with the wheel or touchpad and never show a scrollbar.

## 4. Closed island

- Where it is: on the main display, in its top bar; or (Settings) on the display of the window in use,
  moving there once closed. A display without the top bar has the island hang from its top edge, with
  a header of its own when open, and GNOME's clock comes back to the main top bar meanwhile.
  On a display without GNOME's panel, another extension's top-bar clock under the island is temporarily
  hidden and its opacity, interactivity and natural width are restored when the island leaves or Notchfolk stops.
  Asking for Settings activates an existing Notchfolk Preferences window instead of opening a duplicate.
- Auto-hide (Settings → Island → Behaviour, off by default): **Always**, after the pointer has been off the
  closed island for the chosen wait (3 s by default); **With the top bar**, at once as another
  extension hides the bar (Hide Top Bar, Just Perfection) and back with it; **Beside windows**, after
  the wait while an app's window under it reaches the top (its top within 5 px of the bar:
  maximized, tiled or moved up there), not in the overview. It fades out (180 ms), clock and
  activities with it, and the clock's place in the bar stays empty. Hidden, only its top band (the
  bar's height, or 2 px at a display's top without the bar or with the bar hidden by another
  extension) takes the pointer: pointing there brings it back without opening it (it opens once the
  pointer moves on it and rests again), and what is below takes clicks as if it weren't there; on X11
  (GNOME 49 and older) that holds in the top bar only, as a display without it keeps the island's
  input region. Alerts, the open island and the assistant still show. How the hidden island rests
  (Settings → Island → Behaviour → Rest as): **Out of sight**, drawn up as above, or **A small tab** — a flat
  64 × 6 px tab hanging from the middle of the top edge in the island's look, its bottom corners round.
  Resting the pointer on the tab a tenth of a second opens the island in one move (never by way of the
  closed island); a pointer only passing along the top edge goes on by. Over a full-screen app it always
  rests out of sight.
- A top bar another extension shows over a full-screen app (Just Perfection, Hide Top Bar's reveal;
  #83, #116) holds the island as on any desktop: the island shows in it, takes the pointer and alerts,
  and auto-hide works as without the app; once the bar goes, so does the island, as below.
- Over a full-screen app the island is GNOME's to hide, and alerts wait until the app leaves full
  screen; with Settings → Alerts → Over full-screen apps on, it stays there hidden instead and shows
  only for alerts (and the open island or assistant asked for), never on pointing. With Settings →
  Appearance → Reveal in full screen on (off by default), it stays there hidden too, out of sight,
  and takes no pointer at the top edge: the app keeps it for its own toolbar (#128). A push brings
  the island back until the pointer leaves, whatever auto-hide is set to: the pointer pressed up
  against the top edge within the closed island's span, 100 px of motion within 1 s (a pressure
  barrier, as GNOME's hot corner; none on a display with another directly above it). Brought back so,
  it shows without opening until the pointer moves on it and rests. Copies on other displays do the
  same, and alerts still wait there unless Over full-screen apps is on. On X11 (GNOME 49 and older)
  the hidden island leaves the input region there too.
- Centre: the clock (24- or 12-hour as Settings → Island → Clock says, by default as GNOME's clock; with 12 hours a smaller, dimmer AM or PM beside it, unless Settings → Island → Clock → Show AM/PM is off; times in lists keep AM or PM either way), exactly centred; while the screen records,
  how long it has been recording in its place. A call keeps the clock (its length is on the open
  island).
- Date: Settings → Island → Clock → **Date in the island** controls Notchfolk's numeric `%-d/%-m` date beside the clock, music, calls, and timer. It is off on a fresh install; an upgrade from a version that always showed the date materializes it on once, and later choices, including off, are preserved. Recording, karaoke, and a service failure hide the date. Song title explicitly outranks recording and the date switch for their shared label, so the artist remains visible. Clock-away fades an enabled date with the clock and preserves its room; a disabled date takes no width. Status placement is measured again when the clock, date, or privacy dots change width.
- One island, one sign on each side of the clock. Left: the first activity that applies, in the order
  screen recording → a call → music (a song playing or paused, until its player closes; a browser's
  video or voice note until it is over, at its end or paused a minute; none with the Music page left out) → the timer (a session or break under way); with none, a white dot while
  notifications are unseen. Right, first that applies:
  1. a warning (Notchfolk's service stopped; a click offers to restart it);
  2. the bot, 18 px, in the look chosen, blinking and glancing every few seconds (the assistant works
     on a request or a command runs with the island closed; a click shows it);
  3. a red crossed-out microphone while a call is muted;
  4. the second activity's sign: the timer's ring (draining as the phase runs, with a hand at its end), the song's
     cover, or a call's green phone;
  5. what goes with the first activity: the song's music bars, or the timer's time left.

  A third activity and later ones show only in the open island.

  | Shown | Left | Right |
  |---|---|---|
  | Screen recording | breathing red dot | – |
  | Call | green phone | – (red microphone while muted) |
  | Music | cover art | music bars |
  | Timer alone | a still timer glyph | its time left, as large as the clock and on its line |
  | Timer with privacy dots | its ring | the dots |
  | Call and music | green phone | the song's cover |
  | Music and timer | cover art | the timer's ring |

  The timer's glyph, ring and time are orange while focusing on Black, white on translucent looks, and green on
  a break, and dim while paused. Its ring drains from 12 o'clock with a hand at the end; the countdown rounds up
  to the next second, so the last second reads 0:01 rather than 0:00. The bars dance only while the song plays and
  the closed island is on screen, and rest
  after a minute without input; paused, they rest and dim, and the cover stays until the player
  closes (a browser's, until it is over). With Settings → Alerts → Music → **Bars move with the music**
  on (and cava installed), the bars follow the song instead, low notes on the left. Closed islands share
  one cava, which runs only while an enabled bar set is mapped and its song plays, and stops with the last
  one. True short rests remain visible; after 1.5 s without useful cava input, the bars dance again rather
  than flatten when cava hears the wrong source. A cava that exits after producing frames restarts after
  5 s while still wanted. While paused, × on the Music page puts the player away until it plays again.
- Privacy dots, in the same island after the right side's sign: green camera, orange microphone,
  blue screen sharing (7 px, 4 px apart). On a call the microphone's dot shows only while another app
  records too. Settings → Island → Behaviour → Privacy indicators. While the Shelf is shared with a phone,
  a violet dot joins them, so sharing is never forgotten.
- The Router chip, spread with the live statuses like the weather's (Pages → Router,
  off by default): the gateway's cost estimate (always "est.") and a health dot — green connected,
  grey offline, red unauthorized, pulsing while the gateway reports requests running. If the chip
  is enabled but the gateway is unavailable, it says Offline, Setup, Auth or Update so the toggle
  never appears to do nothing. The separate Show on the notch switch controls the chip.
- Do Not Disturb: a small crossed-out bell before the time (or the recording's length), the time still centred,
  whatever the sides hold. It hides while the clock is away so it never stands alone. Clicking it opens
  Notifications; the Notifications tab carries the same crossed-out bell from every page.

## 5. Pages
The pin: the open island's header carries a pin that keeps it open when the pointer
leaves - for reading lyrics, watching a timer, dragging files to the shelf while working
in another window. Pressed again it unpins, and the island closes as usual; a real close
(Esc, the pages' own) still closes, and a pin lasts one opening only: the next time the
island opens, it is unpinned.

The karaoke compact: while the Music page's Karaoke switch is on, a song plays and its
lyrics are synced, the closed island's centre becomes the line being sung - the cover left,
the wave right, the clock and the date waiting. The line fades between lines, ellipsizes
when one runs long, and keeps the assistant's own click: nothing the mode shows costs the
assistant its home. Nonempty lines resize within the existing shrink/grow band. An empty
current line returns to the normal clock, assistant and width until a nonempty line starts.
Off, paused, or a song without synced lyrics, the closed island is exactly what it is without it.

The song title compact (Settings → Island → The closed island shows): while a song plays, its title and artist take
the clock's and the date's place in the closed island, cut short past 200 px; paused or
with the karaoke line on, the clock and the date come back.

Split pills (Settings → Island → Appearance → Split pills, off by default; the Pill shape only) keeps
the first activity and the clock together in one pill and gives a second and a third
activity (a call, the music, the timer, in that order after a recording) a round capsule
each beside it, as wide as the pill is tall and 4 px apart, their sign in the middle (a
cover there is the ring's size, round); the activity's chip leaves the sides, and a status
switched off in Settings shows nowhere, capsule included. The capsules part once the island
rests, joined at first as a drop pinching in two (320 ms); while it moves, and for the open
island, the small tab and alerts, it keeps a single outline. An active timer on its own (running or paused) also
takes a capsule instead of leaving its chip beside the clock; an idle timer has no capsule. The first compact frame
applies the saved Split pills choice and canonical pill shape before measuring, so a timer already active at startup,
including beside a paused song, never waits for a playback change to split. The Notch shape keeps every activity in
the island, and music alone stays one pill.


Every page shares the header row inside the top bar. On
the left, a tab per page: icons, the open page's in a lit pill with its
name, and a red dot on Notifications while some are unseen. On the right a
red "● 0:42" pill while the screen records (click to stop), a green "📞 1:15"
pill during a call on any page but Call (click: the Call page), the privacy
dots, the music bars, the assistant's sparkle, `[timer ring] Tue 20 Oct 12:26`, Quick Settings in
standalone mode, and the gear. The header's sparkle is hidden whenever the top bar shows its own Assistant button.
The first tab's pill, the gear's icon and the pages' contents share the same 20 px edges; every tab is 26 px
tall, 3 px from the band's top and bottom, the open one's name on the clock's line. When the tabs and
the status together need more than 600, the island grows to fit them, by the same amount on both
sides so it stays centred. Room for the timer ring and music bars is reserved while they are away,
so starting either activity does not widen the open island. The Call tab, its phone in green, only
shows during a call. Scrolling or
swiping over the header changes the page (see §3). With Settings → Island → Appearance → Icon-only tabs on, no
tab says its page's name — the open one's pill rounds its icon alone and the header asks for less room
(screen readers still read each tab's name). With Capture button on, a screenshot button sits beside the
assistant's sparkle: the island closes, GNOME's screenshot tool opens, and the shot then shows in the
island as an alert (its thumbnail hidden while the screen is shared). Capture waits for geometric rest,
settles split pills and views, then hands off once after paint so the island is not captured mid-close.

Pages sit 20 px in from the island's sides and from its bottom (cards' 12 px corners concentric with
the island's 32); on each page rows and columns line up on shared edges, and buttons and switches
come in one size each (text buttons 25 px tall, an alert's own included).

**Prayer** shows the city and date above an amber Up Next card and the day's five prayer times
on a curved timeline. The card shows the next prayer's local name, time, countdown and a progress
ring. Its bell switches prayer reminders on or off using the same preference as Settings → Island →
Daily Life. The timeline highlights the next prayer and names the schedule source and time zone.

**Home** (on by default; Settings → Pages turns it off like any page) is the other pages at
a glance. Settings → Pages → Home picks its cards (`home-cards`; Notifications, Timer, Reminders and
Calendar at first), in the fixed tab order whatever order the setting stores. A card appears only
while its page has a tab, and Music's only with a current track; a pick remains saved while its page
is unavailable. With none to show, one quiet line says "Pick cards for Home in Settings → Pages →
Home". Call, Home, Shelf, Terminal and Camera have no card. Opening the island lands here unless a
call or unseen notifications come first (§3). A card's body opens its page; its own controls act in
place (play and pause, the timer's Start, a reminder's tick).

Each row is 144 px tall (204 on Large), with 12 px card corners, 8 px between cards and the page's
20 px side and bottom insets. A regular card is 152–168 px wide, Calendar 164–176 and Music 224–256;
on Large those are 168–188, 180–196 and 248–288. Vitals in Tiles look uses 176–188 instead of the
regular width, or 200–208 on Large; Vitals in Bars look keeps the regular width. Cards grow from their least to their preferred
width and then share all spare room, so even one or two fill the row inside the 20 px insets. The
default four form two rows of two and keep the usual least width, 600 (720 on Large), at least the
header, even and centred, never past the display or the top-bar room in §2. Large changes this
geometry, not the type size.

Up to three cards stay in one row. From four, `slotRows` makes two rows in the saved order, counting
Music as two slots and every other card as one; the top row takes the larger half as nearly as the
cards allow, and Music is never alone in a row. A third or further balanced row appears only when the
display is too narrow for two, an earlier row taking the extra card. The island grows taller by a row
and its 8 px gap, and rows may reach three quarters of the display. Only another row that would pass
that room leaves cards out, whole from the end of the order (their tabs stay). Nothing scrolls or
shrinks below its least width (`homeRules.js`). Moving between Home and another page glides to the
other width as for lyrics. Every card keeps its size before data arrives; with nothing to show it is
quiet in the same way: the page's icon over one dim line. Every card but Music and Timer starts with
a caption, the page's 14 px icon and name, dim, on one shared baseline. Wrapped content is measured
and only whole rows that fit stay, with "+N more" where a list continues.

- **Music** (wide): a cover large enough fills the card, cropped to fill (its 256 px copy enlarged at
  most 2.25 times; a tall, tiny, logo or placeholder cover stays in its corner on a plain card), under
  a thin 20% black shade, with no text or icon shadows on the words and controls. It shows the small cover, artist
  and album, one-line title, seekbar and times, and previous · play/pause · next from the Music page.
  With no current track the card leaves, without hiding the Music tab.
- **Notifications**: unseen count on a red pill and the latest two as they fit (app icon, title and up
  to two lines of text), or "No notifications". Message text stays hidden while the screen is shared
  or recorded, as on the full page. Home showing a notification does not mark it seen.
- **Timer**: no caption; the phase-coloured ring (70 px, 106 on Large) with the countdown at its
  optical middle, and Pause (Resume, Start) and Stop as named round buttons below. Only Start shows
  while idle. The stack is centred.
- **Reminders**: as many open ones as fit, up to three, each on up to two lines, with the open count
  in orange, "+N more", or "All done". Ticking works in place and draws a strike through each wrapped
  line at its own measured width and display scale; a second tap within 0.9 s undoes it. Closing Home
  settles a pending tick as done rather than leaving the list frozen.
- **Calendar**: the current month titled as the full page titles it ("DECEMBER 2026", red month and
  dim year), weekday initials in local order, today in red and a dot on days with desktop or
  NotchFolk events, inside the day's circle (white on today's red). The month title's left edge aligns
  with the first column's two-digit dates. It is read-only: a click anywhere,
  a date included, opens the unchanged Calendar page and its existing editors and backends.
- **Calories**: today's meal count, kcal total, share of the daily goal, a meter, and kcal left,
  reached or over.
- **Water**: today's percentage, litres logged against the daily goal, a meter, and litres left or
  "Goal reached".
- **Prayer**: the next prayer's localized name, time, countdown (including "Tomorrow" where it applies)
  and city, from the same schedule as the full page; loading, error, unset-city and no-upcoming-time
  states stay quiet.
- **Weather**: the current icon, temperature, summary and location. It does not show or start the full
  page's earthquake watch; fetching and location-needed states explain themselves.
- **AI Usage**: up to three plans in the Usage page's order, each with its most-used limit's percent,
  bar and warning colours.
- **Router**: gateway health plus requests, tokens in/out and estimated cost. Its polling watch is
  shared with the Router page and closed-island chip, so closing one does not stop another.
- **Apps**: today's total and most-used app with its icon and time once statistics arrive; "Nothing
  timed today" when there are none.
- **Phone**: up to three GSConnect-paired phones or tablets with battery or charging state, or "No
  phone connected".
- **Devices**: up to three Bluetooth and USB devices in the full page's order, with a drawn 26×12 px
  battery and its percentage inside (green while charging, red when low), or the USB device kind when
  no level is reported, or "No devices connected".
- **Vitals**: Home's default **Bars** look keeps CPU and memory meters with percentages and the
  temperature in the chosen unit. Settings → Pages → Vitals → Home card can instead choose **Tiles**
  (`vitals-card-look`, default `bars`): available readings appear in CPU, GPU, Memory, Disk order, four
  as a 2×2 grid, three with the last across both columns, and one or two in one column. Stale or
  unavailable readings are omitted. CPU/GPU/memory rings turn warm/hot at 70%/90%, disk at 75%/90%,
  and CPU heat at 80/95 °C using the raw Celsius reading even when its label shows Fahrenheit.
  The full page presents CPU, Memory, GPU and Network as four cards with detail lines and timestamped
  60-second graphs; its **More** section retains disk, swap, load averages, process count, CPU frequency,
  uptime and battery. Home and the closed island use the same freshness and availability rules, showing
  a dash rather than turning an invalid sample into zero.
  With **Fans** on (`vitals-fan`, default `true`), a full-width scrolling section below the footer lists
  each read-only hwmon channel by stable ID and readable label. A real stopped fan shows `0 RPM`; an
  unavailable channel shows `Not available`, never a fabricated zero. Every fan keeps an independent
  60-second history (60/30/12/6 points at 1/2/5/10 seconds), a gap over 60 seconds clears it, invalid
  samples are omitted, and its graph uses the recent peak with a 1,000 RPM floor. History records only
  new samples while graphs are on and the page is active, visible and mapped. Turning Fans off hides the
  section and clears its history immediately; there is no Home fan tile, fan alert or fan control.
  The daemon requests only the union of metrics needed by visible consumers and samples at the configured
  1/2/5/10-second interval: the full page's enabled cards, More and optional Fans; Home bars
  (CPU/memory/temperature) or tiles (CPU/GPU/memory/disk/temperature); or the closed island's CPU or
  temperature. `sampled_metrics` prevents an old reading from appearing fresh after the request changes.
  With no visible consumer sampling stops, and Home adds no sampler of its own.

In Black the cards are one step lighter than the island. In Glass and Clear Glass they are a second,
lighter layer of the same glass with a 1 px hairline inside and no blur of their own, with the same
brighter greys as the rest of the island.

**Devices** lists the connected Bluetooth and USB devices. Off until its switch
in Settings → Pages is on; its tab shows only while a device is connected.
**Devices** heads the page, with a round blue Bluetooth button at the right that
opens GNOME's Bluetooth settings and closes the island. The page is 32 px taller
for that line, so the cards keep their room. Settings → Pages → Devices → Layout
keeps **A row each** as the default: the existing cards show the device icon and
name, Connected or the USB kind, and its battery or No battery info, in rows that
scroll vertically. **Side by side** instead makes tiles: each icon sits in a 44 px
ring filled to the battery level, green above 20% and red at 20% or below, with
the bare track and **No info** when no level is reported. The name and percentage
sit below; USB devices keep Notchfolk's kind-specific icon fallback. Up to five
tiles share the width and further tiles scroll sideways. Devices change only from
notchfolkd's existing state, with no new polling.

**Call**, with round controls. A call is the microphone held for over 2 s
(sites open it briefly to ask for permission) by a call app (WhatsApp,
Telegram, Signal, Zoom, Discord, Slack, Teams, Element, Mumble…) or by a
browser with one of its own windows on a call service's page ("Meet - …",
"Zoom", "Microsoft Teams") that shows a call under way (a Meet code, "call",
"meeting") or was in front as the microphone opened. Every recording is
looked at, so a call started while dictation holds the microphone is still
found. Anything else holding the microphone (dictation, a voice assistant,
level meters, recorders such as OBS or Audacity, an app recording its own
sound for an equaliser) is the microphone in use, not a call; a browser's is
looked at again every 3 s while held, as a call's page may come. Who holds
each recording comes from one `pactl list source-outputs` per change, which
also keeps the microphone's dot off until it is known what a new recording
records.
The app is found from the microphone stream ("Google Chrome", "firefox", an
app id), then its window: one titled after a call service first, showing a
call under way before one in front, else the app's latest. The call ends 4 s after the microphone
closes, so an app reopening it (switching devices) keeps the same call.

On the left, a live preview of the call's window (rounded 14 px, 128 px
high, as wide as the window's shape allows between 168 and 228 px, cropped
to fill): you and whoever you call, still moving while the window is
covered, minimised or on another workspace. GNOME Shell draws it from the
window's picture already on the graphics card (a `Clutter.Clone`): nothing
is captured, and it only exists while this page is open. Under the pointer
an ↗ shows; click it to go to the call. Without a live preview, the app's
icon sits in a drawn window frame with a three-dot title bar; this is used
while the preview is off (Settings → Alerts → Calls) or no window is known.
"Hidden while sharing" appears while the screen is shared. On the right, the
service or app name ("Google Meet", "WhatsApp") and the call duration share
one line, the duration in green. The subtype is below: "Voice call" or
"Video call", followed by the app when it differs from the call's name.
Two labelled pills sit under them: **Mute** (GNOME's default microphone, for
every app; white and "Muted" while on) and green **Open call** (brings the
call's window to the front, switching workspace if needed, and closes the
island). When the call ends the tab goes and an open island moves to the next page.

**Music**, laid out as a rounded glass now-playing card. On the left a 104 px cover
(click: bring the player forward) with the playing app's icon on its corner
(Spotify, Chrome, …; found by name when the player gives no desktop entry).
GNOME Web and its installed web apps are found from their MPRIS bus name; app metadata that was unavailable
at first is read again on a later player refresh, updating the name and icon in the same session.
Beside it: title and artist — album (or the app's name) with Karaoke, lyrics and
output at the top right. The scrubber shows elapsed and remaining time.
Shuffle, previous, play/pause, next and repeat sit centred below it, with a round
play/pause button and an equalizer at the right edge. Repeat cycles through off,
playlist and track. Shuffle and repeat are dimmed when the player does not expose
them. An app's logo
sent in place of a cover is shown whole, without the badge. Built for Spotify and YouTube in
the browser; any MPRIS player works. With nothing playing: "Nothing
playing" and "Play something in Spotify or on YouTube". With Settings → Alerts → Music →
**Album covers** off, a music note replaces the cover on the closed island, new-song alerts,
Home, and this page.
With Settings' "Seekbar moves with the music" on (and cava installed), the
played part of the scrubber waves as loud as the song while it plays on the
open player or lyrics: cava listens on this computer, runs only then, and
sends nothing anywhere; paused, closed or on another page, the line is plain.
A remote cover that fails to download is retried after 5, 10, 20… seconds,
up to 300 seconds, only while its song remains current. A late cover appears
without another player signal; an old song is not retried in the background.

**Volume and output** (Music page, the output button at the top right).
The volume with a mute button and percentage, then the outputs (speakers,
headphones, earbuds, HDMI) with a check on the current one; click one to
switch. The output button lights up and fills in while this is shown; it
returns to the player when the island closes.

**Lyrics** (Music page, toggled). The island widens to
720, its contents gliding to their new place. Left, in a column: a 64 px cover, title with the
pin that keeps the island open on the words, artist and the music bars
(dancing while it plays), the scrubber, then the lyrics toggle (lit),
previous · play/pause · next and the output button. Right: synced lines;
the one being sung is white and full size, the others a little smaller,
those to come dimmed by distance and those sung dimmest; the view glides to
keep the current line a third of the way down, its edges fading. Pauses in
the singing (and a long intro) show as three breathing dots. Click a line
to jump there; scrolling by hand pauses following for 4 s. The island takes
a wash of the cover's main colour (by hue, so a two-colour cover gives one
of them, not the grey between). A cover disabled or absent gives no wash, and a late result
from an earlier cover cannot restore it. States, centred with an icon: "Looking for
lyrics" (breathing dots), "No lyrics for this song", "Instrumental", "Can't
reach the lyrics", "Lyrics are busy right now".

Between songs the island stays steady: when a song that was playing gives
way to nothing (browsers report no title and "Paused" for a moment between
videos), the song is shown playing for up to 1.5 s, so the cover, bars and
width do not drop out and back; a song paused by itself shows at once.

The lyrics and the scrubber stay in time for the whole song. While the open
island shows the music (the player or the lyrics, not the outputs), `notchfolkd`
reads the player's position at once and then once a second while it plays,
since players don't reliably report stalls, ads or seeks made inside them;
closed, or on another page, it reads nothing. A player that says it plays
but stands still between two reads (buffering, an ad) holds the lyrics until
it moves on again. A speed the player doesn't report (it keeps saying 1×
while playing faster) is measured from two agreeing steps between reads; a
player that says 0× while moving plays on at the speed it is seen moving. A
browser's read that jumps back more than 1.5 s, or a read of 0, is believed
only once the next read moves on from it. A player that stops answering
holds up no other.

**Notifications**, as cards: a heading "Notifications" with
**Do Not Disturb** (a bell, or a crossed-out bell on purple while on; the accent on Glass) and a **Clear**
pill on its right. Critical cards come first on red, then ordinary cards under
"Now", and low-urgency cards last, dimmed under "Earlier"; cards are newest first
within each kind. A card has the app's icon (a symbolic one on a grey tile), its
title and text together on one line (long text ending in "…"), how long ago on
the right, and its buttons ("Reply", "Mark as read") under them, whole, going on
to another line when they don't fit. Under the pointer the card lights and ×
takes the time's place. Cleared cards fade and fold away with their gaps. A card
also follows a rightward drag over a red **Delete** backdrop; letting go past
half its width clears it, a shorter drag or a grab revoked by Shell returns it
to rest. Click a card to open it (the island closes). Opening the page marks
them seen. Empty: a bell, "No notifications · You're all caught up". Replaced
unread text and urgency update both the card and any alert shown or waiting,
including under Do Not Disturb; sharing still hides the text and actions.

With Settings → Pages → Notifications Layout → Taller page (off by default, #94)
the page is up to three cards taller than the others (276; 342 on Large), so it
ends on as much of the next card as theirs, the island growing at its bottom as
the page comes and back as another opens; never past the middle of its display,
so on a small one it grows by fewer whole cards (three at 1280 × 720 with the
notch in the bar), or none. Under it, Only as tall as needed (on by default)
grows it only by the cards its notifications fill, as tall as the other pages
with few; off, it is always at its tallest. Notchfolk's expanded view owns that
height; the page only snaps its viewport. List resize and fade work waits until
layout ends, including on GNOME 51. Each page is laid out at its own height from
the top as the pages slide: the one coming in (or going out) stays where it rests
while only the island's shape grows or shrinks round it.

**Timer** (its tab, its Settings page and its row in Settings → Pages say
Timer): a 104 px ring on the left, lit for the time left and running down
as the phase runs, sharing the closed island's progress and phase colours
(orange while focusing on Black, white on translucent looks, green on a break).
Closed and open rings are plain arcs without a centre hand. On the open ring,
the time left is inside and the phase under it ("Focus", "Break", "Long break"). Beside it:
**Round 2 of 4** with a dot a session (lit for one finished, a ring for the one
under way, grey for those to come, in the ring's colour); a line with the lengths
before a session, then what comes and when the phase ends ("5 min break next ·
ends 20:53", "Break · paused"); and three buttons as wide as each other:
**Reset** (dimmed before a session, so nothing moves as one starts), **Start**
(Pause while it runs, Resume when paused; orange on Black, white on glass, green
on a break) and **More**. No glows.

**More** takes the whole page, which grows 16 px for it; the ring is put away
meanwhile. **Back** and **Done** stand either side of its title and both turn
the page back, as leaving the page does. Four presets as wide as each other set
work and break together: **25 / 5**, **50 / 10**, **90 / 15** and **Custom**, lit
for any other pair; pressed, Custom hands the keys to Work's field. Two columns
then hold **Work** (1–180) and **Break** (1–60), **Long break** (1–120) and
**Sessions** (1–12), **Auto-start breaks** and **Auto-start focus**. Each length
has − / + and a typed field: digits only, up to three; Enter or a click elsewhere
keeps the clamped value, Esc restores it, and rapid clicks count from the last
value asked. A fresh config starts both kinds of phase automatically. A legacy
config without the settlement marker enables Auto-start focus once, even when its
saved value was false; an explicit off after that stays off across save/restore.
From Start until Reset the three lengths hold still and take no clicks, keys or
focus. Only unselected presets dim; the selected preset stays lit but cannot be
clicked. Sessions and both switches still change. Settings keeps its existing
Timer rows, editing the same daemon config. No glows.

While a focus session runs (paused part way included), Do Not Disturb is on,
like a Focus mode; it goes off when the phase ends. A focus session waiting
for Start after a break doesn't count. Notchfolk only undoes what it did: if Do Not
Disturb was already on, it is left alone, and turned off mid-session it stays
off until that session ends, past pauses and the lock screen. It stays on
across the lock screen, and is turned off on the next start if the shell
stopped mid-session. (Settings → Pages → While Focusing → Do Not Disturb.)

**Terminal** is an interactive shell inside the open island. Its card uses the
shared header and stays within the pill or notch outline, even when expanded.
In Glass the terminal shares the island's backdrop and tint. Black stays
opaque. Neither theme dims shell text or the cursor.

Leaving the page hides the shell without ending it. Returning restores the
same tab, working directory and running job without another Open. Pinning keeps
the terminal above ordinary windows across workspaces, without taking keyboard
focus from the app in use. If the shell cannot be shown, the island must still
block clicks to windows behind it. A hidden tab does not follow on its own.
Warming a page must never start a shell. The global shortcut starts unset,
like other page shortcuts. **Open in external terminal** in the terminal header
uses the user's chosen terminal or offers an installed one. It transfers the
running shell, not just its directory; if the destination doesn't attach, the
original tab remains usable.

**Shelf** (title "Shelf"): things to keep close, in two tabs on a
segmented control (switching crossfades), and a third, Phone, while sharing
with a phone.

- **Clipboard**: what was copied, pinned items first, then newest first, as
  cards in a horizontal row (136 × 96) or a vertical stack of 1 to 3 columns
  (68 px tall). Settings → Clipboard sets the layout, columns, width (400–1200,
  default 600) and height (150–800, default 150); a fresh vertical layout
  presents 360 without overwriting the saved horizontal height. Cards contain
  text (three lines; code in a monospace font), links (site and address),
  images (a proportional 76 × 54 preview in vertical mode, with its size) and
  files (icon, name, "+2 more"). Each card shows the source app's icon and,
  except on horizontal image cards, its ellipsized name, plus how long ago.
  Click a card to copy it ("Copied" flashes on it), or to paste it straight
  away when Auto-paste on click is on. On hover: pin (pinned items stay at the
  front and are never cleared), a hand-off (text to Reminders; images and files
  to the Files tab) and ×; these actions stay above the header, and the age
  yields where they overlap. The bar holds type filters (text, links, images,
  files; the chosen one lit, the others dimmed), search (a round button that
  opens into a field, closing again when left empty) and Clear all (asks once
  more; pinned items are kept). Opened with Super+V, the search field has the
  keyboard: ← → ↑ ↓ choose a card (white outline), including two-dimensional
  movement in a grid. Enter pastes into the window in front (Ctrl+Shift+V in
  terminals) when Auto-paste with keyboard is on; otherwise it only copies.
  Selecting vertical mode never changes either auto-paste option.
- **Files**: at most 6 files, all in view with no scrolling; a seventh is
  refused until one is removed. Each file is a tile of one size: a 52 px
  square preview, as Files shows the file (a picture cut to a square; a
  document's thumbnail, such as a PDF's first page, whole, made as Files makes
  it when there is none yet; else the theme's icon) with a
  round × always on its corner, and the name below, shortened in the
  middle. Click a tile to copy the file ("copied" shows on it): pictures
  as the image itself, so chat apps and AI chats paste an image, other
  files as a file; double-click to open it. A file the Shelf keeps itself
  (sent from the phone, a clipboard picture: the copies × deletes) also has
  a round ↓, the ×'s twin over the preview's other corner, shown under the
  pointer: it saves a copy into Downloads (never over a file: "Photo
  (2).jpg"), copied off the shell's thread however big, then the alert
  "Saved to Downloads" with Show (the file manager on it, else the folder),
  or "Couldn't save to Downloads" and why (no longer on the Shelf, not
  enough space, Downloads can't be written to). The bar says what the tab is
  for ("No files on the shelf · Drop files here, then drag them into any app", in the island's
  words and the helper's alike), how full it is ("3
  of 12 · click to copy, or drag into any app"; with a file of its own, "3 of
  12 · click to copy, ↓ to save, or drag out"), or "Full · remove a file to
  add another". With `notchfolk-shelf` installed, the helper draws this tab in a
  see-through window placed exactly over it, tile for tile as the island
  draws it: drag a file out to any app (a chat, an email, a folder).
  Dragging copies; a drag that ends nowhere leaves the file on the shelf,
  and the island stays open until the drag ends. Dragging a file near the
  island (within 120 px) opens this tab by itself; the helper is started as
  the drag begins and shown as soon as the growing island covers the tab,
  so it takes the drop at once. While the file is on its way the tab lights
  up as one rounded area with an empty "Drop here" slot at the front, and
  the bar says "Drop to keep it on the shelf" (or "Full · remove a file
  first", the area edged red, and the drop is refused); a drag that goes
  off elsewhere closes the island again. When a file lands, light in its
  colour (its picture's main colour, or its type's) rises from the island's
  two bottom corners and fades after about 2 s, and the bar says "Added".
  Without the helper the island's own tiles do all but take drops, with an
  install hint when empty.
- **Phone** (sharing with a phone): a **Phone** pill (a phone outline and
  "Phone") at the end of the Files tab's bar starts sharing and opens a Phone
  tab after Files, there only while sharing. On its right, its top on the
  tab bar's and its right on the page's 20 px inset, a QR code: black on a
  white, rounded card, two modules of white round it, each module whole
  device pixels (4 px at 100%, 8 at 200%; 132 px square). On its left, one
  column from the top, under the tab bar and on the tabs' left edge, each
  block 6 px under the one before; nothing centred, nothing cut, nothing
  past the page's bottom:
  - Not connected: "Scan with your phone" (15 px semibold), then three
    numbered steps (12 px, a number in a small round chip): "Same Wi-Fi as
    this computer, or its hotspot" (in orange, "This network looks public ·
    use your phone's hotspot" or "Open Wi-Fi: others nearby could see the
    files · try a hotspot", on such a network), "Scan the code with the
    camera", "Allow it here with the code it shows". At the bottom, its
    right on Stop's: "Can't scan? Send the link another way" with **Copy
    link**, or, while ufw may keep phones out and none got through, "Phone
    can't connect? ufw may block it" with **Copy fix** (the `ufw allow`
    command); "Copied" a moment.
  - A phone asking: in place of the title and steps, a row per phone (two at
    most; the next as one is answered): "Code 4821" (bold, the digits its
    page shows big) over "iPhone · Safari · 192.168.1.40" in grey, then
    Deny and a white Allow that answer that phone alone.
  - Phones in: the title, then a row each: a green dot, "iPhone · Safari ·
    192.168.1.40" and a round × (three phones at most, asking included; with
    three, the title makes room). A phone whose page closed or went quiet (90
    s; 4 after a goodbye; never while it picks files to send) is still in:
    its row dims, its dot greys, "· away" follows, its × still there. ×
    takes the phone off: its row turns in place into a dim "✓ iPhone ·
    Safari disconnected" (same row, same edge, the × kept as room), stays 3
    s, fades and folds away, the rows under it sliding up; with the last
    gone, the steps come back. Three rows at most of any kind: a row saying
    goodbye goes at once when a new one needs its room, and a phone back
    while its row says goodbye gets a fresh row. Stop takes every row away at
    once, so starting again shows the steps.
  - Under the rows, while connected and with room, the network's note in
    orange with a warning sign ("Only share on a network you trust" when
    NetworkManager can't tell).

  **Stop** at the end of the bar ends it; the tab goes and Files shows. A
  phone that asks also gets an alert (below); answered in either place,
  both go. Files sent from the phone land on the Files tab, as dropped ones
  do (the shelf's twelve at most), in the shelf's own folder. Sharing stops by
  itself after 10 minutes without a download, an upload, a phone picking
  files or an Allow (a page left open doesn't count), when the screen locks, when the computer sleeps, when Notchfolk is
  turned off, and when this computer's address goes (another network, Wi-Fi
  off: then the alert "Phone sharing stopped · This computer's network
  changed"). A new start is a new code and a new address; the old one never
  works again (see SECURITY.md).

  The phone's page (served by `notchfolkd`, one file, nothing from the internet):
  black, rounded, the system's font, mobile first, one 20 px gutter with
  every card and button on the same edges, 12 px between a section's parts
  and 36 px between sections. Notchfolk's bot is on it, drawn on a canvas as the
  island draws it (its white body lit from the top left, the violet, blue
  and cyan glow, eyes that blink and follow the finger): attentive by the
  code, a moment of joy as it is let in and as each file lands, sleepy when
  sharing stops, sad when turned down or taken off, puzzled when it can't
  reach the computer. Connected, it sits small at the top beside
  "Connected · to your computer's Shelf". **From your computer** ("Tap ↓ to
  save."): the Shelf's files as cards (a picture's preview or its kind's
  icon; the name whole over as many lines as it needs, size · kind, a round
  ↓). On an iPhone or iPad a picture's ↓ opens it on the page, full size,
  with "Press and hold the picture, then Save to Photos." and ×; other files
  are downloaded. Empty: "Nothing on the Shelf yet." **Send to your
  computer** ("Room for 4 more files, up to 4 GB each."): a big white "+
  Choose photos or files" (the phone's own picker), then a card per file
  sent, newest pick on top: waiting, a bar and the percentage while it
  goes, a green ✓ "on the Shelf", a red ✕ and why ("No room: the Shelf holds
  6 files" for those picked past the room, "Too big to send", "Not enough
  space on the computer"), or "Stopped" when sharing ended under it. With no
  room the button dims and the line says "The Shelf is full. Remove
  something on your computer to send more." Until allowed: the bot big,
  "Allow this phone", "Press Allow on your computer if it shows this code."
  and the code (46 px, spaced). Endings, each final at once (transfers
  marked Stopped, every button off, nothing more asked): "Sharing stopped ·
  It was turned off on your computer." (sleepy); "Disconnected · This
  phone was removed on your computer." with "To connect again, scan a new
  code from Notchfolk." (sad, then calm); "Not allowed · Your computer said no."
  (sad). Then "No answer" (Ask again), "Too many phones" (Try again), "One
  moment · This phone asked a moment ago. Try again in 85 s." (another
  browser on the phone, or its cookies cleared, under 2 minutes after the
  last new phone from it; Try again), and
  "Can't reach your computer · Same Wi-Fi? Is sharing still on?" (Try
  again; a request gives up after 32 s, 8 s once one failed). The page
  follows the Shelf while it is in view, each answer held until something
  changes (25 s at most), asks nothing while hidden, and says goodbye as it
  closes. The bot draws only while seen, 24 frames a second while things go
  on, then settles to a still pose with a blink every few seconds (and so
  with reduced motion).
  while hidden.

Clipboard history is event driven (GNOME tells the shell when the
clipboard changes; nothing polls) and kept by `notchfolkd`: the 20 most recent
items plus up to 10 pinned ones ("Pins full · unpin one" past that), images
with a thumbnail made for the card's shape, sharp at 1× and 2×; an image too
small or thin to fill the card shows at its own pixels in the middle. Clipboard thumbnail cover decisions use the shared picture rules at screen scale. The cards are only
drawn while the page is open, so copying costs nothing on screen. Copies are never kept
when a password manager marks them secret, from ignored apps (password
managers by default; Settings → Pages → Clipboard History), or while history is off.

**Reminders** has a heading with the pending count, Active / Done / All filters,
and an Edit button. Active includes open tasks and upcoming timed reminders;
Done includes completed tasks and the last seven days of delivered reminders.
All shows both. A progress card on the right shows completed tasks, their total,
and a percentage. The task list scrolls above an always-visible field and +
button. Enter adds a task and keeps the field ready; Esc clears it and releases
the keyboard.

Each task has a completion ring, title, rename button and more-actions button.
When a stored title has multiple lines, the first is the heading and the
remaining lines appear as a description. Clicking the heading or rename button
edits the heading (Enter or clicking away saves, Esc cancels) and keeps the
description. More actions reveals Delete; Edit reveals Delete on every row.
Ticking a task strikes its title and checks the ring, then after 0.9 s it folds
away from Active. A second tap during that time undoes it. Closing the island
during the delay keeps it done. Completed tasks stay available under Done until
midnight. Empty views show a message for the current filter.

**Calendar** (title "Calendar"), as a calendar widget. Left: the
month in red capitals with the year (click: back to today) and ‹ › to move
between months, aligned with the first and last date columns; the week's day letters (from the locale's first weekday,
weekends dimmer); the days, aligned to the top so the bottom date stays reachable at larger text sizes, today in a red circle, the chosen day in a grey
one, a dot under days with events; the weeks share 105 px, 21 px each for
five, while a six-week month takes 17 px rows and days so it fits the page. Right: the chosen day ("Today, 20
October"; "Tomorrow", "Yesterday", or its weekday), a **Today** pill when
away from it, and a field to add an event (the hint says "e.g. Dinner 8:00 pm";
also "Standup 9:00-9:15", "Gym at 7pm", "Dinner 1930" (four digits last, not
a year such as 2015); without a time it is all day). The whole title is kept and
wraps to four lines at most; further lines scroll with the caret rather than being
refused or cut. **Add** and
**All day** stay dimmed until the field has a title. As a line is typed, the field
shows, grey, before the chip, when it takes place as it will be read ("8:00
PM", "All day"; nothing for a time alone), preserving Notchfolk's natural-language
start, end and all-day parsing. **Time** opens a compact row with Start, End
and an All day toggle, first filled with now and the next whole hour; a valid
Start with no later End gets that next whole hour. An explicit time keeps the
title whole and is sent separately from it. While the row, further title lines,
or four event rows are open, the page widens and grows enough that nothing is cut,
then returns to its usual size. The day's events are grey rows with a start-time
column, a bar of their calendar's colour as tall as the full wrapped title, and
the duration on the right. The current event says "now" in green; the next also
shows its start countdown. On today, a red current-time line sits between the
events that have begun and those still to start. Four events show at once; more
scroll, with a count of the rows below or earlier above. Finished events recede.
Enter clears the field at once and
shows the event, faint, until its calendar lists it (or 30 seconds at most), so
a slow server never invites a second Enter. With the account's calendar out of
reach (offline, its server down) the event is kept in Notchfolk with an outlined
bar of that calendar's colour, the field says "Offline · syncs once
online" a moment, and `notchfolkd` sends it there once in reach (then the outline
gives way to the calendar's own event). Events come from the desktop's calendars
(Evolution, and accounts added in Settings → Online Accounts such as Google; in
each calendar's own colour) and Notchfolk's own (orange), kept by `notchfolkd`
and forgotten after 400 days. A pencil opens a form for Notchfolk events and
non-repeating events on writable connected calendars; multi-day events have a
title field, and save errors stay in the form. Notchfolk's own events keep their
× on hover to remove them. A trash button on writable connected calendars asks
before deleting a non-repeating event from its calendar. New events go to an
account's calendar: a chip in the add field (its colour, its name, ⌄) shows
which; clicking it lists every calendar that takes events (not a subscribed one,
such as holidays) in the field's place (the header says "New events go to",
with Done), a row each with its account in grey, then Notchfolk on this
computer, a tick on the one in use. Until one is picked, the first account's
calendar; with no account, Notchfolk's own. The assistant adds to the same one.
When the account can't be reached the event is kept in Notchfolk and the field
says "Saved in Notchfolk instead" a moment.

**Apps** (title "App Usage"): where the time went. Off until its switch in
Settings → Pages is on; off, nothing is timed and the page has no tab. The
title sits opposite the **Today** / **7d** / **30d** switch. The Total Time
card shows the time for the selected period, a daily average for 7d and 30d,
and a stacked breakdown of the top apps and Others. Beside it, the four
most-used apps have their icon (or a generic fallback), name, share of total
time, and duration ("1h 12m", or "<1m" under a minute). The Others row groups
the remaining apps and opens to show them individually. On Black, app bars
use icon colours when available. On glass, the leading app is white and the
next three use softer colours. Empty: "No usage yet
· Time in the app in front shows up here". Only the application in front is
timed, whether or not there is keyboard or pointer input; it stops when focus
moves to another application, when no window is in front, when the screen
locks, and after five minutes without input, unless a video or another
program holds the session awake; the next input goes on timing. The
extension keeps the stretches and sends them to `notchfolkd` at most once a
minute, as the page opens, and when timing stops; nothing is asked while
the page is closed. A stretch past local midnight counts for each day it
spans. `notchfolkd` keeps 30 days in `~/.local/share/notchfolk/app-usage.json`, and
only GNOME Shell may report, read or clear them. Settings → Pages → App Usage
clears them.

**Router** (title "Router"): what the AI gateway reports — the island's own
word for an LLM router (Pages → Router, off by default; the gateway's
brand never shows). On the left the title and the period's **Today** / **24h**
/ **7d** toggle (kept in step with Settings); below, the summary card —
requests, tokens in and out, and the gateway's cost estimate, always
"est.", never billing; the top five models by tokens as horizontal bars with
compact numbers (1.2M, 845K); the last ten requests, scrollable (model, in→out
tokens, ok or error, "2m ago"). A health dot and its version once connected.
While enabled, the page stays available and explains missing credentials, an
unreachable gateway, or an outdated version. The gateway too old (the version
whose usage endpoint leaked API keys) shows a permanent "Update your gateway
first" and no numbers. notchfolkd polls only while the chip or the page is shown,
backs off while the gateway fails, and recovers without a restart.

**Camera** (title "Camera"): the computer's camera in the island. Off until its
switch in Settings → Pages is on; off, there is no tab. The preview fills the
page edge to edge, and a bar floats over its foot: the last capture as a round
thumbnail at the left (tap it, and it opens in the default viewer), the shutter
in the middle as a white disc in a ring, the record toggle beside it (a red
dot, a stop while it records), and the recording's time and its red dot at the
right. Both ends of the bar weigh the same, so the shutter sits dead centre and
never slides. A photo is one frame; a video carries the microphone when there
is a source to hear, and writes the preview beside itself, so the picture keeps
moving while it records — a machine with no microphone records silently rather
than not at all. The preview stops while a photo is taken and starts again
after; with the island closed, nothing is asked of the camera. The picture is one
long-lived ffmpeg holding the device: the camera's own compressed format
(`mjpeg`) at 640×480 and 3 frames a second, its images written to the JPEG as
they complete, so an open page costs the machine little; asking for neither lets
ffmpeg take the driver's default, which is raw YUYV — 614 400 bytes a frame that
is then JPEG-encoded in software. A camera that gives the stream nothing falls
back to still grabs, which are waited out between rather than run back to back,
and which ask for the same format but go on working if a camera will not take
it. The path a method answers with is one name out of the array the D-Bus wrapper
hands back, never the array: passed on whole, `Gio.File.new_for_path` refuses it
and no frame is ever read. A run of near-black frames says
the camera is sending a black picture, so a covered lens is not mistaken for a
broken preview. The daemon reports its own version and how
many bytes it wrote, so a page that cannot read a frame says which half failed and
names a service that is not the build the extension was made beside. A page that
cannot show the preview says why in a pill over the picture — no camera, no
ffmpeg, a frame that will not decode — never a blank page; a capture lights the
privacy dot, as it should, since it is really using the camera.

## 6. Alerts

One at a time. *Instant* alerts replace whatever is showing; the rest queue
(the same one updated replaces itself in place) and wait while the island is
open or hidden by a fullscreen window. Volume, brightness and Caps Lock are
dropped instead of waiting, since they are stale by then. More than three
notifications waiting come as one ("6 new notifications"); a notification
only counts as seen once it was on screen with someone at the computer.
Reminders and critical notifications are *sticky*: their time only runs while
someone is at the computer; any notification waits for them so too, as GNOME's
banner does. Right-clicking an alert puts it away without opening it. A closable
alert also follows a horizontal drag in either direction and fades; letting go
past 40% of its width dismisses it, while a shorter drag springs back. An alert
waiting for an answer stays in place, and a grab revoked by Shell returns it to
its resting position.

| Alert | Badge | Title / subtitle | Right | Time |
|---|---|---|---|---|
| Charging | green bolt | Charging / Charger connected | 76% | 2.6 s |
| Unplugged | battery | On Battery / Charger disconnected | 76% | 2.6 s |
| Low battery (20, 10, 5%) | red battery | Low Battery / Plug in your charger soon | red 10% | 8 s |
| Fully charged | green bolt | Fully Charged | 100% | 2.6 s |
| Earbuds connected | device icon | AirBuds Pro / Connected | 70% | 2.6 s |
| Connection lost | Wi-Fi offline icon | Offline / The network connection was lost | – | 2.6 s; taken back once online again |
| Volume, brightness (instant) | icon | Volume / device | level bar + %, gliding to each new level; pressing on at 0% or 100% stretches the island like a rubber band | 1.5 s |
| Caps Lock (instant) | ⇪ | Caps Lock on / off | – | 1.5 s |
| New song (off by default) | cover | title / artist | – | 2.6 s |
| Timer phase ends (+ chime) | timer | Focus session done… | Start break | 8 s |
| Screen recording started | red record icon | Recording screen | Stop | 2.6 s |
| Notification (GNOME's sound) | app icon, large | title / first line (only who it is from while the screen is shared) | its first button ("Mark as read") | 4 s (Settings → Alerts → Show for: 4–8 s); passing (a screenshot taken) 2.5 s; critical 20 s, instant and sticky |
| Reminder (+ chime) | bell | the reminder | – | 8 s, sticky |
| Assistant done in the background (resting the pointer holds it; it opens no page) | mic | the answer / Notchfolk Assistant (· Click to read more, when cut) | – | as long as it takes to read, at most 8 s |
| Notchfolk's service stopped | warning | Notchfolk's service isn't running | Restart | 8 s |
| A phone asks to connect (sharing) | phone | Allow iPhone · Safari — code 4821? (on two lines if long) / its address · the same code on the phone? | Deny, Allow (for that phone) | sticky, instant; goes once answered (here or on the Phone tab) or after 2 min |
| Files from a phone (opens the Shelf's Files) | phone, green | IMG_3307.jpg / From your phone · on the Shelf; "3 files from your phone" for more while it shows | – | 4 s |
| Sharing stopped as the network changed | phone | Phone sharing stopped / This computer's network changed | – | 4 s |
| A Shelf file saved (↓) | ↓, green | Saved to Downloads / its name in Downloads | Show | 4 s |
| Saving it failed | warning, red | Couldn't save to Downloads / why | – | 4 s |
| Newer Notchfolk (once per version) | update | Notchfolk 0.x is out | How | 8 s |
| AI plan nearly used up | the plan's logo in its colour (Claude coral, ChatGPT green, Grok white, Antigravity blue; red when nearly gone) | Claude / Weekly limit · resets Sat 09:30 | 86%, red when nearly gone | 8 s |
| Event about to start (Settings: 1–60 min before, 5 by default) | video camera when it has a meeting link, else calendar | Weekly sync in 5 min / 17:30 – 18:00 · Google Meet | Join (blue), with a Meet, Zoom, Teams or Webex link | sticky |
| Claude Code needs the user (off by default) | Claude's logo | Claude needs your OK / project · Allow Bash? (or "is waiting for you") | Show (its window) | sticky |
| Claude Code or Codex is done (off by default) | its logo | Codex is done / project · the gist of its last message | Show | 8 s |
| An AI's alerts could not be turned on | its logo | Couldn't turn on Codex alerts / why | – | 8 s |

Badges are grey unless the colour says something (green charging, red low
battery or failure, the plan's own colour, blue for an event); nothing amber.
Peek subtitles are 13 px at 75% white on Black and 83% on translucent looks,
so secondary text remains readable without competing with the title.
Join is the one blue button, marking the action to take. Buttons on alerts,
notifications and the assistant are translucent grey pills with white text,
lighter under the pointer.

While the event alert is on, GNOME's own calendar reminder (Evolution's
`org.gnome.Evolution-alarm-notify`, which opens a window of its own when
clicked) of an event Notchfolk alerts of is taken away as it comes: one reminder
per event, Notchfolk's. It is matched by its calendar and event ids, for an event
with a time from 15 minutes gone to 30 minutes before Notchfolk's own alert.
Reminders Notchfolk doesn't give stay GNOME's: an all-day event, a task, one an
hour or a day ahead, a calendar GNOME doesn't show, and any while Do Not
Disturb is on (Notchfolk alerts of nothing then).

When a window is fullscreen the island hides, alerts wait (see above) and
GNOME's own volume pop-up is used. Charging, network, Bluetooth and Caps
Lock alerts each have their own switch, and wait out Do Not Disturb, except
a low battery. Mixer level changes from GNOME's slider, Sound settings, another
app, or headset buttons show the same live volume level, deduplicated against
GNOME's own request; merely selecting another output does not raise an alert.
With several displays, the island shows volume on its own display and GNOME shows
its pop-up on the others; Settings → Alerts → System → Volume in the island only
suppresses those other pop-ups. Brightness remains per-display.
A passing notification is removed after its alert has shown rather than kept in
the Notifications list.

**Events.** The reminder before an event comes from the same calendars as
the Calendar page (GNOME Shell's, which reads Evolution Data Server), opened
or not: Notchfolk asks for this month and tomorrow, and plans one alarm for the
next event with a time (all-day ones never alert). Its meeting link is read
from the event itself, through Evolution Data Server, on this computer:
Google's conference data first, then the URL, location and description. An
alarm the computer slept through is dropped once the event has started.

**AI agents.** Claude Code and Codex are connected as soon as Notchfolk finds
them (installed later too), once announced by an alert; Settings → Integrations → AI Agents
turns each off. Connecting adds Notchfolk's hooks to the agent's own
settings: `PermissionRequest` (timeout 600 s), `Notification` and `Stop` in
Claude Code's `~/.claude/settings.json` (or `$CLAUDE_CONFIG_DIR`, as
notchfolkd's service sees it); `PermissionRequest` and `Stop` in Codex's
`~/.codex/hooks.json` (an older Codex: `notify` in its `config.toml`). The
user's own hooks, keys, comments and order are kept; turning the switch
off, or uninstalling, takes out Notchfolk's entries only. **Codex permission
cards** (`agent-asks-codex`, on by default, under Integrations → AI Agents) can
be off independently: new requests return immediately to Codex, and switching it
off returns every pending unanswered card, shown or queued, through the same
pass-through. Codex done alerts and all other providers' flows are unchanged.

A permission comes as an alert that stays until answered: the bot (46 px)
with an amber "!" badge, "‹project› needs permission", the agent's name,
the command or file in a code line, and Deny, Allow and (Claude Code)
Always, the last a white pill. Pressed, the badge turns into a green tick
and the bot hops ("Allowed", "Always allowed here"), or a red cross and a
shake ("Denied"), and the alert goes 0.85 s later. Hovering it never opens
the island. Put away unanswered, with the agent's window in front (then or
later), during Do Not Disturb, or with the island hidden, the agent asks in
its own terminal instead; answered there first, the alert goes. A finished
agent's alert has the bot with a green tick, the first sentence of what it
said, and Open terminal.

### Voice assistant

Super+I opens a pill below the top bar (280 px wide while it listens, 600 px,
the open island's least width, once there is more to show): the bot on the left (36 px), the text beside
it, one round 32 px button at the end. The bot takes the shape and colour chosen
in Settings → Assistant → Look, shaded with a soft highlight, a darker rim
and a glint. Eight round shapes (circle, pebble, squircle, capsule, cloud,
hexagon, drop, ghost) and seventeen objects (cat, bunny, bull, star, shield,
rocket, chat, lightbulb, brain, book, mug, magnifier, controller, witch-hat,
paint-brush, sprout, watering-can) use 128-point outlines and per-shape eye
fitting. **Natural** paints an object's own face and parts; a round shape falls
back to Cloud, while a custom colour paints the whole shape without parts.
Palette colours morph and Natural parts fade in only after the new shape has
taken over. Its eyes have lids: they follow the pointer on a spring, glance
about and blink; they perk up and bounce with the voice, read along as you
type and as the answer shows, look up while it thinks, narrow while a
command runs, smile at an answer and droop on an error; it nods at Run and
shakes at Deny. Light rises from the panel's edge, brightest along the
bottom and gone by the top of the sides, in the bot's glow colours (or the
classic violet, blue and cyan), two highlights travelling round the rim; it
follows the voice, each key typed, and breathes while it works. No blobs of
colour.

| State | Text | End button |
|---|---|---|
| Listening | "How can I help?" (a follow-up: what it asked) | keyboard (type instead) |
| Typing | a pill field, Send inside it (dim until there is text) | – |
| Working | what was heard, the step now, done steps ticked below | Stop (a white square) |
| Answer | what was heard, the answer | keyboard (follow up) |
| Error | what went wrong, what to do, and Sign in or Set up when that fixes it | keyboard |

After 8 s on one step, "Still working · 0:12" shows under it. While the AI
writes its answer, the answer shows as it comes (opencode and Antigravity give
it once written).

**The AIs.** Claude Code, Codex, Grok, Hermes, OpenAI-compatible API, Oh My Pi,
opencode, Mistral Vibe or Antigravity, whichever is picked in Settings →
Assistant (Automatic: the first signed in, in that order), each with the
user's own sign-in; Notchfolk's desktop actions still run through its own
approval cards. opencode answers by default with the model the user's own
opencode uses (its config's `model`, else the one used last). Settings names
the OpenCode plan by the sign-ins (Free models, OpenCode Zen, OpenCode Go: Go
Plus and Go Teams have Go's models and differ in limits only, which no API
tells) and offers: up to 8 models used last in opencode ("Recent · …"),
OpenCode's free ones ("Free · …", no sign-in needed), Zen's with a Zen key and
Go's with a Go sign-in, as `opencode.ai/zen/go/v1/models` lists them now ("Go ·
…"). Only models `opencode models` lists are offered. No usage page.
Notchfolk distinguishes the OpenCode desktop application from its CLI and never
substitutes the desktop app for the CLI; user-scoped auth and quota calls also
leave the desktop session's display, socket and D-Bus environment behind.

Mistral Vibe 3.2.1 or newer connects through `vibe-acp`, reusing Vibe's own
authentication, configuration, models and sessions. Notchfolk supplies its
instructions in the first turn, streams answers and tool activity, and sends
PNG input when ACP advertises image support. Vibe runs in `ask` mode with
outside-workspace access denied; telemetry, OpenTelemetry and update checks
are off for Notchfolk's child process, while its current model catalog is
enabled for the model picker. Native-tool permissions use the same
approval card, and Always lasts only for that Vibe session. ACP is not an OS
sandbox. Ended-session deletion and pruning touch only Notchfolk's own
workspace; a session this connection just created can be deleted before it
appears in Vibe's session list.

**Thinking levels.** For Claude Code, Codex, Grok, Antigravity, opencode,
Mistral Vibe, Oh My Pi, and Hermes routes that advertise them, Settings →
Assistant shows **Thinking level** directly below **Model**. The independent
choice starts at **Medium** when advertised and always offers **Provider
default** beside the model's advertised levels. A saved level the model does
not advertise falls back to Provider default without being rewritten; unknown
capabilities hide the row and preserve legacy behavior. Changes apply only to
**new conversations**, so an active conversation keeps its model and level.
Hermes also has a provider-route row above Model to keep duplicate model IDs
unambiguous. Generic OpenAI-compatible/BYOK endpoints have no verified
capability contract, so their row stays hidden and their requests stay legacy.
Sources and provider-specific limits are in [the thinking-level spec](thinking-levels.md).

**The command card.** A command the AI wants run shows in the pill as a
small terminal: its purpose (bold) and a line on it, then `$ command` in
monospace with the program bold and `sudo` amber, then, left, the one thing
to know (Removes files or apps, red; Runs a script from the web, amber;
Needs your password, amber) and, right, Deny `esc` and Run `↩`. Running:
"Running · 1:12", the last two lines it printed, a light sweep under them,
and Stop (for a package manager, pressed once it says "May leave it half
installed" and turns into Stop anyway for 4 s). Ended, the card is one
line: the command and ✓ with how long, ✕ with the exit code, Denied or
Stopped. With the island closed, a waiting card comes as an alert with Deny
and Run.

**The conversation.** Scrolling up on the pill, or a click on the line above
the field, grows it (up to 420 px) into the conversation: "Conversation"
with + and a chevron to close; a time between messages more than 5 minutes
apart; your messages as right-aligned bubbles; answers on the left after a
small bot; commands that ran as one-line terminals with how they went. The
field stays at the bottom, with the mic in it until there are words or
pictures, then Send. Text can be selected and is copied as the selection settles; a click
on a command copies it. + shows "Started a new chat · Undo" for 5 s.

**Pasted pictures.** Ctrl+V in the field attaches a PNG from the clipboard:
up to four, shown as 48 px thumbnails above the field, each with × to remove.
A request can be images alone or images with text. A sent bubble shows the
pasted bytes immediately, then the daemon's 96×72 conversation thumbnails
(192×144 px at most, for 2× displays). Only the initial turn carries the
pictures, to Claude Code, Codex, opencode or Mistral Vibe; the selected model
and installed CLI must also support vision, and Vibe must advertise ACP image
input. Each is scaled to 2576 px on its longest side
and targets at most 3.75 MB (5 MB base64-encoded). Input is limited to 16 MiB
and 40,000,000 pixels per picture, with decoding and scaling off the runtime
thread. Hermes, Oh My Pi, OpenAI-compatible/custom API, Grok and Antigravity
refuse pictures before anything is saved or sent; Automatic is checked against
the provider actually picked. A refusal explains why under the field: the
provider cannot read pictures, a fifth picture, or one over 16 MB.

Closed while it works, the request and its command carry on: the bot shows
in the closed island and the answer comes as an alert. Resting the pointer on
it shows the work without taking the keyboard, and it goes back when the
pointer leaves; a click keeps it open, Esc putting it back.

### Notifications and Do Not Disturb

The island replaces GNOME's banners and its calendar drop-down while the
extension runs, so nothing shows twice (hovering opens Notifications; Super+V
opens the clipboard history instead of the drop-down). The controller stays on
through lock and unlock but hides the island itself. While locked, only Volume
and Brightness may use Notchfolk's level UI: a black pill 6 px from the main
display's top, independent of the island theme, when Replace OSD is on. Lock and
unlock atomically replace the normal OSD owner with this lock-level owner and
back, restoring the island theme; notification holding and other displays are
unchanged. Rules match GNOME's: low-urgency and already-seen notifications never pop up, and
apps whose banners are turned off in Settings stay quiet. Do Not Disturb is
GNOME's own setting, so it stays in sync with Quick Settings; while it is on,
only critical notifications pop up, and a line under the heading says so. Clicking a notification alert opens it;
hovering opens the Notifications page.

### Lock screen and optional GDM

Notchfolk Lockscreen uses the bundled WACK runtime during an unlocked user's
subsequent lock-screen session. It and Clean lock screen top bar default to
enabled. Their switches are in Bar & Dock → Top Bar, and the Lock Screen page
configures the clock, wallpaper, prompt, and animations. Cupertino defaults to
showing the account profile before the password prompt when no saved choice
exists. With a playing or paused track, its idle card shows cover art, progress,
controls, and up to two lines of available synced lyrics. When playback stops,
the account profile returns.

The experimental GDM theme is opt-in through `./install.sh --with-gdm`.
On supported systemd-managed GNOME Shell 51 greeters, it adds Misty Coast,
a large date and clock, and lower account and password controls. Small screens,
login banners, web login, and high contrast retain the native layout. A
GDM-specific resource overlay leaves distribution files in place and falls
back to stock resources if the theme, Shell library, or unit changes. The
[GDM instructions](../experiments/mactahoe-gdm/README.md) describe removal and
TTY recovery. The greeter layout has headless coverage; actual GDM login and
recovery have not yet been verified.

The Cupertino lock screen keeps the configured message above the account
prompt or the media card. It centers the current and next synced lyrics on two
separate rows. Long lyrics end with an ellipsis. The password field keeps the native reveal
control and Caps Lock feedback. On GNOME versions that report fingerprint
readiness, a fingerprint indicator appears beside the field when the current
session offers that method.

## 7. Data and reliability

- The one-time `clock-date` default lives in `~/.local/share/notchfolk/clock-date-default` (mode 0600). `install.sh` combines its first-install detection with whether the data directory existed before the installer created it. A fresh installer builds the fixed sibling `.notchfolk-clock-date` staging directory with a private `false` marker, then publishes the whole directory by atomic rename before locking or building; an upgrade writes `true`. The daemon records `true` for an existing data directory, while an absent one is built in the same fixed staging and renamed with `false`. Fixed staging survives process restarts and wins on retry. Only a real directory containing the `false` marker and/or Notchfolk's own temporary names is accepted or recursively cleaned; invalid staging is preserved and never published, and returns an error when it is the only pending intent.
- On the first extension load, a pending value is applied only when the user has no explicit `clock-date` value and neither the public schema nor its internal opposite-default probe detects a non-schema administered default. The probe shares the public path and key but has schema default `true` against the public `false`, so both administered `false` and administered `true` are left intact; a missing or broken probe leaves the file pending for retry. A pending value equal to the schema default is consumed without creating an explicit user value. After a successful attempt the file changes to `settled`; it does not expire while waiting for the extension's first enable. That file, not another GSettings key, is the sole migration marker: later choices and both in-app and external dconf resets cannot trigger a rewrite, and Reset all settings restores the schema default `false`.
- The one-time Isle settings migration writes a generic or System→Vitals value only when the target key exists with a compatible type and its effective value is still the schema default. A target dconf snapshot preserves every explicit user value, including one equal to the default; an unreadable snapshot skips settings migration rather than guessing. Missing and different-type targets stay unchanged, and malformed source values are rejected. Raw dconf fallback applies the same guards without a bulk `dconf load`, and nested groups are never flattened into root keys.
- Reminders, shelf, clipboard history (images in `clips/`) and timer settings
  live in `~/.local/share/notchfolk/*.json`,
  written atomically and flushed to disk (file and folder), so they survive
  reboots and power cuts. A corrupt file is set aside, never lost silently.
- Pasted chat pictures and their thumbnails live in
  `~/.local/share/notchfolk/chat-images` (folder mode 0700, files 0600), named
  by the sent PNG's content hash. They stay while the current chat, its Undo
  chat, or any of the ten archived chats refers to them, and are pruned when
  the last reference is replaced or evicted; failed and cancelled requests
  prune their unreferenced files too. If a chat or archive cannot be read,
  pruning waits rather than risking a picture it may still reference.
- Lyrics and cover art are cached in `~/.cache/notchfolk`. Lyrics come from
  LRCLIB; with Settings' "Lyrics from NetEase too" on, a song LRCLIB has none
  for is asked on NetEase Cloud Music as well (its title and artist are sent
  there), and NetEase's answers are cached apart from LRCLIB's.
- `notchfolkd` restarts on failure (systemd); the extension reconnects on its own.

## 8. Performance budget

- Idle, nothing playing: one wake-up per minute (the clock, GNOME's own WallClock, which also catches
  waking from suspend and time-zone changes). No polling.
- `notchfolkd` sleeps until its next real deadline (a timer phase, a reminder, midnight) and re-checks the
  clock on waking from suspend; AI usage asks nothing while it is off, nor Claude while the screen is
  locked.
- Speech recognition runs only while a request is heard. The assistant's AI starts as the assistant
  opens and quits 3 minutes after the last request; both run at a lower priority, in a process group
  of their own that is killed whole; transcribing uses at most half the cores. A command the user ran
  is followed by reading its log 2.5 times a second, only while it runs. An agent's hook waiting for
  an answer sleeps on D-Bus. The files tray's helper quits 20 seconds after the tray closes.
- Pasted PNG decoding, send-size scaling and thumbnail generation run on a
  blocking thread, not the daemon's runtime thread; the field shows the pasted
  bytes while that work and the request are under way.
- The bot in the closed island is drawn once and moves only while the assistant works.
- Animations run on the display's frame clock only while a spring moves.
- Glass-family backdrops lay out a reduced frame and blur radius, round the
  frame outward, and skip windows or top-bar copies that cannot reach it. The
  optional Blur My Shell target is outside the island tree, so Popups does not
  rescan island children as the island moves. These are structural bounds, not a
  claim of measured hardware performance; shader output and GPU/CPU cost still
  require on-device verification.
- Shared read-only labels clear GNOME's unused text-selection actions; Chat's
  selectable labels keep theirs. Full and Home month grids allocate the extra
  day-face widget only for busy days, and Calendar/Home title alignment reads
  the exposed date number directly instead of walking a deep actor chain.
- Home adds no polling while closed. Its cards read the last state for layout, but their watches and
  ticking timers run only while Home shows them: Music's seekbar moves 4×/s and the daemon reads the
  player as for the Music page; Timer ticks once a second while running; Prayer's countdown changes once
  a minute; Apps asks for totals on entry and then once a minute; Usage and Router refresh on entry;
  Weather keeps its conditions watch, not its earthquake watch; and Calendar adds the current month to
  its existing alert range. Router's watch is shared with its page and chip, and Vitals uses the daemon's existing
  samples rather than starting another sampler. Leaving Home or removing a card stops that card's watch.
- The open island ticks only the visible page (scrubber 4×/s, timer 1×/s); the closed island's timer
  time left ticks once a second, and its ring every 5 s, only while on screen.
- MPRIS reports no progress, so `notchfolkd` reads the player's position only while the open island shows
  the music (player or lyrics): at once, then once a second while it plays (after 0.35 or 0.5 s to
  confirm a read that fell behind or to measure a new speed, 10 s after a read failed). Closed, position
  polling sets no timer; only a pending retry for the current song's cover or unknown track length can wake it.
  Polling stops if GNOME Shell leaves the bus with the page open. Each read runs on its own, so a player that
  hangs holds up no other.
- Calls are found from the shell's own audio events, never polled. The
  call's length ticks once a second only while it is on screen; the call
  preview reuses the window's picture and exists only while the Call page
  is open. Notchfolk never opens the camera or the microphone itself.
- `notchfolkd` sleeps until a D-Bus signal arrives. The camera is watched with
  inotify, so the kernel reports opens and closes; nothing is polled.
- Sharing with a phone runs its web server only while sharing: off, nothing listens and nothing wakes.
  While on, it sleeps until a phone asks something, an ask runs out or the idle stop is due; a page
  waits on one held request at a time and asks nothing while hidden. Files stream to and from disk in
  64 KiB pieces, never whole in memory.
- Moving parts that loop (music bars, the recording dot) run only while on
  screen; the music bars also rest after a minute without input. Optional cava-driven bars share one local
  process across closed islands; it stops when the last visible, enabled, playing listener goes away, and
  its 5 s restart timer is cancelled with that last listener.
