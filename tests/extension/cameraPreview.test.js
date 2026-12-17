// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The live preview, as it failed on a real machine: the page opened, the shutter
// worked, and the picture never came while the page had nothing to say about it.
// Three things must hold for a frame to reach the screen — the page has a path
// the daemon answered with, the frame is uploaded in the shape this Shell's
// St.ImageContent takes, and a frame is re-read whenever the JPEG is rewritten
// (a few times a second, not once, and no more often than the daemon writes).

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const page = () => readFileSync(resolve(root, 'gnome-extension/src/pages/camera.js'), 'utf8');
const widgets = () => readFileSync(resolve(root, 'gnome-extension/src/widgets.js'), 'utf8');

test('the page reads the JPEG the daemon answered with, not the state alone', () => {
    const source = page();
    assert.ok(source.includes('this._path = asPath(result);'),
        'StartPreview answers the path it is writing: keeping it means a missed property is not a black page');
    assert.ok(source.includes('this._path ?? asPath(this.daemon.state.camera?.preview_path)'),
        'the answer comes first, the state is the fallback');
    assert.ok(source.includes('this._path = null;'),
        'the page going off screen drops it with the preview it names');
});

// The D-Bus wrapper hands a method's out values back as an array — one element for the one `s` these methods
// answer with — so `StartPreview` answers `['/home/…/camera-preview.jpg']`. Kept whole, it reached
// `Gio.File.new_for_path()` on every tick and threw "expected type string for argument 'path' got the array":
// a live preview that never showed a single frame, however well the daemon was writing them.
test('a path from the bus is one name, never the array it arrives in', () => {
    const source = page();
    const helper = source.slice(source.indexOf('function asPath(answer)'),
        source.indexOf('/** How dark a frame'));
    assert.ok(helper.includes('Array.isArray(answer) ? answer[0] : answer'),
        'a single out argument still comes back as one element of an array');
    assert.ok(helper.includes("typeof value === 'string' && value !== ''"),
        'and anything that is not a name answers nothing, rather than reaching Gio');
    const frame = source.slice(source.indexOf('_hasFrame(path) {'), source.indexOf('/** A tick that showed no frame'));
    assert.ok(frame.includes("if (typeof path !== 'string' || path === '') {"),
        'the last line of defence: a Gio type error must never be the explanation for a missing picture');
    assert.ok(frame.includes('this._readError = \'the preview named no file\';'),
        'and what it says is what happened');
    assert.ok(!source.includes('Gio.File.new_for_path(result)'),
        'the raw answer is never handed to Gio');
});

test('a tick with no preview to read says so, and keeps asking', () => {
    const source = page();
    const start = source.indexOf('const path = this._path ??');
    const end = source.indexOf('const key = coverKey(path);', start);
    const block = source.slice(start, end);
    assert.ok(block.includes("this._stallPreview('The camera started no preview');"),
        'a black page with no words was the report; the reason must be readable');
    assert.ok(block.includes("this.later('preview', PREVIEW_MS, () => this._tickPreview());"),
        'and the ticks must go on, or a preview that starts late is never read');
});

// GNOME Shell 48 made the first argument of both uploads a Cogl.Context: six arguments from
// 48 on, five on 46 and 47. Passing the wrong one is a TypeError on every frame.
test('a frame is uploaded in the shape this Shell takes', () => {
    const source = page();
    assert.ok(source.includes("['set_bytes', [context, bytes, format, width, height, rowstride]]"),
        'Shell 48 and later take the context first');
    assert.ok(source.includes("['set_bytes', [bytes, format, width, height, rowstride]]"),
        'Shell 46 and 47 take none');
    assert.ok(source.includes("['set_data', [pixels, format, width, height, rowstride]]"),
        'and the raw pixels stand in where set_bytes is not there');
    assert.ok(source.includes('this._liveImage.set_preferred_width(width);'),
        'the content reports no size of its own: without it the actor allocates 0x0 and paints nothing');
});

