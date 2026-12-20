# island build (notchfolk site)

goal: every feature on the site is a live island component built from the extension's real markup, not a screenshot.
images allowed only for wallpaper + album cover.

source of truth in repo:
- gnome-extension/src/expanded.js — open island: 600px wide, header row (clock left, tabs centred, activity right), page height 150, 20 tabs w/ icons+labels
- gnome-extension/src/compact.js — closed island: avatar, clock, mascot, date, signal
- gnome-extension/src/pages/*.js — one module per page (media, lyrics, timer, tasks, weather, vitals, usage, shelf, call, calendar, water, prayer, router, phone, devices, apps, camera, clips, files, notifications)
- gnome-extension/src/widgets.js — ring, bars, icons

build:
- docs/island/island.css + island.js — vanilla, no framework
- mount(root) reads data-page / data-open; renders compact row + open panel
- pages implemented one by one, real labels + real values from the modules
- demo section: buttons drive the island (ask the assistant -> terminal/agents, sing along -> lyrics, meeting in 5 -> calendar, plug in -> charging, more -> tab strip)
- features section: cards replaced with mounted islands (no <img>)

status: scaffold started; not pushed until the whole section is live.
