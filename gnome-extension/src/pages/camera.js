// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The camera, from the notch: a photo, or a video, with the computer's camera.
// A live preview fills the page edge to edge — ffmpeg in the daemon
// replacing one JPEG thirty times a second, the page decoding it as it
// changes and the GPU covering the page's shape with it — with a camera bar floating over its
// foot: the last capture at the left, the shutter and record in the middle,
// what is happening at the right. Tap the thumbnail and it opens in the
// default viewer. The daemon owns capture (Camera1 over ffmpeg); this page
// only asks and shows. Off until its switch in Settings is on; the tab shows
// whenever it is on, and the page says in the daemon's own words when there
// is no camera or no ffmpeg. A preview that cannot show says why in a pill
// over it, never a blank page with nothing to read.

import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {EXPANDED_RADIUS} from '../controller.js';
import {cssLength, iconSize, onUiScale, px, uiScale} from '../compat.js';
import {LARGE_PAGE_HEIGHT, PAGE_HEIGHT} from '../expanded.js';
import {Thumbnails} from '../thumbnails.js';
import {coverKey, icon, iconButton, label, soundOnClick} from '../widgets.js';
import {Page} from './page.js';

/** The last capture's thumbnail, in CSS pixels. */
const THUMB_SIZE = 48;
/** How far the camera bar floats off the preview's edges, in CSS pixels. */
const BAR_INSET = 12;
/** Taller than the page of text the island hands every page: the preview is the page, and a 4:3 frame at the
 * island's width needs almost all of 480 px (540 on Large). */
const CAMERA_EXTRA = 330;
/** How often the recording time is re-read, in milliseconds. */
const TICK_MS = 1000;
/** How often the preview JPEG is re-read, in milliseconds. The daemon writes a frame every 33 ms (30 fps);
 * looking every 10 ms catches each one within 10 ms and keeps the spacing between updates even, where 15 fps
 * sampled every 50 ms fell on a mismatched grid and visibly juddered. */
const PREVIEW_MS = 10;
/** Ticks with no frame shown before the bar says why (~2 s). */
const STALL_TICKS = Math.round(2000 / PREVIEW_MS);
/** A file name out of a D-Bus answer. A method's out values come back from `makeProxyWrapper` as an array — one
 * element for a method with one out argument, which is every method here — so `StartPreview` answers
 * `['/home/…/camera-preview.jpg']`, not the path. Kept as the array, it travelled as far as
 * `Gio.File.new_for_path()`, which refuses it: "expected type string for argument 'path' got the array" — every
 * tick, for every frame the daemon wrote, which is a live preview that never once showed a picture. Everything
 * that names a file on this page goes through here, so a shape from the bus can never reach Gio again. */
function asPath(answer) {
    const value = Array.isArray(answer) ? answer[0] : answer;
    return typeof value === 'string' && value !== '' ? value : null;
}

/** How dark a frame's mean has to be (0-255) to be called black, and how many frames in a row. */
const DARK_LEVEL = 3;
const DARK_FRAMES = 9;
/** How long the page waits before asking a dark camera again, in milliseconds. */
const RETRY_MS = 4000;
/** How many of those asks a page open on a missing camera makes (~40 s), before it leaves the words on the page. */
const RETRIES = 10;