test('a preview frame rewritten sub-second is read as it changes', () => {
    const source = widgets();
    const start = source.indexOf('function fileKey(path)');
    const block = source.slice(start, source.indexOf('export function coverKey', start));
    assert.ok(block.includes('time::modified-usec'),
        'whole seconds made seven frames of every eight look like the one before them');
    assert.ok(block.includes("info.get_attribute_uint32('time::modified-usec')"),
        'usec is a uint32: read as uint64 it asserts and answers 0, so every frame looks like the one before');
    assert.ok(!block.includes("get_attribute_uint64('time::modified-usec')"),
        'and the wrong getter must not come back');
    assert.ok(block.includes("info.get_attribute_uint64('time::modified') * 1000000"),
        'and a file system without sub-second times still reads the same as before');
});

test('the camera page is taller than a page of text', () => {
    const source = page();
    assert.ok(source.includes('const CAMERA_EXTRA = 330;'),
        '480 px at standard and 540 on Large: a 4:3 frame at the island\'s width needs almost all of it');
    assert.ok(source.includes('this.pageHeight = height + CAMERA_EXTRA;'),
        'the preview is the page: at the base 150 px a camera frame shows only its middle band');
    assert.ok(source.includes('height === PAGE_HEIGHT || height === LARGE_PAGE_HEIGHT'),
        'and both size settings keep their own extra instead of the page shrinking back');
});

test('the camera bar sits at the foot of the page', () => {
    const source = page();
    const start = source.indexOf('const controls = this._controls = new St.BoxLayout(');
    const block = source.slice(start, source.indexOf('});', start));
    assert.ok(block.includes('y_align: Clutter.ActorAlign.END'),
        'the bar floats over the preview\'s foot');
    assert.ok(block.includes('y_expand: true'),
        'Clutter.BinLayout centers a child that does not expand vertically and ignores y_align on it');
});

test('the frame actor takes its size from its content', () => {
    const source = page();
    assert.ok(source.includes('request_mode: Clutter.RequestMode.CONTENT_SIZE'),
        'an actor with no layout manager asks for 0x0 unless its request mode is the content\'s size');
    assert.ok(source.includes('this._liveImage.set_preferred_width(width);'),
        'and the content has to have a size to answer with');
});

// GdkPixbuf decoding 640x480 takes ~4 ms; scaling and cropping the same frame in GdkPixbuf took ~60 ms,
// which at 15 fps is most of a core and made a smooth preview impossible. The GPU scales the uploaded frame.
test('the preview is cropped and scaled on the GPU, not on the main thread', () => {
    const source = page();
    assert.ok(!source.includes('scale_simple('),
        'scaling a 640x480 frame to the bin in GdkPixbuf cost ~60 ms a frame: at 15 fps that is most of a core');
    assert.ok(!source.includes('new_subpixbuf('),
        'the crop is the bin clipping an actor sized to cover it, not another pixel buffer copy');
    assert.ok(source.includes('Math.max(binWidth / this._frameWidth, binHeight / this._frameHeight)'),
        'the actor takes the larger of the width and height factors so it covers the bin on both sides');
    assert.ok(source.includes('Math.ceil(this._frameWidth * scale)'),
        'rounded up, so no edge falls short and leaves a black band');
    assert.ok(source.includes('layout_manager: new Clutter.FixedLayout()'),
        'St.Bin clamps its child to the bin, so an actor larger than the bin could never cover it');
    assert.ok(source.includes('this._liveActor.set_position('),
        'the actor\'s middle sits on the bin\'s middle, and the bin clips the overhang');
    const tick = source.slice(source.indexOf('    _tickPreview() {'), source.indexOf('    _fitPreview('));
    assert.ok(/key === this\._previewKey[\s\S]*?this\._fitPreview\(width, height\)/.test(tick),
        'a bin resized while the frame stays the same still refits the actor without decoding again');
});

