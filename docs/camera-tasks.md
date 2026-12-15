# Camera capture — tasks

Plan: `docs/camera-plan.md`. Branch: `vibe/camera-capture`.

## Phase 1 — daemon: `Camera1` + ffmpeg capture — DONE (18 Nov, PR #123)

- [x] New module `crates/notchfolk-daemon/src/camera.rs` (wired into the daemon
      the way `system/camera.rs` is): `Camera1` interface
      (`io.galyarderlabs.notchfolk.Camera1`) with methods `CapturePhoto`,
      `StartRecording`, `StopRecording` and a `State` property (JSON).
- [x] Device probe: reuse the `/dev/video*` enumeration (`camera_paths()` in
      `system/camera.rs`); take the first node a one-frame ffmpeg grab opens.
      A node that yields no frames is skipped; the chosen node is named in the
      state. No node → `available: false`, and calls refuse with the daemon's
      own words.
- [x] Photo: `ffmpeg -hide_banner -loglevel error -f v4l2 -i <device> -frames:v 1
      <file>.jpg`, one-shot `tokio::process::Command` (same shape as the decode
      in `assistant/cloud.rs:191`). ffmpeg missing → the call refuses, it does
      not pretend.
- [x] Video: spawn the ffmpeg child (`-f v4l2 -i <device> -c:v libx264 -pix_fmt
      yuv420p <file>.mp4`), keep the handle; `StopRecording` sends SIGINT so
      the mp4 trailer is written. libx264 absent → ffmpeg default mpeg4, and the
      state says so. Starting while already recording refuses; stopping while
      not recording refuses.
- [x] Save location: XDG Pictures dir, flat, `notchfolk-YYYYMMDD-HHMMSS.jpg` /
      `.mp4`. State JSON: `{available, device, recording, recording_path,
      recording_started, last_capture: {path, kind, time}}`.
- [x] Unit tests for the filename/device-probe logic; `cargo test`, clippy clean.

## Phase 2 — extension: the Camera page — DONE (18 Nov, PR #123)

- [x] New `gnome-extension/src/pages/camera.js`, `CameraPage extends Page`
      (template: `pages/devices.js`), LARGE height (210): shutter button,
      record toggle with elapsed time from `recording_started`, last-capture
      thumbnail via the `Thumbnails` class, tap opens it with
      `Gio.AppInfo.launch_default_for_uri_async` (as `pages/files.js:517`).
- [x] Empty states on the page itself: no camera, no ffmpeg, daemon refusing —
      each in the daemon's own words, never a blank page.
- [x] New tab icon `gnome-extension/icons/notchfolk-camera*.svg` in the
      notchfolk icon style (none exists today).
- [x] `camera` entry in `daemon.js` `INTERFACES` (xml + `State` → `camera`),
      so `daemon.call('camera', ...)` works and `daemon.state.camera` mirrors.

## Phase 3 — wiring — DONE (18 Nov, PR #123)

- [x] Maker in `controller.js` `_pageMakers()`:
      `() => page('./pages/camera.js', 'CameraPage', [this._daemon, this._settings, size])`.
- [x] `camera` entry in `expanded.js` `TABS` (icon + label).
- [x] `['camera', 'Camera', 'camera-web-symbolic', ...]` in `prefs.js` `PAGES`
      (shortcut row comes through `SHORTCUT_PAGES`). Off by default until its
      Settings switch is on, as the Devices page is.
- [x] `node --check`, eslint, `glib-compile-schemas --strict` (no new keys),
      `node --test tests/extension/*.test.js` green.

## Phase 4 — device test + docs — PARTIAL (photo proven 19 Nov)

- [x] Device test on Galih's laptop (GNOME 51, CachyOS) — the gate, since this
      VM has no `/dev/video*`: `which ffmpeg` first, then a photo, then
      start/stop a recording, then tap the thumbnail. Screenshot of the page
      on his machine is the evidence. PHOTO PROVEN 19 Nov (file saved +
      thumbnail shown); video record + thumbnail tap still untested.
- [ ] README cell (Camera page image + one line, image from his screenshot)
      and CHANGELOG, as other pages did.
- [ ] Open questions from the plan answered before any follow-up: live preview
      (blind shutter in v1), save location (flat in Pictures in v1).

## Phase 5 — live preview (v2, decided 19 Nov)

Plan: `docs/camera-plan.md` § "Live preview (v2)". The shutter proved itself,
so the preview is no longer deferred.

- [ ] Daemon: `StartPreview` / `StopPreview` on `Camera1`; one ffmpeg child
      (`-vf fps=8,scale=640:-1 -q:v 5 -update 1`) overwriting
      `~/.cache/notchfolk/camera-preview.jpg`; `preview` + `preview_path`
      in the State JSON. `CapturePhoto` / `StartRecording` stop any running
      preview first; `StartPreview` while recording refuses; while already
      running it is a no-op success. Unit tests for the preview start/stop
      logic; `cargo test`, clippy clean.
