// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// Camera1 owns capture. The page layers framing guides and controls over its live preview.

import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {VERTICAL, iconSize, onUiScale, px} from '../compat.js';
import {LARGE_PAGE_HEIGHT, PAGE_HEIGHT} from '../expanded.js';
import {Thumbnails} from '../thumbnails.js';
import {coverKey, icon, iconButton, label, soundOnClick} from '../widgets.js';
import {Page} from './page.js';

/** The last capture's thumbnail, in CSS pixels. */
const THUMB_SIZE = 42;
const PHOTO_DELAYS = [0, 3, 10];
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
        this._mode = 'photo';
        this._delayIndex = 0;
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

        this._liveActor.set_pivot_point(0.5, 0.5);

        this._grid = new St.Widget({layout_manager: new Clutter.BinLayout(),
            x_expand: true, y_expand: true});
        for (const vertical of [false, true]) {
            const orientation = vertical ? VERTICAL : {};
            const lines = new St.BoxLayout({...orientation, x_expand: true, y_expand: true});
            for (let i = 0; i < 3; i += 1) {
                if (i > 0) {
                    lines.add_child(new St.Widget({style_class: vertical
                        ? 'notchfolk-camera-guide-horizontal' : 'notchfolk-camera-guide-vertical'}));
                }
                lines.add_child(new St.Widget({x_expand: !vertical, y_expand: vertical}));
            }
            this._grid.add_child(lines);
        }
        layout.add_child(this._grid);

        const header = this._header = new St.BoxLayout({style_class: 'notchfolk-camera-header',
            x_expand: true, y_expand: true, y_align: Clutter.ActorAlign.START});
        this._readout = label('Starting preview…', 'notchfolk-camera-pill notchfolk-camera-readout');
        header.add_child(this._readout);
        header.add_child(new St.Bin({x_expand: true}));
        const grid = this._gridToggle = iconButton('view-grid-symbolic',
            'notchfolk-camera-pill notchfolk-camera-round', () => (this._grid.visible = grid.checked),
            {size: 15, accessibleName: 'Composition grid'});
        grid.set({toggle_mode: true, checked: true});
        header.add_child(grid);
        this._ratio = label('', 'notchfolk-camera-pill', {visible: false});
        header.add_child(this._ratio);
        layout.add_child(header);

        const controls = this._controls = new St.BoxLayout({style_class: 'notchfolk-camera-controls',
            ...VERTICAL, x_expand: true, y_expand: true, y_align: Clutter.ActorAlign.END});
        const zoom = new St.BoxLayout({style_class: 'notchfolk-camera-pill notchfolk-camera-zoom',
            x_align: Clutter.ActorAlign.CENTER});
        zoom.add_child(label('Preview zoom', 'notchfolk-camera-zoom-label'));
        const zoomButtons = [1, 1.5, 2].map(magnification => {
            const button = new St.Button({label: `${magnification}×`, can_focus: true,
                style_class: 'notchfolk-camera-choice', checked: magnification === 1,
                accessible_name: `Preview zoom ${magnification}×`});
            soundOnClick(button, () => {
                for (const choice of zoomButtons)
                    choice.checked = choice === button;
                this._zoom = magnification;
                this._applyPreviewTransform();
            });
            zoom.add_child(button);
            return button;
        });
        this._zoom = 1;
        controls.add_child(zoom);

        const deck = new St.BoxLayout({style_class: 'notchfolk-camera-deck', ...VERTICAL});
        const modes = new St.BoxLayout({x_align: Clutter.ActorAlign.CENTER});
        this._modes = new Map();
        for (const [mode, name] of [['video', 'Video'], ['photo', 'Photo']]) {
            const button = new St.Button({label: name, can_focus: true,
                style_class: 'notchfolk-camera-choice notchfolk-camera-mode'});
            soundOnClick(button, () => {
                this._mode = mode;
                this._cancelCountdown();
                this._syncActions();
            });
            this._modes.set(mode, button);
            modes.add_child(button);
        }
        deck.add_child(modes);

        const row = new St.Widget({layout_manager: new Clutter.BinLayout()});
        this._thumb = new St.Button({style_class: 'notchfolk-camera-thumb', reactive: false,
            x_expand: true, x_align: Clutter.ActorAlign.START, y_align: Clutter.ActorAlign.CENTER,
            accessible_name: 'Open the last capture'});
        this._preview = new St.Bin({style_class: 'notchfolk-camera-thumbnail',
            child: new St.Icon({gicon: icon('notchfolk-image'), icon_size: iconSize(20)})});
        onUiScale(this._preview, scale => this._preview.set_size(THUMB_SIZE * scale, THUMB_SIZE * scale));
        this._thumb.child = this._preview;
        this._thumb.connect('clicked', () => this._openLast());
        row.add_child(this._thumb);

        const actions = new St.BoxLayout({style_class: 'notchfolk-camera-actions',
            x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER});
        this._mirror = iconButton('object-flip-horizontal-symbolic',
            'notchfolk-camera-pill notchfolk-camera-round', () => this._applyPreviewTransform(),
            {size: 15, accessibleName: 'Mirror preview'});
        this._mirror.toggle_mode = true;
        actions.add_child(this._mirror);
        this._shutter = new St.Button({style_class: 'notchfolk-camera-shutter', can_focus: true,
            y_align: Clutter.ActorAlign.CENTER});
        this._shutter.child = new St.Widget({style_class: 'notchfolk-camera-shutter-disc'});
        soundOnClick(this._shutter, () => this._activateShutter(), 'click');
        actions.add_child(this._shutter);
        this._record = iconButton('notchfolk-record-symbolic',
            'notchfolk-camera-pill notchfolk-camera-round notchfolk-camera-record',
            () => this._toggleRecording(), {size: 16, accessibleName: 'Record a video'});
        actions.add_child(this._record);
        row.add_child(actions);

        this._delay = new St.Button({style_class: 'notchfolk-camera-pill notchfolk-camera-delay',
            x_expand: true, x_align: Clutter.ActorAlign.END, y_align: Clutter.ActorAlign.CENTER,
            can_focus: true});
        const delayContent = new St.BoxLayout({style_class: 'notchfolk-camera-delay-content'});
        delayContent.add_child(new St.Icon({gicon: icon('notchfolk-timer-symbolic'), icon_size: iconSize(15)}));
        this._delayLabel = label('', 'notchfolk-camera-delay-label');
        delayContent.add_child(this._delayLabel);
        this._delay.child = delayContent;
        soundOnClick(this._delay, () => {
            this._delayIndex = (this._delayIndex + 1) % PHOTO_DELAYS.length;
            this._syncActions();
        });
        row.add_child(this._delay);
        deck.add_child(row);
        controls.add_child(deck);
        layout.add_child(controls);

        const feedback = new St.Bin({style_class: 'notchfolk-camera-feedback',
            x_expand: true, y_expand: true, y_align: Clutter.ActorAlign.START});
        this._hint = label('', 'notchfolk-camera-pill notchfolk-camera-hint', {visible: false});
        this._hint.clutter_text.line_wrap = true;
        feedback.child = this._hint;
        layout.add_child(feedback);

        this._time = new St.BoxLayout({style_class: 'notchfolk-camera-pill notchfolk-camera-time',
            x_align: Clutter.ActorAlign.CENTER, y_expand: true, y_align: Clutter.ActorAlign.START,
            visible: false});
        this._time.add_child(new St.Widget({style_class: 'notchfolk-camera-dot', y_align: Clutter.ActorAlign.CENTER}));
        this._timer = label('', 'notchfolk-camera-timer');
        this._time.add_child(this._timer);
        const recordingHeader = new St.BoxLayout({style_class: 'notchfolk-camera-recording-header',
            x_align: Clutter.ActorAlign.CENTER, y_expand: true, y_align: Clutter.ActorAlign.START});
        recordingHeader.add_child(this._time);
        layout.add_child(recordingHeader);

        this._countdown = label('', 'notchfolk-camera-pill notchfolk-camera-countdown',
            {x_align: Clutter.ActorAlign.CENTER, visible: false});
        layout.add_child(this._countdown);

        this._statusPill = new St.BoxLayout({style_class: 'notchfolk-camera-status-card', ...VERTICAL,
            x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER, visible: false});
        this._statusPill.add_child(new St.Icon({gicon: icon('notchfolk-camera-symbolic'), icon_size: iconSize(28),
            style_class: 'notchfolk-camera-status-icon', x_align: Clutter.ActorAlign.CENTER}));
        this._status = label('', 'notchfolk-camera-status');
        this._status.clutter_text.line_wrap = true;
        this._statusPill.add_child(this._status);
        this._retry = new St.Button({style_class: 'notchfolk-camera-pill', label: 'Retry camera',
            can_focus: true, x_align: Clutter.ActorAlign.CENTER});
        soundOnClick(this._retry, () => {
            this.cancel('retry');
            this._retryPending = false;
            this._retries = 0;
            this._startPreview({again: true});
        });
        this._statusPill.add_child(this._retry);
        layout.add_child(this._statusPill);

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
        this._cancelCountdown();
        this.cancel('preview');
        this.cancel('retry');
        this._retryPending = false;
        this._path = null;
        this._previewKey = null;
        this._readout.text = 'Starting preview…';
        this._ratio.hide();
        this._lastError = null;
        this._readError = null;
        this._darkFrames = 0;
        this._darkSaid = false;
        this.daemon.attempt('camera', 'StopPreview');
    }

    get preferredWidth() {
        return px(this.pageHeight * 2);
    }

    /** The preview is the page, at both island sizes. */
    onPageHeight(height) {
        // The preview is the page (see `CAMERA_EXTRA`). The setter calls back here with the grown height, which
        // the guard passes, so the two base heights are the only ones that grow.
        if (height === PAGE_HEIGHT || height === LARGE_PAGE_HEIGHT)
            this.pageHeight = height + CAMERA_EXTRA;
    }

    _applyPreviewTransform() {
        this._liveActor.set_scale(this._mirror.checked ? -this._zoom : this._zoom, this._zoom);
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
        if (state?.preview || state?.recording) {
            this._tickPreview();
            return;
        }
        this._previewStarting = true;
        this._retry.reactive = this._retry.can_focus = false;
        const {result, error, unknownMethod} = await this.daemon.attempt('camera', 'StartPreview');
        this._previewStarting = false;
        if (this._destroyed)
            return;
        this._retry.reactive = this._retry.can_focus = true;
        if (!this.active)
            return;
        if (error || unknownMethod) {
            // Kept, not just said: a preview that never starts keeps stalling, and the tick that says so must not
            // overwrite the daemon's own refusal with its own guess.
            this._lastError = error ?? 'Restart notchfolkd to use the camera';
            if (this._statusPill.visible)
                this._status.text = this._lastError;
            else
                this._say(this._lastError);
            this._retryPreview();
            return;
        }
        if (!result) {
            // The call never reached the daemon (no proxy, or the method is
            // not on it): say so, instead of a black preview with no reason.
            if (this._statusPill.visible)
                this._status.text = 'The preview could not be started';
            else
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
        if (this._path) {
            this._showPreview();
            this._syncActions();
        }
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
                    this._updateReadout();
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

    _updateReadout() {
        const width = this._frameWidth;
        const height = this._frameHeight;
        const readout = `Preview · ${width} × ${height}`;
        if (this._readout.text === readout)
            return;
        this._readout.text = readout;
        const ratio = [[4, 3], [16, 9], [3, 2], [1, 1]].find(([x, y]) => width * y === height * x);
        this._ratio.visible = Boolean(ratio);
        if (ratio)
            this._ratio.text = `Source ${ratio.join(':')}`;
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

    _activateShutter() {
        if (this._busy)
            return;
        if (this.daemon.state.camera?.recording || this._mode === 'video') {
            this._toggleRecording();
        } else if (this._countdown.visible) {
            this._cancelCountdown();
            this._syncActions();
        } else {
            this._countDown(PHOTO_DELAYS[this._delayIndex]);
        }
    }

    _countDown(seconds) {
        if (seconds === 0) {
            this._countdown.hide();
            this._capture('CapturePhoto');
            return;
        }
        this._countdown.text = String(seconds);
        this._countdown.show();
        this._syncActions();
        this.later('countdown', TICK_MS, () => this._countDown(seconds - 1));
    }

    _cancelCountdown() {
        this.cancel('countdown');
        this._countdown.hide();
    }

    _toggleRecording() {
        this._cancelCountdown();
        this._capture(this.daemon.state.camera?.recording ? 'StopRecording' : 'StartRecording');
    }

    async _capture(method) {
        if (this._busy)
            return;
        this._busy = true;
        this._syncActions();
        const {error, unknownMethod} = await this.daemon.attempt('camera', method);
        if (this._destroyed)
            return;
        this._busy = false;
        this._syncActions();
        if (error || unknownMethod)
            this._say(error ?? 'Restart notchfolkd to use the camera');
    }

    _syncActions() {
        const recording = Boolean(this.daemon.state.camera?.recording);
        const video = recording || this._mode === 'video';
        const counting = this._countdown.visible;
        for (const [mode, button] of this._modes) {
            button.checked = mode === (video ? 'video' : 'photo');
            button.reactive = button.can_focus = !recording && !this._busy;
        }
        this._shutter.reactive = !this._busy;
        this._shutter.accessible_name = recording ? 'Stop recording' : video ? 'Start recording'
            : counting ? 'Cancel photo timer' : 'Take a photo';
        for (const [name, active] of [['recording', recording], ['video', video], ['counting', counting]]) {
            if (active)
                this._shutter.add_style_class_name(name);
            else
                this._shutter.remove_style_class_name(name);
        }
        this._record.opacity = video ? 0 : 255;
        this._record.reactive = this._record.can_focus = !video && !this._busy;
        const delay = PHOTO_DELAYS[this._delayIndex];
        this._delayLabel.text = delay ? `${delay} s` : 'Off';
        this._delay.accessible_name = delay ? `Photo timer, ${delay} seconds` : 'Photo timer, off';
        const canSetDelay = !video && !this._busy && !counting;
        this._delay.reactive = this._delay.can_focus = canSetDelay;
        this._delay.opacity = canSetDelay ? 255 : 150;
        this._time.visible = recording;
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
            this._showMessage('Connecting to the camera…', false);
            return;
        }
        if (!state.available) {
            this.cancel('tick');
            this.cancel('preview');
            this._showMessage(state.error ?? 'No camera on this computer');
            this._retryPreview();
            return;
        }
        this._showPreview();
        const recording = Boolean(state.recording);
        if (recording)
            this._cancelCountdown();
        this._syncActions();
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

    _showPreview() {
        this._liveBin.visible = true;
        this._header.visible = true;
        this._grid.visible = this._gridToggle.checked;
        this._controls.visible = true;
        this._statusPill.visible = false;
    }

    _showMessage(text, retry = true) {
        this._cancelCountdown();
        this._liveBin.visible = false;
        this._header.visible = false;
        this._grid.visible = false;
        this._controls.visible = false;
        this._time.visible = false;
        this._statusPill.visible = true;
        this._status.text = text;
        this._retry.visible = retry;
        this._previewKey = null;
        this._readout.text = 'Starting preview…';
        this._ratio.hide();
        this._say('');
        this._clearStall();
    }

    /** What the page has to say over the preview, or nothing: one line, in a
     * pill at the top, where it neither moves the shutter nor hides the
     * picture's middle. */
    _say(text) {
        if (this._hint.text !== text)
            this._hint.text = text;
        this._hint.visible = Boolean(text);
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
        this._thumb.reactive = this._thumb.can_focus = Boolean(path);
        this._preview.style = '';
        this._preview.child = new St.Icon({gicon: icon(path ? 'notchfolk-camera-symbolic' : 'notchfolk-image'),
            icon_size: iconSize(20)});
        if (!path)
            return;
        const uri = GLib.filename_to_uri(path, null);
        this._thumbnails.get(uri).then(shown => {
            if (this._destroyed || this._lastPath !== path || !shown)
                return;
            if (shown.image) {
                this._preview.style = `background-image: url("${GLib.filename_to_uri(shown.image, null).replace(/"/g, '%22')}");`;
                this._preview.child = null;
            } else if (shown.gicon) {
                this._preview.child = new St.Icon({gicon: shown.gicon, icon_size: iconSize(20)});
            }
        });
    }
});
