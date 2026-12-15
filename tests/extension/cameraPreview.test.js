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
test('the preview is paced on both sides, and a stall is not a busy loop', () => {
    const source = page();
    assert.ok(source.includes('const PREVIEW_MS = 250;'),
        'the page looks for a frame four times a second, not eight: the daemon writes one every 400 ms');
    assert.ok(source.includes('const STALL_TICKS = Math.round(2000 / PREVIEW_MS);'),
        'the ~2 s before a stall is said is counted in ticks, so it must follow the pace');

    const daemon = readFileSync(resolve(root, 'crates/notchfolk-daemon/src/camera.rs'), 'utf8');
    assert.ok(daemon.includes('const PREVIEW_INTERVAL: Duration = Duration::from_millis(400);'),
        'two and a half frames a second is a moving picture and a quiet machine');
    assert.ok(daemon.includes('const PREVIEW_GRAB_TIMEOUT: Duration = Duration::from_secs(4);'),
        'a preview grab cannot wait the photo timeout: a camera that never answers would burn it');
    const loop = daemon.slice(daemon.indexOf('async fn preview_loop('),
        daemon.indexOf('fn camera_nodes()'));
    assert.ok(loop.includes('nap(&stop, PREVIEW_BACKOFF).await;'),
        'a refused grab backs off, or a camera that gives nothing is asked in a loop');
    assert.ok(daemon.includes('async fn nap(stop: &AtomicBool, total: Duration) {'),
        'and the wait gives up as soon as the preview is told to stop: a photo stops it first and then waits');
    const nap = daemon.slice(daemon.indexOf('async fn nap('), daemon.indexOf('}', daemon.indexOf('async fn nap(')));
    assert.ok(nap.includes('const SLICE: Duration = Duration::from_millis(100);'),
        'in short slices, so the two seconds are only the dead camera\'s');
});

test('clearing the pill forgets the stall, so the same cause is said again', () => {
    const source = page();
    const message = source.slice(source.indexOf('    _showMessage(text) {'),
        source.indexOf('    _say(text) {'));
    assert.ok(message.includes("this._say('');") && message.includes('this._clearStall();'),
        'a page that clears its own pill must forget what the pill was saying');
    const clear = source.slice(source.indexOf('    _clearStall() {'),
        source.indexOf('    async _capturePhoto() {'));
    assert.ok(clear.includes('this._previewStallShown = false;') && clear.includes('this._previewCause = null;'),
        'the note and its cause go with it, or `_stallPreview` thinks the reason is still up');
});

test('a preview grab is small, so the page does not scale the sensor', () => {
    const daemon = readFileSync(resolve(root, 'crates/notchfolk-daemon/src/camera.rs'), 'utf8');
    const start = daemon.indexOf('async fn grab_preview(');
    const block = daemon.slice(start, daemon.indexOf('/// The first node a one-frame grab', start));
    assert.ok(block.includes('"scale=640:-2"'),
        'ffmpeg downscales the frame inside the grab: 640 wide is the page, and the sensor is not');
    assert.ok(block.includes('PREVIEW_GRAB_TIMEOUT'),
        'and its own, shorter timeout');
});

test('a refused or empty grab is reported, never silently black', () => {
    const daemon = readFileSync(resolve(root, 'crates/notchfolk-daemon/src/camera.rs'), 'utf8');
    assert.ok(daemon.includes('fn written(path: &Path) -> bool {'),
        'a file ffmpeg left with nothing in it is not a frame');
    assert.ok(daemon.includes('the camera wrote an empty frame'),
        'and saying so is the difference between a bug report and a black page');
    assert.ok(daemon.includes('fn refusal(status: &std::process::ExitStatus, stderr: &[u8]) -> String {'),
        "ffmpeg's own line, or its exit status when it went quiet");
    assert.ok(daemon.includes('log::warn!("camera preview: {reason}")'),
        'the journal keeps the record of a preview that never landed');
});

test('a grab refused right after the probe is tried once more', () => {
    const daemon = readFileSync(resolve(root, 'crates/notchfolk-daemon/src/camera.rs'), 'utf8');
    const start = daemon.indexOf('async fn start_preview(');
    const block = daemon.slice(start, daemon.indexOf('async fn stop_preview(', start));
    assert.ok(block.includes('let mut grabbed = Self::grab_preview(&device, &frame).await;'),
        'the first frame is taken before the ask answers, so a camera that gives none is refused in its words');
    assert.ok(block.includes('began.elapsed() < PREVIEW_GRAB_TIMEOUT / 2'),
        'one more try, but only for a refusal that came quickly: a timeout is not going to turn into a frame');
});

// "The camera wrote no frame" with an empty journal answered nothing: it did not
// say which half had failed, and nothing in the log said a preview had been asked
// for at all. Both halves now say what they know, including which build the
// daemon is, because a service left running from before an update breaks a
// preview in ways its own log cannot describe.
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
    assert.ok(daemon.includes('camera preview: no first frame: {reason}'),
        'and so is a refusal of the first frame');
    assert.ok(daemon.includes('camera preview: first frame, {} bytes at {}'),
        'and the first frame that landed, with its size and path');
});
