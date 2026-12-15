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
    assert.ok(source.includes('this._path = result;'),
        'StartPreview answers the path it is writing: keeping it means a missed property is not a black page');
    assert.ok(source.includes('this._path ?? this.daemon.state.camera?.preview_path ?? null'),
        'the answer comes first, the state is the fallback');
    assert.ok(source.includes('this._path = null;'),
        'the page going off screen drops it with the preview it names');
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
    assert.ok(block.includes("info.get_attribute_uint64('time::modified') * 1000000"),
        'and a file system without sub-second times still reads the same as before');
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
// long-lived ffmpeg at 640x480 now, and the page looks for a frame four times a second.
test('the preview is one stream at a small size, paced on both sides', () => {
    const source = page();
    assert.ok(source.includes('const PREVIEW_MS = 250;'),
        'the page looks for a frame four times a second, not eight');
    assert.ok(source.includes('const STALL_TICKS = Math.round(2000 / PREVIEW_MS);'),
        'the ~2 s before a stall is said is counted in ticks, so it must follow the pace');

    const daemon = readFileSync(resolve(root, 'crates/notchfolk-daemon/src/camera.rs'), 'utf8');
    assert.ok(daemon.includes('const PREVIEW_SIZE: &str = "640x480";'),
        'the sensor is asked for a small picture: opening it without a size takes its largest mode');
    assert.ok(daemon.includes('async fn stream_preview('),
        'one ffmpeg holds the camera and writes MJPEG frames as they come');
    assert.ok(daemon.includes('"-c:v", "mjpeg", "-q:v", "6", "-f", "mjpeg", "-"'),
        'on its standard output, so the daemon never guesses at a file');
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
