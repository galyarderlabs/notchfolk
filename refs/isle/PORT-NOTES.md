# Port notes: isle-site is the reference, not my memory

Why this folder exists: the notchfolk site's island preview was built from my own invented markup, not from
the real feature code. Galih's standard (app chat 2026-12-20): read every feature file line by line, screenshot
the real isle site state by state, click each control, and build the preview so it matches that.

## What the source actually is
- `gnome-extension/src/pages/*.js` builds the UI in GJS (St/Clutter actors). There is no HTML to copy: each page
  sets `style_class` strings (`notchfolk-page notchfolk-media`, `notchfolk-player-texts`, ...) and
  `gnome-extension/stylesheet.css` (2304 lines) styles them.
- `https://zickrian.me/isle-site/` is a real HTML/React implementation of the same island (classes `isle-*`,
  root `.isle-root`). That is the closest faithful web reference for structure, sizes and interaction.

## Assets captured 2026-12-20
- `isle.css` - the site's whole stylesheet (83 KB, `.isle-*` classes).
- `page-*.html`, `tab-*.html`, `chip-*.html` - live DOM of `.isle-root` for each state after clicking that
  control (12 page tabs, 5 stage tabs, 5 demo chips).
- `page-*.png`, `tab-*.png`, `chip-*.png` - 2x screenshots of the same states.

## How to rebuild
1. For each page, take `page-<Name>.html` as the DOM to reproduce and `page-<Name>.png` as the visual target.
2. Reuse `isle.css` classes instead of inventing `notchfolk-*` layout classes; keep the extension's own class
   names only where the stylesheet needs them.
3. Wire every control: page tabs switch the island page, stage tabs switch At rest / Lyrics / Assistant /
   Devices / Alerts, demo chips switch the hero island.
4. Verify with a fresh screenshot of the live URL against the matching `page-*.png`.

## Capture caveat (found 2026-12-20 14:54)
The `page-*.html` dumps captured the island in its COMPACT state (232x32), not open: clicking a page tab on
isle-site sets the page but the island stays closed until it is hovered/expanded. Next run must, for each page:
hover or click the island to open it, confirm the root is the expanded one (width ~600-820, height >120),
then capture DOM + screenshot. Same for the stage tabs (At rest is the only legitimately compact state).

## Second finding (2026-12-20 14:56)
isle-site does NOT render the island as plain HTML: each `.isle-root` holds a `<canvas>` (e.g. 1640x720) that
draws the island (glass/shader), with a small DOM overlay for the compact row. Its innerHTML is ~2KB even when
the stage root is 1120x360. So the DOM dumps here are only the overlay, not the visual.
=> The copyable spec is: (a) `gnome-extension/src/pages/*.js` + `stylesheet.css` for structure/sizes/labels,
   (b) these screenshots as the visual target to match, (c) isle.css only where a class actually matches.
Rebuild = implement each page from the extension code and tune until a live screenshot matches the reference PNG.

## Next up (as of 2026-12-20 15:28)
- shelf strip: a sliver of a card bleeds in at the left edge of the strip (investigate `.nfk-compact` overlap).
- assistant: header row still centres as a group in the demo slot capture (CSS applied in DOM probe says flex-start, so check which island the capture hits).
- pages not yet rebuilt to the extension structure: weather, apps, terminal.

## State at 2026-12-20 15:32 (end of run)
Live and verified on https://galyarderlabs.github.io/notchfolk/ : demo island centred, full size.
Rebuilt to the extension's real structure, each compared against docs/images: lyrics, notifications,
focus, reminders, calendar, call, assistant, usage, devices, shelf/files.
Still to do:
1. conversation/assistant: the reference island is taller than the 150px page, so the thread is cut.
   Needs the chat page to use the tall island (LARGE height) rather than PAGE_HEIGHT, then re-compare to docs/images/conversation.png.
2. weather, apps, terminal pages: not yet rebuilt to the extension structure (refs: docs/images/weather? apps.png, terminal.png).
3. shelf strip: a sliver of a card bleeds in at the left edge of the strip.
Note: #pages in index.html is a divider (line + notch svg), height ~1px by design. Not a bug.