test('an empty or absent frame is not called a decode error', () => {
    const source = page();
    assert.ok(source.includes('if (!this._hasFrame(path))'),
        'the page must look at the file before it decodes it');
    const start = source.indexOf('_hasFrame(path) {');
    const block = source.slice(start, source.indexOf('_stallPreview(cause) {', start));
    assert.ok(block.includes("query_info('standard::size'") && block.includes('return info.get_size() > 0;'),
        'a frame is there when it has something in it: an empty JPEG is a silent camera');
    assert.ok(source.includes('this._stallPreview(this._noFrameReason());'),
        "and the reason comes from `_noFrameReason`, which puts the daemon's own words first");
});

// The camera page held a whole core and took a laptop to 90 °C: the daemon ran
// eight ffmpeg grabs a second at the sensor's own size, and the page decoded and
// scaled every one of them. Both halves are paced now, and neither may quietly
// go back to the rate that caused it.
// The camera page held a whole core and took a laptop to 90 °C, twice over: the daemon
// re-opened the sensor for every frame — re-negotiating it at its own size, with no
// pause between grabs — and the page decoded and scaled each one. The picture is one
// long-lived ffmpeg at 640x480 now, streamed at 30 fps and looked for every 10 ms: 3 fps
// read as a slideshow and 15 fps sampled every 50 ms juddered, while the camera itself
// does 30 fps at this size and costs about a fifth of one core.
test('the preview is one stream at a small size, paced on both sides', () => {
    const source = page();
    assert.ok(source.includes('const PREVIEW_MS = 10;'),
        'a look every 10 ms catches each 33 ms frame with at most 10 ms of jitter, not a 50 ms grid');
    assert.ok(source.includes('const STALL_TICKS = Math.round(2000 / PREVIEW_MS);'),
        'the ~2 s before a stall is said is counted in ticks, so it must follow the pace');

    const daemon = readFileSync(resolve(root, 'crates/notchfolk-daemon/src/camera.rs'), 'utf8');
    assert.ok(daemon.includes('const PREVIEW_FPS: &str = "30";'),
        'the camera does 30 fps at 640x480; 15 fps still read as slightly choppy');
    assert.ok(daemon.includes('const PREVIEW_SIZE: &str = "640x480";'),
        'the sensor is asked for a small picture: opening it without a size takes its largest mode');
    assert.ok(daemon.includes('async fn stream_preview('),
        'one ffmpeg holds the camera and writes MJPEG frames as they come');
    assert.ok(daemon.includes('"-c:v", "mjpeg", "-q:v", "6", "-f", "mjpeg", "-"'),
        'on its standard output, so the daemon never guesses at a file');
    assert.ok(daemon.includes('const PREVIEW_FORMAT: &str = "mjpeg";'),
        'and in the camera\'s own compressed format: a v4l2 open that names none takes the driver\'s default, '
        + 'which on the camera that reported this is raw YUYV at 614 400 bytes a frame');
    const stream = daemon.slice(daemon.indexOf('async fn stream_preview('), daemon.indexOf('async fn still_preview('));
    assert.ok(stream.includes('.args(["-f", "v4l2", "-input_format", PREVIEW_FORMAT])'),
        'the stream names it before the device is opened, or it is not read');
    assert.ok(stream.includes('.args(["-framerate", PREVIEW_FPS])'),
        'and names the rate before -i: left to the driver, 30 fps came out 27');
    assert.ok(daemon.includes('Self::grab_preview(device, &frame, format)'),
        'the still grab names it too, and can leave it unnamed where a camera will not take it');
    assert.ok(daemon.includes('async fn still_preview('),
        'a camera that gives the stream nothing falls back to the still grabs a photo is');
    const stills = daemon.slice(daemon.indexOf('async fn still_preview('),
        daemon.indexOf('fn camera_nodes()'));
    assert.ok(stills.includes('nap(stop, PREVIEW_INTERVAL).await;'),
        'and the fallback waits whole between grabs: a grab takes longer than the interval, so counting its '
        + 'own seconds against the pause left none at all');
    assert.ok(stills.includes('nap(stop, PREVIEW_BACKOFF).await;'),
        'a refused grab still backs off');
});