export const CameraPage = GObject.registerClass(
class CameraPage extends Page {
    /** `height` is the expanded island's page height. */
    _init(daemon, {height}) {
        super._init(daemon, {
            style_class: 'notchfolk-page notchfolk-camera-page',
            // The page is a bin of its own: a page with no layout manager hands
            // its child the child's preferred size, so the preview and the bar
            // sat as one small box in the page's top-left corner.
            layout_manager: new Clutter.BinLayout(),
            height,
        });
        this.name = 'camera';
        /** The path the thumbnail on screen is of, if any; a capture still in flight. */
        this._lastPath = null;
        this._busy = false;
        /** The preview JPEG's key (path + mtime) the image on screen is of, if any. */
        this._previewKey = null;
        /** The decoded frame's own size, and the size its actor is fitted to so it covers the bin. */
        this._frameWidth = 0;
        this._frameHeight = 0;
        this._fitWidth = 0;
        this._fitHeight = 0;
        this._fitX = 0;
        this._fitY = 0;
        /** The JPEG `StartPreview` answered with: the page reads this one even if the state misses it. */
        this._path = null;
        /** A StartPreview call is in flight; the daemon's answer is its own guard. */
        this._previewStarting = false;
        /** Ticks in a row that showed no frame, and the word the bar is saying for them. */
        this._previewStalled = 0;
        this._previewStallShown = false;
        this._previewCause = null;
        /** The daemon's answer to a failed `StartPreview`, kept after the call returns: the state carrying the
         * same words arrives a moment later, and the page reads them before the state does. */
        this._lastError = null;
        /** Why the frame file could not be read, in Gio's own words; and whether a black picture was said. */
        this._readError = null;
        this._darkFrames = 0;
        this._darkSaid = false;
        /** The bar's inset the controls are at, so _syncBarInset only writes when it changes. */
        this._barInset = null;
        /** Asks a dark camera has made this visit, and whether one is waiting (see `_retryPreview`). */
        this._retries = 0;
        this._retryPending = false;
        this._thumbnails = new Thumbnails();
        this.connect('destroy', () => {
            this._thumbnails.destroy();
            // The page is gone: the preview child in the daemon would keep
            // holding the camera for nobody. Best effort; attempt never throws.
            this.daemon.attempt('camera', 'StopPreview');
        });

        // The preview owns the page, and everything else sits on top of it in
        // the same bin: a vertical box above it gave the controls and the
        // status their own rows, so an empty status still took a share of the
        // page and the preview showed in the small that was left. Stacked, the
        // preview gets the whole page and the bar floats over its foot.
        const layout = new St.Widget({layout_manager: new Clutter.BinLayout(),
            x_expand: true, y_expand: true});
        this.add_child(layout);

        // The live preview: one JPEG the daemon replaces 30 times a second,
        // decoded as it changes into this image. FixedLayout, not St.Bin: a bin
        // clamps its child to the bin's size, and the actor has to be larger
        // than the bin to cover it and let the clip take the overhang.
        // St.ImageContent, not Clutter.Image: Clutter.Image was removed in
        // GNOME Shell 48 (Mutter 48.alpha), and St.ImageContent is its
        // replacement since Shell 45 — it covers every version we support.
        // Its preferred size is explicit only (default -1) and set_data
        // never sets it, so _fitPreview sets it before each new frame shape
        // and the actor asks its content for its size.
        this._liveBin = new St.Widget({style_class: 'notchfolk-camera-preview',
            layout_manager: new Clutter.FixedLayout(),
            clip_to_allocation: true,
            x_expand: true, y_expand: true});
        this._liveImage = new St.ImageContent();
        this._liveActor = new Clutter.Actor({content: this._liveImage,
            // CONTENT_SIZE is what makes the actor ask its content for a size. Left at the default, the actor
            // asks its (absent) layout manager instead, answers 0x0, and a perfectly good frame paints nothing.
            request_mode: Clutter.RequestMode.CONTENT_SIZE});
        this._liveBin.add_child(this._liveActor);
        layout.add_child(this._liveBin);

        // The bar, floating over the preview's foot, shaped like a camera:
        // the last capture at the left, the shutter and record in the middle,
        // the recording's time at the right. y_align END and x_align FILL keep
        // the bar in the room the page has (its padding and the rounding of
        // the island's foot), not across the island's whole width; the rest
        // of the page stays the preview's to show and the pointer's to pass
        // through to it.
        const controls = this._controls = new St.BoxLayout({style_class: 'notchfolk-camera-controls',
            x_align: Clutter.ActorAlign.FILL, y_align: Clutter.ActorAlign.END,
            // Clutter.BinLayout only reads y_align on a child that expands vertically; without this it centers
            // the bar in the page instead of putting it at the foot.
            x_expand: true, y_expand: true});
        this._thumb = new St.Button({style_class: 'notchfolk-camera-thumb',
            can_focus: true, accessible_name: 'Open the last capture'});
        this._preview = new St.Bin({style_class: 'notchfolk-shelf-preview',
            width: px(THUMB_SIZE), height: px(THUMB_SIZE)});
        this._thumb.child = this._preview;
        this._thumb.connect('clicked', () => this._openLast());
        // No capture yet: the camera icon from the first frame. _updateCapture()
        // returns early when the path is unchanged, so this cannot wait for the state.
        this._preview.child = new St.Icon({gicon: icon('notchfolk-camera-symbolic'),
            icon_size: iconSize(28)});
        // A white disc inside a ring, the way a camera's shutter reads: the
        // camera glyph that was here read as another way into the page.
        this._shutter = new St.Button({style_class: 'notchfolk-button notchfolk-camera-shutter',
            can_focus: true, accessible_name: 'Take a photo',
            y_align: Clutter.ActorAlign.CENTER});
        this._shutter.child = new St.Widget({style_class: 'notchfolk-camera-shutter-disc',
            width: px(28), height: px(28)});
        soundOnClick(this._shutter, () => this._capturePhoto(), 'click');
        this._record = iconButton('notchfolk-record-symbolic',
            'notchfolk-button-round notchfolk-camera-record',
            () => this._toggleRecording(), {size: 16, accessibleName: 'Record a video'});
        // The recording's time, in a well the thumbnail's own width: the two
        // sides of the bar then weigh the same, so the shutter stays dead
        // centre and does not slide as the seconds count up.
        const time = new St.BoxLayout({style_class: 'notchfolk-camera-time', width: px(THUMB_SIZE)});
        this._dot = new St.Widget({style_class: 'notchfolk-camera-dot', visible: false,
            y_align: Clutter.ActorAlign.CENTER});
        this._timer = label('', 'notchfolk-camera-timer', {x_align: Clutter.ActorAlign.END});
        time.add_child(new St.Bin({x_expand: true}));
        time.add_child(this._dot);
        time.add_child(this._timer);
        controls.add_child(this._thumb);
        controls.add_child(new St.Bin({x_expand: true}));
        controls.add_child(this._shutter);
        controls.add_child(this._record);
        controls.add_child(new St.Bin({x_expand: true}));
        controls.add_child(time);
        layout.add_child(controls);
        // Its own margin, so it floats where the room is and can go back to
        // sitting right on the island's foot when there is no preview under
        // it to float over.
        this.connect('notify::width', () => this._syncBarInset());
        this._syncBarInset();

        // What the page has to say when it cannot show a camera: the daemon
        // has not reported, or there is none. It sits in the middle of the
        // page, as a pill over the black, so the words read as the page's
        // answer rather than as loose text under a blank frame. Only shown
        // while it says something; the preview takes its place the rest of
        // the time.
        this._statusPill = new St.Bin({style_class: 'notchfolk-camera-pill',
            x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER,
            visible: false});
        this._status = label('', 'notchfolk-camera-status');
        this._statusPill.child = this._status;
        layout.add_child(this._statusPill);

        // A preview that cannot show says why as a pill over its top, not in
        // the bar: a message that came and went there moved the shutter.
        this._hintPill = new St.Bin({style_class: 'notchfolk-camera-pill',
            x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.START,
            // As with the bar: BinLayout centers a child without vertical expand, ignoring y_align.
            y_expand: true,
            visible: false});
        this._hint = label('', 'notchfolk-camera-hint');
        this._hintPill.child = this._hint;
        layout.add_child(this._hintPill);
        // Placed by hand: a bin gives its children the whole box, and the
        // pill's margin is the one thing it would not read.
        onUiScale(this._hintPill, scale => this._hintPill.set_translation(0, BAR_INSET * scale, 0));

        this.watch(['camera'], () => this._update());
        // Build time, not only when Large toggles: the page is taller from its first layout (see `onPageHeight`).
        this.onPageHeight(height);
        this._update();
    }

    /** Called as the page comes on screen: the recording time starts moving again. */
    onActivate() {
        this._retries = 0;
        this._update();
    }

    /** Asks again shortly while nothing is being written: the daemon probes the camera at login, before a slow
     * one has appeared, and its answer is final until something asks again \u2014 which is why a page opened on it
     * stayed black until a button was pressed. Stops the moment a preview runs, after `RETRIES` asks, and with
     * the page off screen. */
    _retryPreview() {
        if (!this.active || this._destroyed || this._retryPending)
            return;
        if (this._retries >= RETRIES)
            return;
        this._retries += 1;
        this._retryPending = true;
        this.later('retry', RETRY_MS, () => {
            this._retryPending = false;
            if (!this.active || this._destroyed)
                return;
            if (this.daemon.state.camera?.preview)
                return;
            // `again`: the daemon's "no camera" is what the ask exists to change, so it must not be
            // guarded by it — the daemon re-probes inside StartPreview.
            this._startPreview({again: true});
            this._retryPreview();
        });
    }

    /** Called as the page goes off screen: the preview stops with it, so a
     * closed island costs nothing and the camera is free. */
    onDeactivate() {
        this.cancel('preview');
        this.cancel('retry');
        this._retryPending = false;
        this._path = null;
        this._lastError = null;
        this._readError = null;
        this._darkFrames = 0;
        this._darkSaid = false;
        this.daemon.attempt('camera', 'StopPreview');
    }

    /** The page's foot, cut to the island's corners. A photo fills the whole
     * page, so its foot has the shape the island's does: drawn square, the
     * image's end left the island's black curling in along each corner, a
     * line of the wrong radius. `rounded` cuts it; a page with no preview
     * under it is the plain page and its foot stays square. */
    _shapeFoot(rounded) {
        if (!this._liveBin)
            return;
        if (!rounded) {
            this._liveBin.style = '';
            return;
        }
        // The island's body radius is drawn from the size it springs to, not
        // a CSS property this page could read. Halved where the foot is
        // shorter than it, as the island halves its own corners in a short pill.
        const radius = Math.min(EXPANDED_RADIUS * uiScale(), this.height / 2);
        const corner = cssLength(radius / uiScale());
        this._liveBin.style = `background-color: black; box-shadow: inset 0 0 0 ${cssLength(1000)} black;
            border-radius: 0 0 ${corner} ${corner};`;
    }

    /** Called when the room the page has changes (Settings → Size): the camera is given more of it than a page
     * of text, and the foot's corners follow the height. */
    onPageHeight(height) {
        // The preview is the page (see `CAMERA_EXTRA`). The setter calls back here with the grown height, which
        // the guard passes, so the two base heights are the only ones that grow.
        if (height === PAGE_HEIGHT || height === LARGE_PAGE_HEIGHT)
            this.pageHeight = height + CAMERA_EXTRA;
        if (this._liveBin?.visible)
            this._shapeFoot(true);
    }

    /** The bar's inset over the preview, and none when there is no preview
     * under it: with nothing to float over, the bar is the page's foot, and
     * the page's padding already holds it off the edges. */
    _syncBarInset() {
        const inset = this._liveBin.visible ? BAR_INSET * uiScale() : 0;
        if (inset === this._barInset)
            return;
        this._barInset = inset;
        const margin = cssLength(inset / uiScale());
        this._controls.style = `margin: 0 ${margin} ${margin} ${margin};`;
    }

    /** Starts the live preview, if the page is on screen and the camera is
     * free; a running preview only needs its frames re-read. A recording's own
     * preview is already being written, so there it only reads. `again` is the
     * retry's: the daemon only re-probes inside StartPreview, so the answer a
     * page got at login must not be the one that keeps it from asking. */
    async _startPreview({again = false} = {}) {
        if (!this.active || this._destroyed || this._previewStarting)
            return;
        const state = this.daemon.state.camera;
        if (!again && !state?.available)
            return;
        // The daemon writes a preview either way: its own child while the page
        // is open, the recording's second output while one runs (both arrive
        // as `preview`). There is a JPEG to read, and nothing to start.
        if (state.preview || state.recording) {
            this._tickPreview();
            return;
        }
        this._previewStarting = true;
        const {result, error, unknownMethod} = await this.daemon.attempt('camera', 'StartPreview');
        this._previewStarting = false;
        if (this._destroyed || !this.active)
            return;
        if (error || unknownMethod) {
            // Kept, not just said: a preview that never starts keeps stalling, and the tick that says so must not
            // overwrite the daemon's own refusal with its own guess.
            this._lastError = error ?? 'Restart notchfolkd to use the camera';
            if (!again)
                this._say(this._lastError);
            this._retryPreview();
            return;
        }
        if (!result) {
            // The call never reached the daemon (no proxy, or the method is
            // not on it): say so, instead of a black preview with no reason.
            if (!again)
                this._say('The preview could not be started');
            this._retryPreview();
            return;
        }
        // The answer is the JPEG being written, and it is the one thing here
        // that does not depend on the state arriving: a page that waited for
        // `preview_path` in the property alone showed a black page whenever
        // that change was missed, with nothing to read and nothing to press.
        // Read with `asPath`, because it arrives as one element of an array.
        this._path = asPath(result);
        this._tickPreview();
    }

    /** One frame into the image content, in whichever shape this Shell's `St.ImageContent` takes.
     *
     * `set_bytes()` and `set_data()` grew a leading `Cogl.Context` in GNOME Shell 48: on 46 and 47 the call
     * has five arguments, from 48 on six. Passing six to 46 is a `TypeError` on every frame, which read as
     * "Preview failed" and stopped the preview for good; the five-argument call is a `TypeError` from 48 on.
     * So both shapes are tried, widest first, and the frame is uploaded by the first the Shell accepts.
     * `set_bytes` comes first because the frame's `GLib.Bytes` carries its own length — the pixel pointer
     * only says where the data starts.
     *
     * The preferred size is set *before* the upload: `St.ImageContent` reports no size of its own (it is
     * -1 until told), so the actor would allocate 0x0 and paint a decoded frame as nothing at all. */
    _upload(pixbuf, binWidth, binHeight) {
        const format = pixbuf.get_has_alpha() ? Cogl.PixelFormat.RGBA_8888 : Cogl.PixelFormat.RGB_888;
        const width = pixbuf.get_width();
        const height = pixbuf.get_height();
        const rowstride = pixbuf.get_rowstride();
        // Fit the actor to the bin before the upload: `St.ImageContent` reports
        // the preferred size, not the texture's, so the actor would allocate
        // 0x0 (or the previous shape) and a good frame would paint wrong.
        this._frameWidth = width;
        this._frameHeight = height;
        this._fitPreview(binWidth, binHeight);
        const context = this._coglContext();
        const bytes = pixbuf.read_pixel_bytes();
        const pixels = pixbuf.get_pixels();
        const shapes = [
            ['set_bytes', [context, bytes, format, width, height, rowstride]],
            ['set_bytes', [bytes, format, width, height, rowstride]],
            ['set_data', [context, pixels, format, width, height, rowstride]],
            ['set_data', [pixels, format, width, height, rowstride]],
        ];
        let last = null;
        for (const [method, args] of shapes) {
            if (typeof this._liveImage[method] !== 'function')
                continue;
            try {
                this._liveImage[method](...args);
                return;
            } catch (e) {
                last = e;
            }
        }
        throw last ?? new Error('this Shell has no way to show a frame');
    }

    /** The Cogl context `St.ImageContent` wants from GNOME Shell 48 on, or null where it takes none. */
    _coglContext() {
        try {
            return global.stage.context.get_backend().get_cogl_context() ?? null;
        } catch {
            return null;
        }
    }

    /** One frame, decoded to its own pixels and uploaded when it changed since the
     * last one, and again shortly while the page is open. The crop and scale to
     * the page's shape happen on the GPU (see `_fitPreview`). A frame torn
     * mid-write fails its decode and is skipped, the last good one staying; a
     * frame the image content itself refuses is an API error, and the bar
     * says so. Ticks that show nothing say why after ~2 s, so a blank
     * preview is a readable failure, never a silent one. */
    _tickPreview() {
        if (!this.active || this._destroyed)
            return;
        // Both are run through `asPath`: the answer is an array from the bus, and the state's own path is a plain
        // string from the daemon's JSON, but one function that always answers a name or nothing is what keeps a
        // Gio type error out of a tick.
        const path = this._path ?? asPath(this.daemon.state.camera?.preview_path);
        if (!path) {
            // Nothing is writing a preview. That is the page's worst failure —
            // a black rectangle with no words and no button that helps — so it
            // is said, and the ticks keep coming: a preview that starts late
            // (the retry, a photo finishing) still lands.
            this._stallPreview('The camera started no preview');
            this.later('preview', PREVIEW_MS, () => this._tickPreview());
            return;
        }
        // The bin's own box, and the page's when the bin has not been laid out yet: a preview read
        // against a 0x0 box is skipped as "no size", which on a first look is a page with no picture.
        const width = Math.round(this._liveBin.width) || Math.round(this.width);
        const height = Math.round(this._liveBin.height) || Math.round(this.height);
        const key = coverKey(path);
        if (key === this._previewKey) {
            // Same frame, but the island may have been resized under it: refit the actor without decoding.
            this._fitPreview(width, height);
            this._previewStalled = 0;
            this.later('preview', PREVIEW_MS, () => this._tickPreview());
            return;
        }
        if (!this._hasFrame(path)) {
            // Nothing has been written yet. That is not a decode error, and calling it one sent the reader
            // looking at the wrong half of the picture: the daemon's own words come first, where it has any —
            // now, or in the answer to the ask that failed before its state caught up.
            this._stallPreview(this._noFrameReason());
        } else if (width < 10 || height < 10) {
            this._stallPreview('The preview has no size yet');
        } else {
            let pixbuf = null;
            try {
                pixbuf = this._readFrame(path);
            } catch {
                // Torn mid-write: keep the last good frame.
                this._stallPreview('The camera\'s frame would not decode');
            }
            if (pixbuf) {
                try {
                    this._upload(pixbuf, width, height);
                    this._previewKey = key;
                    this._lastError = null;
                    this._checkDark(pixbuf);
                    if (this._previewStallShown) {
                        this._say('');
                        this._clearStall();
                    } else {
                        this._previewStalled = 0;
                    }
                } catch (e) {
                    // The image content itself refused the frame: an API
                    // error, not a torn file. Say so and stop burning frames
                    // on it; coming back to the page starts it again.
                    this._say(`Preview failed: ${e.message}`);
                    this.cancel('preview');
                    return;
                }
            }
        }
        this.later('preview', PREVIEW_MS, () => this._tickPreview());
    }

    /** Sizes the frame actor to cover the bin, keeping the frame's middle: the
     * larger of the width and height factors, rounded up so neither edge falls
     * short. The bin clips the overhang, and the GPU scales the uploaded texture
     * to the actor's size. A no-op until the frame or the bin changes size. */
    _fitPreview(binWidth, binHeight) {
        if (!this._frameWidth || !this._frameHeight)
            return;
        const scale = binWidth >= 10 && binHeight >= 10
            ? Math.max(binWidth / this._frameWidth, binHeight / this._frameHeight)
            : 1;
        const width = Math.ceil(this._frameWidth * scale);
        const height = Math.ceil(this._frameHeight * scale);
        if (width !== this._fitWidth || height !== this._fitHeight) {
            this._fitWidth = width;
            this._fitHeight = height;
            this._liveImage.set_preferred_width(width);
            this._liveImage.set_preferred_height(height);
        }
        const x = binWidth >= 10 ? -Math.floor((width - binWidth) / 2) : 0;
        const y = binHeight >= 10 ? -Math.floor((height - binHeight) / 2) : 0;
        if (x === this._fitX && y === this._fitY && width === this._liveActor.width
            && height === this._liveActor.height)
            return;
        this._fitX = x;
        this._fitY = y;
        this._liveActor.set_position(x, y);
        // Preferred size is not part of the actor's layout cache: queue the bin so FixedLayout
        // re-reads it, and the first frame after the page opens is sized before it paints.
        this._liveBin.queue_relayout();
    }

    /** The frame file, decoded to its own pixels. A camera sends 4:3 or 16:9
     * and the page is neither; scaling and cropping those pixels here cost ~60
     * ms a frame, so the actor is fitted to cover the bin and the GPU does the
     * rest. A frame torn mid-write throws out of here and is skipped whole. */
    _readFrame(path) {
        return GdkPixbuf.Pixbuf.new_from_file(path);
    }

    /** Why no frame is readable, most useful word first: what the daemon said, then how much it wrote, then
     * which build it is — a service left running from before an update writes no frame this page can use, and its
     * own log says nothing about it, because the old code is what is running. */
    _noFrameReason() {
        const state = this.daemon.state.camera;
        const said = state?.error || this._lastError;
        if (said)
            return said;
        if (this._readError)
            return `the frame could not be read: ${this._readError}`;
        const wrote = Number(state?.frame_bytes ?? 0);
        if (wrote > 0)
            return `notchfolkd wrote ${wrote} bytes and none of them could be read`;
        const behind = this._daemonBehind();
        if (behind)
            return `notchfolkd is ${behind} and Notchfolk is ${this.daemon.version} \u2014 restart notchfolkd`;
        return 'The camera wrote no frame';
    }

    /** The daemon's version when it is not the one this extension was built with, or null when it is. A service
     * kept running across an update answers every ask with the old code's behaviour: the page names it rather
     * than guessing, and offers the one command that fixes it. */
    _daemonBehind() {
        const mine = this.daemon.version || null;
        const theirs = this.daemon.state.camera?.version || null;
        if (!mine || theirs === mine)
            return null;
        return theirs ?? 'an older build';
    }

    /** Whether the daemon has written a frame to read yet: present, and with something in it. An empty file
     * is a camera that has delivered nothing, not a frame that will not decode. */
    _hasFrame(path) {
        // A name is what `Gio.File.new_for_path` takes. Anything else — an array from the bus, the null a state
        // without a preview carries — is not a frame that could not be read, it is a path that never was one, and
        // saying so keeps a type error out of a message meant to explain the picture.
        if (typeof path !== 'string' || path === '') {
            this._readError = 'the preview named no file';
            return false;
        }
        try {
            const info = Gio.File.new_for_path(path)
                .query_info('standard::size', Gio.FileQueryInfoFlags.NONE, null);
            this._readError = null;
            return info.get_size() > 0;
        } catch (e) {
            // Kept, not swallowed: "no frame" and "cannot read the frame" are different reports, and the second
            // one has an errno that says which.
            this._readError = e.message;
            return false;
        }
    }

    /** A tick that showed no frame: after ~2 s of them, the bar says why — and says it again when the daemon's
     * words change, because the first cause is a guess made before the state carrying the real one arrived. */
    _stallPreview(cause) {
        this._previewStalled += 1;
        if (this._previewStalled < STALL_TICKS)
            return;
        if (this._previewStallShown && cause === this._previewCause)
            return;
        this._previewStallShown = true;
        this._previewCause = cause;
        this._say(cause);
    }

    /** Says a dark picture once: a camera behind a closed shutter, a cover or a privacy switch sends black frames,
     * and a live preview of black reads exactly like a preview that does not work. Counted over a few frames so a
     * dark room is not mistaken for a covered lens. */
    _checkDark(pixbuf) {
        if (this._darkSaid)
            return;
        if (!this._isDark(pixbuf)) {
            this._darkFrames = 0;
            return;
        }
        this._darkFrames = (this._darkFrames ?? 0) + 1;
        if (this._darkFrames < DARK_FRAMES)
            return;
        this._darkSaid = true;
        this._say('The camera is sending a black picture — check its cover or shutter');
    }

    /** Whether a frame is near black, sampled every 64th pixel: cheap, and a bright picture has no long dark run. */
    _isDark(pixbuf) {
        const pixels = pixbuf.get_pixels();
        const channels = pixbuf.get_n_channels();
        let sum = 0;
        let seen = 0;
        for (let i = 0; i + channels <= pixels.length; i += 64 * channels) {
            for (let channel = 0; channel < Math.min(channels, 3); channel += 1)
                sum += pixels[i + channel];
            seen += Math.min(channels, 3);
        }
        return seen > 0 && sum / seen < DARK_LEVEL;
    }

    /** Forgets a stall note: nothing is being said for a stall, so the next one starts its count from nought and
     * is said even when its cause is the one before it. */
    _clearStall() {
        this._previewStalled = 0;
        this._previewStallShown = false;
        this._previewCause = null;
    }

    /** A photo with the camera; the new thumbnail arrives with the state. */
    async _capturePhoto() {
        if (this._busy)
            return;
        this._busy = true;
        this._shutter.reactive = false;
        const {error, unknownMethod} = await this.daemon.attempt('camera', 'CapturePhoto');
        this._busy = false;
        this._shutter.reactive = true;
        if (error || unknownMethod)
            this._say(error ?? 'Restart notchfolkd to use the camera');
    }

    /** Starts a recording, or stops the one running. */
    async _toggleRecording() {
        if (this._busy)
            return;
        const recording = Boolean(this.daemon.state.camera?.recording);
        const method = recording ? 'StopRecording' : 'StartRecording';
        this._busy = true;
        this._record.reactive = false;
        const {error, unknownMethod} = await this.daemon.attempt('camera', method);
        this._busy = false;
        this._record.reactive = true;
        if (error || unknownMethod)
            this._say(error ?? 'Restart notchfolkd to use the camera');
    }

    /** Opens the last capture in the default viewer. */
    _openLast() {
        if (!this._lastPath)
            return;
        Gio.AppInfo.launch_default_for_uri_async(GLib.filename_to_uri(this._lastPath, null),
            global.create_app_launch_context(0, -1), null, null);
    }

    /** The page as the daemon's state says it is. */
    _update() {
        // What it cannot show: the daemon has not reported yet, or no camera.
        // Both leave the page plain black, with the reason in the middle of
        // it and no bar, since there is nothing for the bar to work.
        const state = this.daemon.state.camera;
        if (!state) {
            this._showMessage('Starting the camera…');
            return;
        }
        if (!state.available) {
            this.cancel('tick');
            this.cancel('preview');
            this._showMessage(state.error ?? 'No camera on this computer');
            this._retryPreview();
            return;
        }
        // A camera: the preview is the page and the bar floats over its foot.
        this._liveBin.visible = true;
        this._controls.visible = true;
        this._statusPill.visible = false;
        if (this.has_style_class_name('notchfolk-camera-no-preview'))
            this.remove_style_class_name('notchfolk-camera-no-preview');
        this._shapeFoot(true);
        this._syncBarInset();
        const recording = Boolean(state.recording);
        this._shutter.reactive = !this._busy && !recording;
        this._record.reactive = !this._busy;
        this._record.child.gicon = icon(recording
            ? 'notchfolk-stop-symbolic' : 'notchfolk-record-symbolic');
        this._dot.visible = recording;
        if (recording) {
            this._updateElapsed();
        } else {
            this.cancel('tick');
            this._timer.text = '';
        }
        // The recording writes the preview itself, so the page reads it either
        // way: a frozen frame was a page that could not show what it recorded.
        // A photo stopped the preview; this starts it again, and a running one
        // only needs its frames re-read.
        this._startPreview();
        // A stall's own word is not cleared here: the state that carried no error is the same one that shows no
        // frame, and wiping the reason between two ticks left the pill empty with the page still black.
        if (!recording && !this._previewStallShown)
            this._say(state.error ?? '');
        this._updateCapture(state.last_capture);
    }

    /** The page with no preview under the bar, and says why in the middle of
     * it. The bar's margin read here would be the one for a page not laid out
     * yet, so the CSS reads its class in the same pass; the style below
     * clears whatever margin the last state gave it. */
    _showMessage(text) {
        this._liveBin.visible = false;
        this._controls.visible = false;
        this._controls.style = '';
        this._shapeFoot(false);
        this._statusPill.visible = true;
        if (this._status.text !== text)
            this._status.text = text;
        if (!this.has_style_class_name('notchfolk-camera-no-preview'))
            this.add_style_class_name('notchfolk-camera-no-preview');
        // The pill is cleared here, so what it was saying must be forgotten with it: a stall note left standing
        // would tell the next `_stallPreview` its cause is already up and hold `_update` back from saying the
        // daemon's words \u2014 a black page with no reason, which is the failure this says so much about.
        this._say('');
        this._clearStall();
        this._syncBarInset();
    }

    /** What the page has to say over the preview, or nothing: one line, in a
     * pill at the top, where it neither moves the shutter nor hides the
     * picture's middle. */
    _say(text) {
        if (this._hint.text !== text)
            this._hint.text = text;
        const shown = Boolean(text);
        if (this._hintPill.visible !== shown)
            this._hintPill.visible = shown;
    }

    /** The recording time, re-read once a second while it records. */
    _updateElapsed() {
        const state = this.daemon.state.camera;
        if (!state?.recording)
            return;
        const seconds = Math.max(0, Math.floor((Date.now() - state.recording_started) / 1000));
        this._timer.text = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
        this.later('tick', TICK_MS, () => this._updateElapsed());
    }

    /** The last capture's thumbnail and name, when it is a new one. */
    _updateCapture(last) {
        const path = last?.path ?? null;
        if (path === this._lastPath)
            return;
        this._lastPath = path;
        this._preview.style = '';
        this._preview.remove_style_class_name('thumbnail');
        this._preview.child = null;
        if (!path) {
            this._preview.child = new St.Icon({gicon: icon('notchfolk-camera-symbolic'),
                icon_size: iconSize(28)});
            return;
        }
        const uri = GLib.filename_to_uri(path, null);
        this._thumbnails.get(uri).then(shown => {
            if (this._destroyed || this._lastPath !== path || !shown)
                return;
            if (shown.image) {
                this._preview.add_style_class_name('thumbnail');
                this._preview.style = `background-image: url("${GLib.filename_to_uri(shown.image, null).replace(/"/g, '%22')}");`;
                this._preview.child = null;
            } else if (shown.gicon) {
                this._preview.child = new St.Icon({gicon: shown.gicon, icon_size: iconSize(28)});
            }
        });
    }
});