- [ ] Extension: preview Bin filling the page body (JPEG decoded into a
      `St.ImageContent` as it changes, ~125 ms poll while active — never
      `Clutter.Image`, removed in Shell 48); a camera bar under the preview
      (last capture at the left, shutter and record centred, status at the
      right); start on page activate, stop on deactivate/destroy. A preview
      that cannot show says why in the bar (no file, no size, undecodable
      frame, image-content refusal), never a silent blank. `node --check`,
      eslint, extension tests green.
- [x] Extension XML: every daemon method must be declared in the
      `Camera1` XML in `gnome-extension/src/daemon.js` — `StartPreview` /
      `StopPreview` were missing there (added 19 Nov), so the proxy had no
      `StartPreviewRemote`, the call threw inside `attempt` (which swallows
      it into a null result), and the page went black with no reason.
      `tests/extension/cameraInterface.test.js` now derives the daemon's
      Camera1 methods from `camera.rs` and asserts the XML declares them
      all. `_startPreview` also says so in the bar when the call never
      reached the daemon (null result, no error).
- [x] Page painting: `St.ImageContent` reports only an explicit preferred
      size (default -1) and `set_data` never sets it, so the actor allocated
      0x0 and nothing painted even with the daemon writing frames (19 Nov:
      preview file existed, 12 KB, journal clean). `_tickPreview` now sets
      the preferred size from each decoded frame; `cameraPreviewPaint.test.js`
      guards it. — and the size must be set BEFORE `set_data`: that call is
      what invalidates the size, so setting it after left the actor at 0x0
      (the 522fac9 device test stayed black the same way). The test now
      guards the order too.
- [ ] Device test on Galih's laptop: preview appears and moves, stops during
      photo/record, resumes after; screenshot is the evidence.

## Phase 6 — after the first real look (Dec 2026)

The page shipped in #123 was not what the plan drew, and the device test it
never got only surfaced it once someone opened the tab: the camera sat as one
small box in the page's top-left corner, and the tab's icon went blank exactly
while its page was open.

- [x] Layout: `CameraPage` passed no `layout_manager` to `Page._init`, and a
      `St.Widget` without one hands each child its *preferred* size at (0, 0) —
      `x_expand`/`y_expand` did nothing, so the preview bin and the bar took the
      bar's natural size and stopped there. The page is a `Clutter.BinLayout`,
      as the other twenty-two pages are.
- [x] Tab icon: `_syncTabs` swaps a tab to `${icon}-fill` while its page is
      open, and `icon()` falls back to a themed icon for a name it has no file
      for. `notchfolk-camera-fill.svg` was missing, so the tab went blank the
      moment the camera opened. `tests/extension/tabIcons.test.js` now asserts
      that every icon `TABS` names — drawn and filled — is a file.
- [x] The bar's shutter was the camera glyph (another way into the page, in a
      camera's own foot): it is a white disc in a ring, as a shutter reads.
- [x] The shutter slid as the hint's text changed under it: the recording's time
      took the hint's place, and the bar's right end is now a well the
      thumbnail's own width, so both sides weigh the same.
- [x] A message that is not the time (no camera, a stall, a refusal) is a pill
      over the preview's top instead of a shifting bar.
- [x] Video had no sound at all: `StartRecording` maps the microphone
      (`-f pulse -i default`, AAC 128k) and falls back to a silent recording
      when the source refuses, so a machine without one still records. Once a
      source refuses, the daemon stops asking it.
- [x] No preview while recording (a frozen frame under a timer): the recording's
      own ffmpeg writes the preview JPEG as its second output — the device
      takes one reader — and `Camera1.State` reports it as `preview_path`, so
      the page keeps ticking through `_update`.
- [x] `docs/product-spec.md` §5 has the Camera page it never had; the CHANGELOG
      entry says what the page really does.
- [ ] Device test, still the gate: a photo, a recording with sound, the picture
      moving while it records, the shutter centred, and the tab's icon filled
      while its page is open.

## Phase 7 — the preview that never painted (Dec 2026)

- [x] No live picture, in any version, while a photo worked: the frame upload used the six-argument
      `St.ImageContent` call of GNOME 48 on 46 and 47 as well, where it throws, so every frame was
      reported as an API failure and the preview stopped. Both shapes are tried, `set_bytes` first
      (its bytes carry their own length) and the raw pixels as the last resort.
- [x] The page waited for `preview_path` in `Camera1.State` alone; it keeps the path `StartPreview`
      answered with, which cannot be missed.
- [x] A tick with no preview to read returned in silence — a black page with no words. It now says
      "The camera started no preview" and keeps ticking.
- [x] The frame key came from whole seconds, so a JPEG rewritten eight times a second was re-read
      once: `time::modified-usec`.
- [x] A preview ffmpeg that exited left the daemon answering "already running": reaped, the ask
      starts the picture over.
- [ ] Device test, still the gate: open the page and see the picture move before pressing anything.
- [x] The pill said "the preview frame would not decode" for a camera that had written no frame at all —
      a guess about the wrong half. `StartPreview` now waits up to 2 s for a first frame, drops the previous
      one so a stale picture is never shown as live, keeps ffmpeg's last line, and refuses with it; the page
      only calls a frame undecodable when a real frame is there.