test('the stream finds whole frames in whatever a read returns', () => {
    const daemon = readFileSync(resolve(root, 'crates/notchfolk-daemon/src/camera.rs'), 'utf8');
    assert.ok(daemon.includes('struct Mjpeg {'),
        'a read can end anywhere inside an image: the frames have to be found, not assumed');
    assert.ok(daemon.includes('fn marker(buffer: &[u8], byte: u8, from: usize) -> Option<usize>'),
        'between FF D8 and FF D9');
    assert.ok(daemon.includes('let keep = usize::from(self.buffer.last() == Some(&0xFF));'),
        'and a trailing half-marker is kept for the next read');
});

// A frame that is there but old is not a preview: the file is kept between starts so a
// good picture does not blink to black, but a picture left from last night is cleared.
test('the last frame is kept between starts, unless it is stale', () => {
    const daemon = readFileSync(resolve(root, 'crates/notchfolk-daemon/src/camera.rs'), 'utf8');
    const start = daemon.slice(daemon.indexOf('async fn start_preview('),
        daemon.indexOf('async fn stop_preview('));
    assert.ok(start.includes('let aged = fs::metadata(&path)') && start.includes('if aged {'),
        'starting a preview clears the picture only when it is stale: that blink read as "no frame"');
    assert.ok(daemon.includes('const FRAME_STALE: Duration = Duration::from_secs(10);'),
        'and a picture older than that is not shown as the camera');
});

test('a page that cannot read a frame names the daemon it is talking to', () => {
    const source = page();
    const reason = source.slice(source.indexOf('_noFrameReason() {'),
        source.indexOf('_hasFrame(path) {'));
    assert.ok(reason.includes('state?.error || this._lastError'),
        'the daemon\'s own words still come first');
    assert.ok(reason.includes('state?.frame_bytes'),
        'then how much the daemon wrote: none of it is not the same as some of it');
    assert.ok(reason.includes('restart notchfolkd'),
        'and when the daemon is another build, the one command that fixes it');

    const daemon = readFileSync(resolve(root, 'crates/notchfolk-daemon/src/camera.rs'), 'utf8');
    assert.ok(daemon.includes('version: env!("CARGO_PKG_VERSION").to_string(),'),
        'the service reports its own version, so a page can tell it apart');
    assert.ok(daemon.includes('frame_bytes: self'),
        'and the size of the frame it wrote, read from the file itself');
    assert.ok(daemon.includes('"camera preview: asked, node {}"'),
        'the ask is in the journal: it used to say nothing even when the preview never started');
    assert.ok(daemon.includes('camera preview: stream gave nothing'),
        'and a stream that gave nothing, with the reason, before the still-grab fallback');
    assert.ok(daemon.includes('camera preview: streaming {PREVIEW_SIZE}'),
        'and the frame the stream wrote, with its size and path');
});

// A camera behind a closed shutter sends black frames, and a live preview of black looks
// exactly like a preview that is broken. And a frame the page cannot read has an errno;
// swallowing it left the page guessing in its own words.
test('a black picture is said, and a frame that cannot be read says why', () => {
    const source = page();
    assert.ok(source.includes('this._checkDark(pixbuf);'),
        'every frame is looked at for being black');
    assert.ok(source.includes('The camera is sending a black picture'),
        'and a run of black frames says so, rather than a black page and no words');
    assert.ok(source.includes('const DARK_FRAMES = 9;') && source.includes('const DARK_LEVEL = 3;'),
        'after a few frames, and only near black: a dim room is not a covered lens');

    assert.ok(source.includes('this._readError = e.message;'),
        'a frame that cannot be read keeps Gio\'s own words');
    assert.ok(source.includes('the frame could not be read: ${this._readError}'),
        'and says them, before any guess about the daemon or the camera');
    assert.ok(!/catch\s*\{\s*return false;\s*\}/.test(source),
        'nothing in the frame path fails in silence any more');
});