- [x] The preview is a still grab renamed into place a few times a second, not one long `ffmpeg` stream: the
      stream opened, kept quiet, and wrote no file at all on the camera that reported it, while a photo from
      the same device worked every time. `StartPreview` takes one frame before answering, and a grab that
      refuses becomes `Camera1.State`'s own words.

## Phase 8 — the heat, and the frame that was never written (Dec 2026)

- [x] An open camera page held a whole core and took a laptop to 90 °C. The preview is one `ffmpeg` per
      frame, and it ran eight of them a second at the sensor's own size; the page then decoded and scaled
      every one. The daemon now takes a frame every 400 ms, downscaled to 640 px wide inside `ffmpeg`, and
      waits two seconds after a grab the camera refused — the old pacing asked a camera that gives nothing as
      fast as one that works. A preview grab also gets its own four-second timeout, not the photo's fifteen:
      a silent camera spent the whole of it polling the device before the next ask. The page reads a frame
      every 250 ms instead of every 125.
- [x] An `ffmpeg` that exited nought having written an empty file was counted as a frame, so the page showed
      a black preview and then its own guess at why. An empty file is a refusal now — "the camera wrote an
      empty frame", with ffmpeg's last line when it left one — and a silent `ffmpeg` is quoted with its exit
      status. Every refusal is written to the journal once per change, so a report has a record even when the
      pill has moved on.
- [x] The page reads the daemon's words from the answer that failed as well as from the state that follows
      it, and says them again when they change: the pill used to fall back to "The camera wrote no frame"
      while the daemon had a better sentence that arrived a moment later.
- [x] Both waits — the interval after a frame and the backoff after a refusal — are slept in 100 ms slices
      that give up the moment the preview is told to stop. A photo stops the preview and then waits for that
      task: without this, a dead camera's two seconds were waited out before the photo could have the device.
- [x] A pill the page clears itself (the camera switched off, `_showMessage`) forgets the stall it was saying,
      so the same cause coming back is said again — that state is what holds `_update` back from speaking.
- [x] Reporting a preview that never came left the journal empty — "check the logs" answered nothing, because a
      `StartPreview` that refused before the loop logged nothing at all. `Camera1.State` now carries the daemon's
      own `version` and `frame_bytes` (the size of the file it wrote), `StartPreview` logs the ask and its node, a
      refusal of the first frame, and the first frame that landed with its size and path; the page reads them in
      that order and, when the daemon is not the build the extension was made beside, names it and the one
      command that fixes it (`systemctl --user restart notchfolkd`).
- [x] The heat, found: every preview frame was its own `ffmpeg`, opened on the device **with no `-video_size`**,
      so the sensor was read at whatever it offers (a laptop camera's largest mode) — and a grab takes longer than
      the interval, so the pause between them was always zero. The sensor streamed at full resolution, back to
      back, the whole time the page was open. The preview is one long-lived `ffmpeg` now: 640×480, 3 fps, MJPEG on
      stdout, each image written to the JPEG as it completes; the still grabs remain as a fallback, asking for
      640×480 too and pausing a whole interval between them.
- [x] `StartPreview` no longer clears the frame before taking a new one: between two starts the page had a path,
      no file, and said it could read none of the bytes the daemon had just written. The last frame is kept and
      cleared only when it is over ten seconds old.
- [x] A camera behind a shutter sends black frames, and a preview of black said nothing: a run of near-black
      frames now says so, and a frame that cannot be read says what Gio said.
- [x] The greeting logs every decision to the Shell's journal (`notchfolk: hello — …`): a greeting that does not
      come can be asked why instead of guessed at.
- [x] The one thing that had never been right, and had never been looked at: **the path was an array**. A D-Bus
      method's out values come back from GJS's proxy wrapper as an array — one element for the one `s` these
      methods answer with (`Calendars`, `GetStats`, `Parse` elsewhere in this extension are read `result[0]` for
      the same reason) — so `StartPreview` answered `['/home/…/camera-preview.jpg']` and the page kept it whole.
      `Gio.File.new_for_path()` refuses an array, so every tick threw and the pill said
      *expected type string for argument 'path' got the array* over a preview the daemon was writing perfectly.
      `asPath()` unwraps it, and `_hasFrame` refuses anything that is not a name before Gio sees it.
- [x] The format: `ffmpeg -f v4l2 -list_formats all` lists `Raw: yuyv422` **and** `Compressed: mjpeg` at 640×480,
      and a v4l2 open that names none is given the driver's default — the raw one, 614 400 bytes a frame converted
      and re-encoded in software. The stream and the still grab both ask for `-input_format mjpeg`; a camera that
      will not take it is asked plainly from then on.
- [x] The load is timed (`hello.log`: the pages built, ready, and any build step holding the Shell for 250 ms or
      more), so "the load is heavy" can be read instead of believed. The greeting is drawn as the island's first
      shape now, before any page is imported, and its clock starts when the build is over.
- [ ] Device test, still the gate: the picture moves, the machine stays quiet, and a camera that refuses
      names itself in the pill.
