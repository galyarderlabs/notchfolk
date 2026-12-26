// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The resting island: live statuses spread either side of the clock and the rest date, which flank
// the assistant's attentive face so it stays centred. Disabled pages do not leave their status behind.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {paletteFor} from './bot.js';
import {BotIcon} from './botIcon.js';
import {capsuleActivities, fitSigns, statusPageAt} from './barRules.js';
import * as Cava from './cava.js';
import {listener} from './cavaCore.js';
import {clockDateVisible} from './clockDate.js';
import {iconSize, onUiScale, px, uiScale} from './compat.js';
import * as Format from './format.js';
import * as Playback from './playback.js';
import * as Theme from './theme.js';
import {leftOf, timerColor as phaseColor} from './timerRules.js';
import {metricFresh} from './vitalsConfig.js';
import {metricAvailable} from './vitalsScale.js';
import {watchClock} from './wallClock.js';
import {Art, Bars, PrivacyDots, RecordingDot, Ring, icon, restsAt, label, soundOnClick} from './widgets.js';

/** The assistant at rest, in the centre. */
const ASSISTANT_SIZE = 26;

/** Icon and assistant sizes, in CSS pixels. */
const SIZES = {
    hanging: {center: 34, ring: 20, bars: 16, moon: 14, call: 15, phone: 16, music: 24},
    inBar: {center: 30, ring: 18, bars: 14, moon: 13, call: 14, phone: 14, music: 20},
};
/** The body used until the controller has shaped the island, in CSS px. A split capsule is as wide as the pill is
 * tall, so this is its width too (see `_capsuleRound`). */
const PILL_BODY = {hanging: 32, inBar: 28};
const ART_RADIUS = 4;
const SIGN_LEAST = 12;

/** Fits NotchFolk's signs through the shared bar rule without taking over upstream's compact layout. NotchFolk has
 * separate cover, ring, bars, phone and assistant-button sizes, rather than upstream's `art`/`bot` capsule schema.
 * The shared rule supplies the cover, ring, bars and icon parity. NotchFolk's local-only button, phone and assistant
 * sizes keep their proportions, and stay exactly as they were when the cover needs no shrink. */
function fitLocalSigns(size, body, scale) {
    const fitted = fitSigns({
        art: size.music,
        artRadius: ART_RADIUS,
        moon: size.moon,
        call: size.call,
        bot: ASSISTANT_SIZE,
    }, body, scale);
    const share = fitted.art / size.music;
    const same = share === 1;
    const scaled = value => Math.max(SIGN_LEAST, Math.round(value * share * 2) / 2);
    return {
        ...size,
        center: same ? size.center : scaled(size.center),
        ring: fitted.ring,
        bars: fitted.bars,
        moon: fitted.moon,
        call: fitted.call,
        phone: same ? size.phone : scaled(size.phone),
        music: fitted.art,
        artRadius: fitted.artRadius,
        assistant: same ? ASSISTANT_SIZE : Math.max(SIGN_LEAST, fitted.bot),
    };
}
/** The pointer still for this long no longer holds the eyes (as voice.js's POINTER_REST_S). */
const POINTER_REST_MS = 2500;
/** How often the resting face reads the pointer: often enough to follow it, rarely enough to cost nothing. */
const POINTER_POLL_MS = 33;
/** The live statuses Settings can take off the closed island (`compact-<kind>`); the recording dot and the
 * service-down warning always show, whatever the switches say. */
const COMPACT_STATUSES = ['timer', 'calls', 'notifications', 'phone', 'router', 'privacy'];
/** The music bars' opacity while the song is paused. */
const PAUSED_OPACITY = 110;
/** How much narrower than the last line a karaoke line may make the island, in CSS px. */
const KARAOKE_SHRINK_SLACK = 48;
/** The song's title and artist in the clock's and the date's places are cut short past this many CSS px. */
const SONG_TITLE_MAX = 200;
/** How often the karaoke looks again while no next line is timed (a pause, or a song's end). */
const KARAOKE_IDLE_MS = 1000;
/** How often the focus ring is redrawn; it moves too slowly to need more. */
const RING_REFRESH_S = 5;
/** The focus timer's colour on the look currently behind it. */
export function timerColor(phase) {
    return phaseColor(phase, Theme.translucent());
}


/** The closed island's contents; emits `width-changed` when it needs another width. */
export const CompactView = GObject.registerClass({
    Signals: {'width-changed': {}, 'assistant-requested': {}, 'assistant-hovered': {}},
}, class CompactView extends St.Widget {
    /** `privacy` and `call` are the shell's recording and call watchers. */
    _init(daemon, settings, privacy, call) {
        super._init({
            style_class: 'notchfolk-compact',
            layout_manager: new Clutter.BinLayout(),
        });
        this._daemon = daemon;
        this._settings = settings;
        this._privacy = privacy;
        this._call = call;
        this._idle = false;
        this._inBar = false;
        /** In a pill (Settings → Shape): its ends as round as half its height (see `_fit`). */
        this._pill = false;
        this._pillHeight = 0;
        /** Split pills (Settings): a second and third activity each take a round capsule beside the pill. */
        this._split = false;
        this._clockOnly = false;
        this._fitted = null;
        this._voiceEnabled = false;
        this._timeouts = {};
        this._assistantPointerTimeline = 0;
        this._widthChangedIdle = 0;

        const row = new St.BoxLayout({style_class: 'notchfolk-compact-row', x_expand: true, y_expand: true});
        this._row = row;
        this.add_child(row);
        // Two pads that hold the sides apart around the assistant: whatever the sides weigh, the pads'
        // widths balance them (see `preferredWidth`), so the assistant sits in the middle of the notch
        // whatever is on.
        this._rowPad = new St.Widget({x_expand: false});
        this._rowEndPad = new St.Widget({x_expand: false});

        this._left = new St.BoxLayout({style_class: 'notchfolk-compact-side notchfolk-compact-clock-side', x_expand: false,
            y_align: Clutter.ActorAlign.CENTER});
        this._clock = label('', 'notchfolk-compact-clock');
        this._moon = new St.Icon({gicon: icon('notchfolk-bell-off'), icon_size: iconSize(14), style_class: 'notchfolk-dnd-moon', y_align: Clutter.ActorAlign.CENTER, visible: false});
        this._clockBox = new St.BoxLayout({style_class: 'notchfolk-compact-clock-box', x_align: Clutter.ActorAlign.START, y_align: Clutter.ActorAlign.CENTER});
        this._clockBox.add_child(this._moon);
        this._clockBox.add_child(this._clock);

        this._restDate = label('', 'notchfolk-compact-rest-date', {y_align: Clutter.ActorAlign.CENTER});

        this._timerIcon = new St.Icon({gicon: icon('notchfolk-timer'), icon_size: iconSize(10), y_align: Clutter.ActorAlign.CENTER});
        this._ring = new Ring({size: 20, lineWidth: 3, trackOpacity: 0.34, child: this._timerIcon});
        this._recordingDot = new RecordingDot();
        this._recordingTime = label('', 'notchfolk-compact-status-time notchfolk-compact-recording-time');
        this._callIcon = new St.Icon({gicon: icon('notchfolk-phone-symbolic'), icon_size: iconSize(15), style_class: 'notchfolk-call-icon', y_align: Clutter.ActorAlign.CENTER});
        this._callTime = label('', 'notchfolk-compact-status-time notchfolk-compact-call-time');
        this._micOff = new St.Icon({gicon: icon('notchfolk-mic-off-symbolic'), icon_size: iconSize(15), style_class: 'notchfolk-call-muted', y_align: Clutter.ActorAlign.CENTER});
        this._timerTime = label('', 'notchfolk-compact-status-time');
        this._serviceDown = new St.Icon({gicon: icon('dialog-warning-symbolic'), icon_size: iconSize(15), style_class: 'notchfolk-compact-warning', y_align: Clutter.ActorAlign.CENTER});
        this._notificationIcon = new St.Icon({gicon: icon('notchfolk-bell'), icon_size: iconSize(15), y_align: Clutter.ActorAlign.CENTER});
        this._notificationCount = label('', 'notchfolk-compact-notification-count');
        this._bars = new Bars({height: 16});
        // Split pills' own signs for a second and third activity in a round capsule beside the pill (see `_refresh`
        // and `_putIn`): the timer's ring, a song's cover (the ring's size, round), a call's green phone. A recording
        // leads whenever it is on, so it never needs a capsule of its own.
        this._secondRing = new Ring({size: SIZES.hanging.ring, lineWidth: 3, trackOpacity: 0.34});
        this._secondArt = new Art({size: SIZES.hanging.ring, radius: SIZES.hanging.ring / 2});
        this._secondPhone = new St.Icon({gicon: icon('notchfolk-phone-symbolic'), icon_size: iconSize(SIZES.hanging.call),
            style_class: 'notchfolk-call-icon'});
        this._thirdRing = new Ring({size: SIZES.hanging.ring, lineWidth: 3, trackOpacity: 0.34});
        this._thirdArt = new Art({size: SIZES.hanging.ring, radius: SIZES.hanging.ring / 2});
        for (const sign of [this._secondRing, this._secondArt, this._secondPhone, this._thirdRing, this._thirdArt])
            sign.set({x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER});
        // A call in a split capsule keeps its mute state on the main body's right end, as upstream's mic-off sign
        // does: the chip that carried `_micOff` has left the sides (see `_refresh`).
        this._splitMicOff = new St.Icon({gicon: icon('notchfolk-mic-off-symbolic'), icon_size: iconSize(SIZES.hanging.call),
            style_class: 'notchfolk-call-muted', visible: false, y_align: Clutter.ActorAlign.CENTER});

        this._recordingStatus = new St.BoxLayout({style_class: 'notchfolk-compact-status-item', y_align: Clutter.ActorAlign.CENTER});
        this._recordingStatus.add_child(this._recordingDot);
        this._recordingStatus.add_child(this._recordingTime);
        this._callStatus = new St.BoxLayout({style_class: 'notchfolk-compact-status-item notchfolk-compact-call-status', y_align: Clutter.ActorAlign.CENTER});
        this._callStatus.add_child(this._callIcon);
        this._callStatus.add_child(this._callTime);
        this._callStatus.add_child(this._micOff);
        this._timerStatus = new St.BoxLayout({style_class: 'notchfolk-compact-status-item', y_align: Clutter.ActorAlign.CENTER});
        this._timerStatus.add_child(this._ring);
        this._timerStatus.add_child(this._timerTime);
        this._musicArt = new Art({size: SIZES.hanging.music, radius: 4});
        // The song's two signs live in opposite corners, as the island's own music page splits them:
        // the cover at the notch's left edge, the dancing bars at its right edge.
        // The vitals' own small number beside the wave (Settings: none, temperature, or CPU).
        this._vitalLabel = label('', 'notchfolk-compact-vital', {visible: false});
        this._musicStatus = new St.BoxLayout({style_class: 'notchfolk-compact-status-item', y_align: Clutter.ActorAlign.CENTER});
        this._musicStatus.add_child(this._bars);
        this._notificationStatus = new St.BoxLayout({style_class: 'notchfolk-compact-status-item', y_align: Clutter.ActorAlign.CENTER});
        this._notificationStatus.add_child(this._notificationIcon);
        this._notificationStatus.add_child(this._notificationCount);
        // The first connected GSConnect device's battery, as a phone chip beside the weather.
        this._phoneIcon = new St.Icon({gicon: icon('notchfolk-phone-symbolic'), icon_size: iconSize(16),
            y_align: Clutter.ActorAlign.CENTER});
        this._phoneBattery = label('', 'notchfolk-compact-status-time');
        this._phoneStatus = new St.BoxLayout({style_class: 'notchfolk-compact-status-item', y_align: Clutter.ActorAlign.CENTER,
            visible: false});
        this._phoneStatus.add_child(this._phoneIcon);
        this._phoneStatus.add_child(this._phoneBattery);
        // The Router chip: the gateway's requests in the period, its cost estimate and the busiest
        // model, with a dot for its health (green connected, grey offline, red unauthorized).
        this._routerDot = new St.Widget({style_class: 'notchfolk-router-dot', y_align: Clutter.ActorAlign.CENTER});
        this._routerText = label('', 'notchfolk-compact-status-time');
        this._routerStatus = new St.BoxLayout({style_class: 'notchfolk-compact-status-item', y_align: Clutter.ActorAlign.CENTER,
            visible: false});
        this._routerStatus.add_child(this._routerDot);
        this._routerStatus.add_child(this._routerText);

        this._assistant = new BotIcon(ASSISTANT_SIZE, this._botLook());
        this._assistant.y_align = Clutter.ActorAlign.CENTER;
        // The karaoke line: the sung line in the assistant's centre while it plays, and the
        // assistant's own click - nothing the mode shows costs the assistant its home.
        this._karaokeText = label('', 'notchfolk-compact-karaoke');
        this._karaokeText.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
        this._karaokeButton = new St.Button({style_class: 'notchfolk-compact-karaoke-button', child: this._karaokeText,
            can_focus: true, visible: false, accessible_name: 'The line being sung',
            x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER});
        this._assistantButton = new St.Button({style_class: 'notchfolk-compact-assistant-button', child: this._assistant,
            can_focus: true, track_hover: true, accessible_name: 'AI assistant', y_align: Clutter.ActorAlign.CENTER});
        soundOnClick(this._assistantButton, () => {
            this._cancel('assistant-hover');
            this.emit('assistant-requested');
        });
        soundOnClick(this._karaokeButton, () => {
            this._cancel('assistant-hover');
            this.emit('assistant-requested');
        });
        this._assistantButton.connect('motion-event', () => {
            const [x, y] = global.get_pointer();
            this._assistant.lookAtPointer(x, y);
            return Clutter.EVENT_PROPAGATE;
        });
        this._assistantButton.connect('notify::hover', () => {
            if (this._assistantButton.hover) {
                const [x, y] = global.get_pointer();
                this._assistant.lookAtPointer(x, y);
                this._scheduleAssistantHover();
            } else {
                this._cancel('assistant-hover');
            }
        });
        this._openOnChanged = settings.connect('changed::open-on', () => this._scheduleAssistantHover());
        this._botLookChanged = ['bot-shape', 'bot-color', 'bot-glow'].map(key =>
            settings.connect(`changed::${key}`, () => (this._assistant.look = this._botLook())));
        this._statusItems = [this._serviceDown, this._timerStatus, this._recordingStatus,
            this._callStatus, this._notificationStatus, this._phoneStatus,
            this._routerStatus];
        this._leftStatuses = new St.BoxLayout({style_class: 'notchfolk-compact-status',
            y_align: Clutter.ActorAlign.CENTER});
        this._rightStatuses = new St.BoxLayout({style_class: 'notchfolk-compact-status',
            y_align: Clutter.ActorAlign.CENTER});
        for (const item of this._statusItems)
            this._leftStatuses.add_child(item);
        // The song's two signs live in opposite corners, as the island's own music page splits them:
        // the cover at the notch's left edge, the dancing bars at its right edge.
        this._left.add_child(this._musicArt);
        this._left.add_child(this._leftStatuses);
        this._left.add_child(this._clockBox);
        this._privacyDots = new PrivacyDots();
        this._right = new St.BoxLayout({style_class: 'notchfolk-compact-side notchfolk-compact-status', x_expand: false, y_align: Clutter.ActorAlign.CENTER});
        this._right.add_child(this._restDate);
        this._right.add_child(this._rightStatuses);
        this._right.add_child(this._privacyDots);
        this._right.add_child(this._vitalLabel);
        this._right.add_child(this._musicStatus);
        // The right end of the main body, before the split capsules: a capsuled call's mute state (see `_refresh`).
        this._right.add_child(this._splitMicOff);
        // The clock and the date sit beside the assistant and never move; the live statuses are
        // spread across the two sides by width, so the assistant stays in the notch's middle.



        row.add_child(this._rowPad);
        row.add_child(this._left);
        row.add_child(this._assistantButton);
        row.add_child(this._karaokeButton);
        row.add_child(this._right);
        row.add_child(this._rowEndPad);
        // Split pills' capsules after the row's end: one container as wide as the capsules take, each sign held at
        // its round capsule's middle by hand (see `_placeCapsules`). The capsules themselves are drawn by the
        // island's shape shader (island.js `outlineBody`), not by any widget here.
        this._splitCapsules = new St.Widget({visible: false, x_expand: false, y_align: Clutter.ActorAlign.CENTER,
            layout_manager: new Clutter.FixedLayout()});
        row.add_child(this._splitCapsules);
        this._secondary = new St.Widget({visible: false, layout_manager: new Clutter.BinLayout()});
        this._splitCapsules.add_child(this._secondary);
        this._tertiary = new St.Widget({visible: false, layout_manager: new Clutter.BinLayout()});
        this._splitCapsules.add_child(this._tertiary);

        this._daemonChanged = daemon.connect('changed', (_daemon, key) => {
            if (['nowPlaying', 'pomodoro', 'system', 'router', 'share', 'lyrics', 'vitals'].includes(key))
                this._refresh();
        });
        this._settingsChanged = settings.connect('changed::privacy-indicators', () => this._refresh());
        this._vitalChanged = settings.connect('changed::vitals-closed-island', () => this._refresh());
        // Which live statuses the closed island shows (Settings → Island): off, the status leaves the
        // sides; the recording dot and the service-down warning stay whatever the switches say.
        this._compactChanged = COMPACT_STATUSES.map(kind =>
            settings.connect(`changed::compact-${kind}`, () => this._refresh()));
        this._karaokeChanged = settings.connect('changed::compact-karaoke', () => this._refresh());
        this._songTitleChanged = settings.connect('changed::compact-song-title', () => this._refresh());
        this._clockDateChanged = settings.connect('changed::clock-date', () => {
            this._tickClock();
            this._refresh();
        });
        this._followsMusic = false;
        const heard = listener();
        this._onLevels = levels => {
            if (!this._destroyed)
                this._bars.levels = heard(levels, GLib.get_monotonic_time() / 1000);
        };
        this._barsChanged = settings.connect('changed::bars-follow-music', () => this._syncBars());
        this._bars.connect('notify::mapped', () => this._syncBars());
        /** Whether the song's title and artist hold the clock's and the date's places (see `_refresh`). */
        this._showsSong = false;
        this._songShown = false;
        /** Whether the clock and its date are kept clear (Settings → Clock in the island off), and whether they are
         * faded out as they last were (see `clockAway`). */
        this._clockAway = false;
        this._clockFaded = false;
        this._dnd = false;
        this._pagesChanged = settings.connect('changed::hidden-pages', () => this._refresh());
        this._privacyChanged = privacy.connect('changed', () => this._refresh());
        this._callChanged = call.connect('changed', () => this._refresh());
        this.connect('notify::mapped', () => {
            this._assistant.alive = this.mapped && !this._idle;
            if (this.mapped && !this._idle)
                this._startAssistantPointerTracking();
            else
                this._stopAssistantPointerTracking();
            this._syncBars();
            this._tickRecording();
            this._tickTimer();
            this._refreshRing();
            if (this.mapped)
                this._refresh();
        });
        this._tickClock();
        this._stopClock = watchClock(() => this._tickClock());
        this._refresh();
        // Another scale: the signs sized for it first (their own updates may come after this one), then measured.
        onUiScale(this, () => {
            this._sizeSigns();
            this._refresh();
        }, {now: false});
        this.connect('destroy', () => this._onDestroy());
    }

    /** The theme changed (the island asks, see its `refreshTheme`): the timer's colours follow it. */
    syncTheme() {
        this._refresh();
    }

    /** The clock and its date kept clear, their room kept, with Settings' Clock in the island off (#62): the island
     * as wide as ever, with nothing in it but what comes and goes. One label each here, not upstream's split time
     * and AM/PM labels; the open island's header keeps its clock. */
    set clockAway(away) {
        if (away === Boolean(this._clockAway))
            return;
        this._clockAway = away;
        this._syncClockOpacity(true);
        this._syncDnd();
    }

    /** The clock and its date faded out or in, their room kept either way: out while the clock is away and they show
     * the time, never while they show the song's title and artist, that being its own switch (see `_syncSongTexts`). */
    _syncClockOpacity(animate = false) {
        const faded = Boolean(this._clockAway && !this._showsSong);
        if (faded === this._clockFaded)
            return;
        this._clockFaded = faded;
        const opacity = faded ? 0 : 255;
        for (const time of [this._clock, this._restDate]) {
            time.remove_transition('opacity');
            if (animate && this.mapped && St.Settings.get().enable_animations)
                time.ease({opacity, duration: 200, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
            else
                time.opacity = opacity;
        }
    }

    /** The island's natural width: the sides take only what they show, so the assistant stays centred
     * and no dead stretch opens inside either side. */
    get preferredWidth() {
        const size = this._sizes;
        // Gaps match `.notchfolk-compact-clock-side` and `.notchfolk-compact-status`.
        const gap = px(this._inBar ? 10 : 12);
        // The side's own spacing lays its children out: one gap between each pair of them, so a side
        // measures as the sum of what is on plus a gap per pair.
        const leftItems = [this._musicArt, this._leftStatuses, this._clockBox].filter(item => item.visible);
        const leftWidth = leftItems.reduce((total, item) => total + item.get_preferred_width(-1)[1], 0) +
            gap * Math.max(0, leftItems.length - 1);
        // The bars sit in the right corner, the cover's opposite, past the privacy dots.
        const rightItems = [this._restDate, this._rightStatuses, this._privacyDots, this._vitalLabel,
            this._musicStatus, this._splitMicOff].filter(item => item.visible);
        const rightWidth = rightItems.reduce((total, item) => total + item.get_preferred_width(-1)[1], 0) +
            gap * Math.max(0, rightItems.length - 1);
        const clockOnly = !this._clockAway && !this._showsSong && !this._karaokeActive && !this.splitWidth &&
            leftItems.length === 1 && leftItems[0] === this._clockBox && rightItems.every(item => item === this._restDate);
        if (clockOnly !== this._clockOnly) {
            this._clockOnly = clockOnly;
            if (clockOnly)
                this._row.add_style_class_name('notchfolk-compact-clock-only');
            else
                this._row.remove_style_class_name('notchfolk-compact-clock-only');
        }
        const outerGap = px(clockOnly ? 4 : 12);
        // The karaoke line takes exactly the width of the line being sung: the island narrows and
        // widens with each line, so the wave stays at the notch's right edge and the line shows
        // whole. The button is measured, not its label: its own padding is part of the row's slot.
        // Only a line wider than the screen has room for is cut; the cover and the wave keep their corners.
        const sides = leftWidth + rightWidth + 4 * outerGap + Math.abs(leftWidth - rightWidth);
        const room = this._screenWidth ? this._screenWidth - sides - 2 * px(24) : Infinity;
        // The island's width follows the line, within a band: a line much shorter than the last one
        // is drawn in the room the last one took, so the notch does not pump on every short line.
        // An empty current line leaves karaoke, restoring the normal layout instead.
        const lineWidth = this._karaokeButton.get_preferred_width(-1)[1];
        const floor = px(60);
        if (this._karaokeActive && lineWidth > floor) {
            const held = this._karaokeHeld ?? lineWidth;
            this._karaokeHeld = Math.max(lineWidth, Math.min(held, lineWidth + px(KARAOKE_SHRINK_SLACK)));
        }
        const centre = this._karaokeActive
            ? Math.min(Math.max(this._karaokeHeld ?? lineWidth, floor), Math.max(floor, room))
            : px(size.center);
        // The sides take their natural width. Their imbalance keeps the assistant (or the karaoke
        // line) in the notch's middle; split evenly between the two end pads, it also leaves both
        // ends of the notch as full as each other instead of one dead wing — the pads weigh the
        // same on both sides, so whatever is in the centre stays centred.
        const imbalance = Math.abs(leftWidth - rightWidth);
        this._rowPad.width = Math.ceil(imbalance / 2);
        this._rowEndPad.width = imbalance - this._rowPad.width;
        // No row padding anymore: the cover and the bars sit at the notch's ends, and only the pads
        // that balance the sides sit between them and the edge. The row's four gaps: pad, side,
        // centre, side, pad.
        // Split pills: the capsules' container after the row's end takes its width and one more of the row's gaps.
        const extra = this.splitWidth ? this.splitWidth + px(12) : 0;
        return Math.ceil(4 * outerGap + leftWidth + rightWidth +
            this._rowPad.width + this._rowEndPad.width + centre) + extra;
    }

    /** The display's width in stage pixels: the most a karaoke line may take. */
    set screenWidth(width) {
        this._screenWidth = width;
    }

    /**
     * Splits the live statuses across the two sides by width, so both carry about the same and the
     * notch grows evenly. The clock and the moon count towards the left, the date and the privacy
     * dots towards the right, before any status is placed: the right side starts heavier, so the
     * statuses lean left and no dead stretch opens beside the clock. Each status in priority order
     * takes the placement that leaves the sides nearest level. Clock-side and date-side slots fill
     * outward from the clock and the date, so the clock and the date flank the assistant unmoved,
     * whatever is active.
     */
    _spreadStatuses(statuses) {
        // Gaps match `.notchfolk-compact-status` (see `preferredWidth`).
        const gap = px(this._inBar ? 10 : 12);
        const widths = statuses.map(item => item.get_preferred_width(-1)[1] + gap);
        // The signature covers which statuses are on and the widths of those statuses and the flanking
        // clock, date and privacy dots: any of them can bring the sides out of level, so any change
        // re-spreads. Widths measured before St has laid the last text change out are close enough to
        // keep the sides steady.
        const ids = statuses.map(item => this._statusItems.indexOf(item)).join(',');
        const flanks = [this._clockBox, this._restDate, this._privacyDots]
            .map(item => item.visible ? item.get_preferred_width(-1)[1] : 0).join(',');
        const signature = `${ids}:${widths.join(',')}:${flanks}`;
        if (signature === this._statusSignature)
            return;
        // A different set of chips on reshapes the spread; the same set only re-measuring
        // (a timer ticking) keeps whatever placement the last spread chose.
        if (ids !== this._statusIds)
            this._placedByForce = false;
        this._statusIds = ids;
        this._statusSignature = signature;

        let leftWidth = this._clockBox.get_preferred_width(-1)[1] + gap;
        let rightWidth = 0;
        for (const item of [this._restDate, this._privacyDots].filter(item => item.visible))
            rightWidth += item.get_preferred_width(-1)[1] + gap;
        const base = {left: leftWidth, right: rightWidth};
        const widest = widths.length ? Math.max(...widths) : 0;
        // Pass one: what is on keeps its side, and the new ones choose — widest first, onto the
        // lighter side. A status appearing does not reshuffle the ones already shown.
        const place = (keptSides) => {
            const left = [];
            const right = [];
            let {left: leftWidth, right: rightWidth} = base;
            for (const [index, item] of statuses.entries()) {
                // The bell always sits on the clock's side, with its count or without one: no
                // wandering with the sides' arithmetic. It is placed outright, never kept.
                const kept = keptSides && item !== this._notificationStatus &&
                    (this._leftStatuses.get_children().includes(item) ? left
                        : this._rightStatuses.get_children().includes(item) ? right : null);
                if (kept === left) {
                    left.push(item);
                    leftWidth += widths[index];
                } else if (kept === right) {
                    right.push(item);
                    rightWidth += widths[index];
                }
            }
            statuses.filter(item => !left.includes(item) && !right.includes(item))
                .map(item => [item, widths[statuses.indexOf(item)]])
                .sort((a, b) => b[1] - a[1])
                .forEach(([item, own]) => {
                    // The bell takes the clock's side, always; the level rule balances the
                    // other statuses around that fixed point.
                    const lighter = item === this._notificationStatus
                        ? left
                        : leftWidth <= rightWidth ? left : right;
                    lighter.push(item);
                    if (lighter === left)
                        leftWidth += own;
                    else
                        rightWidth += own;
                });
            return {left, right, leftWidth, rightWidth};
        };
        let {left, right, leftWidth: levelLeft, rightWidth: levelRight} = place(true);
        // Pass two: if keeping the sides ends far out of level (wider apart than the widest
        // status), every chip chooses again — otherwise the assistant would sit that far off the
        // notch's middle. Hysteresis: a placement the re-choose made is remembered; keeping it is
        // then judged against twice the widest status, so a ticking timer's changing width cannot
        // flip a chip back and forth across the first threshold.
        const apart = Math.abs(levelLeft - levelRight);
        if (apart > (this._placedByForce ? widest * 2 : widest)) {
            ({left, right} = place(false));
            this._placedByForce = true;
        }
        // Back to priority order, for the slots' fill order below.
        left.sort((a, b) => statuses.indexOf(a) - statuses.indexOf(b));
        right.sort((a, b) => statuses.indexOf(a) - statuses.indexOf(b));

        for (const item of this._statusItems) {
            item.visible = statuses.includes(item);
            const side = left.includes(item) ? this._leftStatuses : this._rightStatuses;
            if (item.get_parent() === side)
                continue;
            if (item.get_parent())
                item.get_parent().remove_child(item);
            side.add_child(item);
        }
        // The outermost slot fills first, then inward, on both sides.
        left.forEach((item, index) => this._leftStatuses.set_child_at_index(item, index));
        right.forEach((item, index) => this._rightStatuses.set_child_at_index(item, index));
        this._leftStatuses.visible = left.length > 0;
        this._rightStatuses.visible = right.length > 0;
    }

    /** Privacy dots are on in Settings and something is using the camera, microphone or screen. */
    _showingPrivacy() {
        return this._settings.get_boolean('privacy-indicators') && this._privacy.any;
    }

    /** Updates the Router chip from the daemon's last reading. It remains visible while enabled,
     * so an offline gateway has a clear status instead of making the notch toggle seem broken. */
    _syncRouter() {
        const router = this._daemon.state.router;
        const stats = router?.stats;
        const connected = router?.status === 'connected';
        const on = !this._isServiceDown &&
            this._settings.get_boolean('router-notch') &&
            this._settings.get_boolean('router-enabled');
        if (on) {
            const cost = `$${(stats?.cost ?? 0).toFixed(2)}`;
            const text = connected ? cost : ({
                unauthorized: 'Auth',
                'invalid-response': 'Data',
                'needs-local-setup': 'Setup',
                'needs-credentials': 'Setup',
                'needs-configuration': 'Setup',
                'keyring-unavailable': 'Keyring',
                'https-required': 'HTTPS',
                outdated: 'Update',
            }[router?.status] ?? 'Offline');
            if (this._routerText.text !== text)
                this._routerText.text = text;
            this._routerStatus.accessible_name = connected
                ? `Router: ${stats?.requests ?? 0} requests, ${cost} estimated`
                : `Router: ${text === 'Auth' ? 'authentication failed' : text === 'Setup' ? 'needs setup' : text.toLowerCase()}`;
        }
        const dot = ['unauthorized', 'needs-credentials'].includes(router?.status) ? 'unauthorized'
            : connected ? 'connected' : 'offline';
        const style = `notchfolk-router-dot ${dot}${connected && (stats?.active ?? 0) > 0 ? ' busy' : ''}`;
        if (this._routerDot.style_class !== style)
            this._routerDot.set_style_class_name(style);
        return on;
    }

    /** Shows the unread count on the right beside the other live statuses. */
    set unseenNotifications(unseen) {
        unseen = Number(unseen) || 0;
        if (unseen === this._unseen)
            return;
        this._unseen = unseen;
        this._refresh();
    }

    /** Shows a crossed-out bell before the time while Do Not Disturb is on and the clock is present. */
    set doNotDisturb(on) {
        this._dnd = Boolean(on);
        this._syncDnd();
    }

    _syncDnd() {
        const visible = Boolean(this._dnd) && !this._clockAway;
        if (visible === this._moon.visible)
            return;
        this._moon.visible = visible;
        this._refresh();
    }

    /** Shows that notchfolkd is not running, on the right before anything else. */
    get serviceDown() {
        return Boolean(this._isServiceDown);
    }

    /** Set by the controller's service watch. */
    set serviceDown(down) {
        if (down === Boolean(this._isServiceDown))
            return;
        this._isServiceDown = down;
        this._refresh();
    }

    /** The centred face changes expression while the assistant works. */
    set assistantBusy(busy) {
        if (busy === Boolean(this._assistantBusy))
            return;
        this._assistantBusy = busy;
        this._assistant.form = busy ? 'thinking' : 'attentive';
        this._refresh();
    }

    set voiceEnabled(enabled) {
        this._voiceEnabled = enabled;
        this._assistantButton.accessible_name = enabled ? 'AI assistant' : 'Turn on AI assistant in Settings';
        if (!enabled)
            this._cancel('assistant-hover');
    }

    _scheduleAssistantHover() {
        this._cancel('assistant-hover');
        if (!this._voiceEnabled || !this.mapped || !this._assistantButton.hover ||
            this._settings.get_string('open-on') !== 'hover')
            return;
        this._later('assistant-hover', this._settings.get_int('hover-delay'), () => {
            if (this._voiceEnabled && this.mapped && this._assistantButton.hover &&
                this._settings.get_string('open-on') === 'hover')
                this.emit('assistant-hovered');
        });
    }

    pointerOnAssistant(x, y) {
        let actor = global.stage.get_actor_at_pos(Clutter.PickMode.REACTIVE, x, y);
        while (actor) {
            if (actor === this._assistantButton)
                return true;
            actor = actor.get_parent();
        }
        return false;
    }

    /** In a pill (Settings → Shape): its ends round as half its height; the row keeps its own width. */
    set pill(pill) {
        if (pill === this._pill)
            return;
        this._pill = pill;
        this._sizeSigns();
        // Split pills shape the pill only: the capsules come and go with the shape (see `_refresh`).
        this._refresh();
    }

    /** Split pills (Settings): a second and third activity each take a round capsule beside the pill; the notch
     * keeps them in the island (see `_refresh`). */
    set split(enabled) {
        if (enabled === this._split)
            return;
        this._split = enabled;
        this._refresh();
    }

    pageUnder(x, y) {
        const signs = [
            ['focus', [this._ring, this._secondRing, this._thirdRing, this._timerTime, this._timerStatus]],
            ['music', [this._musicArt, this._secondArt, this._thirdArt, this._bars, this._musicStatus]],
            ['call', [this._callIcon, this._secondPhone, this._callStatus, this._callTime, this._micOff, this._splitMicOff]],
            ['notifications', [this._moon, this._notificationStatus]],
        ];
        return statusPageAt(signs, x, y);
    }

    /** A split capsule's width in stage pixels: as wide as the pill is tall, so the capsule is round. */
    _capsuleRound() {
        return Math.round(this._pillHeight) || Math.round(px(PILL_BODY[this._inBar ? 'inBar' : 'hanging']));
    }

    /** The width the split capsules take beside the main pill, in stage pixels (0: none shown): each a round
     * capsule as wide as the pill is tall, 4 px apart. The island's shape shader draws them (see island.js
     * `outlineBody`); the controller passes this width as the morph's `split`. */
    get splitWidth() {
        const capsules = [this._secondary, this._tertiary].filter(capsule => capsule.visible);
        if (!capsules.length)
            return 0;
        const round = this._capsuleRound();
        return capsules.length * round + (capsules.length - 1) * px(4);
    }

    /** The signs' sizes where the island is and for the body the controller gave it. One fitted object per place,
     * body and scale, kept so measuring the width does not repeatedly resize the cover. */
    get _sizes() {
        const sizes = SIZES[this._inBar ? 'inBar' : 'hanging'];
        const scale = uiScale();
        const place = this._inBar ? 'inBar' : 'hanging';
        const body = Math.round(this._pillHeight) || Math.round(PILL_BODY[place] * scale);
        if (this._fitted?.from !== sizes || this._fitted.body !== body || this._fitted.scale !== scale)
            this._fitted = {from: sizes, body, scale, sizes: fitLocalSigns(sizes, body, scale)};
        return this._fitted.sizes;
    }

    /** The island's height where the signs sit, in stage pixels, as the controller shapes it: known before it is laid
     * out, so its first frame has the width its next one would. */
    set bodyHeight(height) {
        if (Math.abs(height - (this._pillHeight || 0)) < 0.5)
            return;
        this._pillHeight = height;
        this._sizeSigns();
        // A capsule is as wide as the pill is tall: the capsules are placed again for the new height.
        this._placeCapsules();
    }

    /** Fits the view inside the top bar, like a notch, or below it. */
    set inBar(inBar) {
        if (inBar === this._inBar)
            return;
        this._inBar = inBar;
        // Its height there is known once laid out; till then, the usual one.
        this._pillHeight = 0;
        this._sizeSigns();
        if (inBar)
            this.add_style_class_name('notchfolk-compact-in-bar');
        else
            this.remove_style_class_name('notchfolk-compact-in-bar');
        this._refresh();
    }

    /** Sizes the signs in stage pixels for the place, the body and the scale. */
    _sizeSigns() {
        const size = this._sizes;
        this._ring.resize(size.ring);
        this._musicArt.resize(size.music, size.artRadius);
        this._bars.maxHeight = size.bars;
        this._moon.icon_size = iconSize(size.moon);
        this._callIcon.icon_size = this._micOff.icon_size = this._splitMicOff.icon_size = iconSize(size.call);
        this._phoneIcon.icon_size = iconSize(size.phone);
        this._assistant.resize(size.assistant);
        this._assistantButton.set_size(px(size.center), px(size.center));
        // Split pills' capsule signs: a cover in a round capsule is the ring's size, round (see `_refresh`).
        this._secondRing.resize(size.ring);
        this._thirdRing.resize(size.ring);
        this._secondArt.resize(size.ring, size.ring / 2);
        this._thirdArt.resize(size.ring, size.ring / 2);
        this._secondPhone.icon_size = iconSize(size.call);
    }

    /** Whether the user is away (no input for a while); the bars rest meanwhile, nobody is watching. */
    get idle() {
        return this._idle;
    }

    /** Starts or rests the bars. */
    set idle(idle) {
        this._idle = idle;
        this._assistant.alive = this.mapped && !idle;
        if (this.mapped && !idle)
            this._startAssistantPointerTracking();
        else
            this._stopAssistantPointerTracking();
        this._syncBars();
    }

    /** Picks what each side shows, and emits `width-changed` when the island needs another width. */
    _refresh() {
        const {nowPlaying, pomodoro} = this._daemon.state;
        const playing = Playback.isPlaying(nowPlaying);
        // A paused song stays until its player closes; a browser's until it is over.
        const hasTrack = Playback.showsClosed(nowPlaying) && !this._settings.get_strv('hidden-pages').includes('music');
        const focusVisible = !this._settings.get_strv('hidden-pages').includes('focus');
        const timerActive = Boolean(pomodoro && pomodoro.phase !== 'idle' && focusVisible);
        const recording = this._privacy.recording;
        const onCall = this._call.active;
        // The first connected device that reports a battery; its chip says the figure and says red when low.
        const phone = this._daemon.state.system?.devices?.find(device => device.battery !== null &&
            device.battery !== undefined) ?? null;
        this._phoneStatus.visible = !this._isServiceDown && Boolean(phone);
        if (phone) {
            this._phoneBattery.text = `${phone.battery}%`;
            this._phoneStatus.accessible_name = `${phone.name} battery ${phone.battery} percent`;
            this._phoneBattery.style = phone.battery <= 20 ? 'color: #ff453a;' : null;
        }
        const router = this._syncRouter();
        // Split every live status across both sides in a stable priority order, so neither side is left
        // bare; a service failure replaces the statuses with a single warning. The unseen
        // notifications always take the clock's side: the date keeps the right one heavy, and the
        // bell balances it (see the spread's `kept`).
        const shows = kind => this._settings.get_boolean(`compact-${kind}`);
        // The activities, in priority order (a recording before all, then a call, the music, the timer): the first
        // stays in the island with the clock; with Split pills (the pill shape only) the next two each take a round
        // capsule beside it, and a timer on its own takes one too, their chip leaving the sides. A status switched off
        // in Settings shows nowhere, capsule included.
        const activities = this._isServiceDown ? [] : [
            recording && 'recording',
            onCall && shows('calls') && 'call',
            hasTrack && 'music',
            timerActive && shows('timer') && 'timer',
        ].filter(Boolean);
        const splitting = this._pill && this._split && !this._isServiceDown;
        const capsuled = capsuleActivities(activities, splitting);
        const [second, third] = capsuled;
        const secondary = {call: this._secondPhone, music: this._secondArt, timer: this._secondRing}[second] ?? null;
        const tertiary = secondary ? {music: this._thirdArt, timer: this._thirdRing}[third] ?? null : null;
        const statuses = this._isServiceDown ? [this._serviceDown] : [
            timerActive && shows('timer') && !capsuled.includes('timer') && this._timerStatus,
            recording && this._recordingStatus,
            onCall && shows('calls') && !capsuled.includes('call') && this._callStatus,
            shows('notifications') && this._notificationStatus,
            phone && shows('phone') && this._phoneStatus,
            router && shows('router') && this._routerStatus,
        ].filter(Boolean);
        this._spreadStatuses(statuses);
        // The cover sits in the left corner while the song plays; the placeholder stands while a
        // player sends no art. The bars sit in the right corner, its opposite. With Split pills, a second or
        // third music is the capsule's cover instead, and keeps neither corner.
        const musicArt = secondary === this._secondArt ? this._secondArt
            : tertiary === this._thirdArt ? this._thirdArt : this._musicArt;
        const musicCapsuled = musicArt !== this._musicArt;
        this._musicArt.visible = !this._isServiceDown && hasTrack && !musicCapsuled;
        this._musicStatus.visible = !this._isServiceDown && hasTrack && !musicCapsuled;
        musicArt.setPath(this._isServiceDown || !hasTrack ? '' : nowPlaying.art_path);
        // The capsules hold the second and third activities' signs (or nothing, hidden).
        this._putIn(this._secondary, secondary);
        this._putIn(this._tertiary, tertiary);
        this._placeCapsules();
        // The vitals' own number: none, the temperature, or the CPU - a visitor beside the wave.
        const vitalWanted = this._settings.get_string('vitals-closed-island');
        const vitals = this._daemon.state?.vitals;
        const temperature = vitals?.temperature_c;
        const available = vitalWanted === 'temperature'
            ? vitals && metricFresh(vitals, 'temperature') && Number.isFinite(temperature) && temperature > 0
            : vitals && metricFresh(vitals, 'cpu') && metricAvailable(vitals.cpu_available, vitals.cpu_percent);
        if (vitalWanted === 'none' || !vitals || !available) {
            this._vitalLabel.visible = false;
        } else {
            this._vitalLabel.visible = true;
            this._vitalLabel.text = vitalWanted === 'temperature'
                ? `${Math.round(temperature)}°` : `${Math.round(vitals.cpu_percent)}%`;
        }
        // The karaoke: the sung line in the centre while the switch is on, a song plays and
        // its lyrics are synced - the clock and the date wait, the art and the wave already
        // in their corners. Anything else leaves the closed island as it is.
        const lyrics = this._daemon.state.lyrics;
        this._karaokeLines = lyrics?.status === 'synced' ? lyrics.lines ?? [] : [];
        // A new song measures its own lines: the held width starts empty.
        if (lyrics !== this._karaokeMeasuredFor) {
            this._karaokeMeasuredFor = lyrics;
            this._karaokeHeld = 0;
            this._karaokeShown = undefined;
        }
        this._karaokeWanted = !this._isServiceDown && playing && this._karaokeLines.some(line => line.text)
            && this._settings.get_boolean('compact-karaoke');
        this._tickKaraoke();
        // The song's title and artist in the clock's and the date's places while it plays (Settings) -
        // the clock and the date wait, as they do for the karaoke line, which keeps the centre to itself.
        this._showsSong = !this._isServiceDown && playing && hasTrack && !this._karaokeActive
            && this._settings.get_boolean('compact-song-title');
        this._syncDateVisibility(recording);
        this._syncSongTexts(nowPlaying);
        // The dots' own update() decides their visibility from what is on; the switch
        // decides by handing it an empty set when off.
        this._notificationCount.text = this._unseen > 0 ? (this._unseen > 9 ? '9+' : `${this._unseen}`) : '';
        this._notificationCount.visible = this._unseen > 0;
        this._micOff.visible = onCall && this._call.muted;
        // A call in a split capsule keeps its mute state visible on the main body's right end: its chip, which
        // carried `_micOff`, has left the sides. Not capsuled, the chip's own `_micOff` shows it as ever.
        this._splitMicOff.visible = capsuled.includes('call') && this._call.muted;

        // On a call the green phone already says the microphone is on, unless another app records too.
        const privacy = this._showingPrivacy() ? this._privacy : {};
        this._privacyDots.update(shows('privacy') ? {
            camera: privacy.camera,
            microphone: privacy.microphone && (!onCall || this._call.othersRecording),
            screenShare: privacy.screenShare,
            // Sharing with a phone stays visible even when other privacy indicators are off.
            phone: Boolean(this._daemon.state.share?.active),
        } : {});
        this._spreadStatuses(statuses);

        const opacity = playing ? 255 : PAUSED_OPACITY;
        if (!restsAt(this._bars, 'opacity', opacity))
            this._bars.ease({opacity, duration: 200});
        this._syncBars();
        if (timerActive) {
            const [r, g, b] = timerColor(pomodoro.phase);
            // Whichever ring shows the timer: the chip's, or a capsule's (Split pills).
            this._ring.color = this._secondRing.color = this._thirdRing.color = [r, g, b];
            // Restyled only when the phase changes.
            const style = `color: rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)});`;
            if (this._timerIcon.style !== style)
                this._timerIcon.style = style;
            this._refreshRing();
        } else {
            this._cancel('ring');
            this._cancel('timer');
        }
        if (recording)
            this._tickRecording();
        else
            this._cancel('recording');
        this._tickCall();
        this._tickTimer();

        // Visibility and text changes queue a relayout. Re-render on idle so the controller reads natural
        // sizes after St has processed the new statuses; an immediate measurement can still be cached.
        this.queue_relayout();
        if (this.mapped)
            this._queueWidthChanged();
    }

    _queueWidthChanged() {
        if (this._widthChangedIdle)
            return;
        this._widthChangedIdle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._widthChangedIdle = 0;
            if (!this._destroyed)
                this.emit('width-changed');
            return GLib.SOURCE_REMOVE;
        });
    }

    /** The focus time, call length and recording length tick only while shown. */
    _tickTimer() {
        const {pomodoro} = this._daemon.state;
        if (!pomodoro || pomodoro.phase === 'idle' || !this._timerStatus.visible || !this.mapped) {
            this._cancel('timer');
            return;
        }
        const remaining = pomodoro.running ? Math.max(0, pomodoro.ends_at_ms - Format.nowMs()) : pomodoro.remaining_ms;
        this._timerTime.text = Format.duration(Math.ceil(remaining / 1000) * 1000);
        const [r, g, b] = timerColor(pomodoro.phase);
        const style = `color: rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)});`;
        if (this._timerTime.style !== style)
            this._timerTime.style = style;
        if (pomodoro.running)
            this._later('timer', remaining % 1000 + 20, () => this._tickTimer());
        else
            this._cancel('timer');
    }

    /** Shows how long the call has lasted, once a second while on screen. */
    _tickCall() {
        if (!this._call.active || !this.mapped) {
            this._cancel('call');
            return;
        }
        const elapsedMs = (GLib.get_monotonic_time() - this._call.since) / 1000;
        this._callTime.text = Format.duration(elapsedMs);
        this._later('call', 1000 - (elapsedMs % 1000) + 10, () => this._tickCall());
    }

    /** The timer ring's progress, redrawn every few seconds while it shows: the chip's ring, or a capsule's when
     * Split pills moved the timer out of the sides (see `_refresh`). */
    _refreshRing() {
        const {pomodoro} = this._daemon.state;
        const ring = this._timerStatus.visible ? this._ring
            : this._secondRing.get_parent() ? this._secondRing
            : this._thirdRing.get_parent() ? this._thirdRing : null;
        if (!pomodoro || pomodoro.phase === 'idle' || !this.mapped || !ring) {
            this._cancel('ring');
            return;
        }
        const now = Format.nowMs();
        const remaining = pomodoro.running ? Math.max(0, pomodoro.ends_at_ms - now) : pomodoro.remaining_ms;
        // The selected chip or capsule ring drains as the phase runs.
        ring.progress = leftOf(pomodoro, now);
        // The next minute turns on the ring's next refresh, or a moment after it if that comes first.
        if (pomodoro.running)
            this._later('ring', Math.min(RING_REFRESH_S * 1000, remaining % 60000 + 50), () => this._refreshRing());
    }

    /** A split capsule holding `sign` (or nothing, hidden), faded in as the sides' signs are; the holder is placed
     * in `_placeCapsules`. The sign is one of the view's own capsule signs, so it never sits in a side slot. */
    _putIn(capsule, sign) {
        capsule.visible = Boolean(sign);
        if (capsule.get_first_child() === sign)
            return;
        for (const old of capsule.get_children())
            capsule.remove_child(old);
        if (!sign)
            return;
        sign.get_parent()?.remove_child(sign);
        capsule.add_child(sign);
        if (!this.mapped || !St.Settings.get().enable_animations)
            return;
        sign.remove_transition('opacity');
        sign.opacity = 0;
        sign.ease({opacity: 255, duration: 200, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
    }

    /** Places the split capsules' holders by hand at their round capsules' middles, in the container after the
     * row's end: each holder as wide as the pill is tall, 4 px apart, so the signs sit where the island's shape
     * shader draws the capsules (see island.js `outlineBody`). The container takes exactly `splitWidth`. */
    _placeCapsules() {
        const capsules = [this._secondary, this._tertiary].filter(capsule => capsule.visible);
        this._splitCapsules.visible = capsules.length > 0;
        if (!capsules.length)
            return;
        const round = this._capsuleRound();
        const body = this._pillHeight || px(PILL_BODY[this._inBar ? 'inBar' : 'hanging']);
        this._splitCapsules.set_size(this.splitWidth, body);
        capsules.forEach((capsule, index) => {
            capsule.set_position(index * (round + px(4)), 0);
            capsule.set_size(round, body);
        });
    }

    /** Bars dance only when on screen, the user is here and the song plays. */
    _syncBars() {
        const playing = this.mapped && !this._idle &&
            !this._settings.get_strv('hidden-pages').includes('music') && Playback.isPlaying(this._daemon.state.nowPlaying);
        this._bars.playing = playing;
        const follows = playing && this._bars.mapped && this._settings.get_boolean('bars-follow-music');
        if (follows === this._followsMusic)
            return;
        this._followsMusic = follows;
        if (follows)
            Cava.listen(this._onLevels);
        else
            Cava.unlisten(this._onLevels);
    }

    /** Shows how long the screen has been recording, once a second while on screen. */
    _tickRecording() {
        if (!this._privacy.recording || !this.mapped) {
            this._cancel('recording');
            return;
        }
        const elapsedMs = (GLib.get_monotonic_time() - this._privacy.recordingSince) / 1000;
        this._recordingTime.text = Format.duration(elapsedMs);
        this._later('recording', 1000 - (elapsedMs % 1000) + 10, () => this._tickRecording());
    }

    _setKaraokeActive(active) {
        const changed = active !== this._karaokeActive;
        this._karaokeActive = active;
        this._karaokeButton.visible = active;
        this._assistantButton.visible = !active;
        this._clockBox.visible = !active && !this._isServiceDown;
        if (!changed)
            return;
        const {nowPlaying} = this._daemon.state;
        const playing = Playback.isPlaying(nowPlaying);
        const hasTrack = Playback.showsClosed(nowPlaying) &&
            !this._settings.get_strv('hidden-pages').includes('music');
        this._showsSong = !this._isServiceDown && playing && hasTrack && !active
            && this._settings.get_boolean('compact-song-title');
        this._syncDateVisibility(this._privacy.recording);
        this._syncSongTexts(nowPlaying);
        this.queue_relayout();
        if (this.mapped)
            this._queueWidthChanged();
    }

    /** The line being sung, in the karaoke's centre; its own cadence while it plays, for a
     * line changes many times a minute. The fade between lines is the island's own ease. */
    _tickKaraoke() {
        if (!this._karaokeWanted) {
            this._setKaraokeActive(false);
            this._cancelKaraokeTick();
            return;
        }
        const index = Playback.lineIndexAt(this._karaokeLines,
            Playback.positionMs(this._daemon.state.nowPlaying));
        // Before the first line (the intro), the first line shows dimmed - the song has
        // started, the karaoke says what is coming, not a blank centre.
        const text = index >= 0 ? this._karaokeLines[index].text
            : this._karaokeLines[0]?.text ?? '';
        const dimmed = index < 0;
        this._setKaraokeActive(Boolean(text));
        if (text !== this._karaokeShown || dimmed !== this._karaokeDimmed) {
            this._karaokeShown = text;
            this._karaokeDimmed = dimmed;
            this._karaokeText.remove_all_transitions();
            // The text lands now, at full opacity: the island is as wide as the line it is about to
            // show, so the wave never waits a fade at the end of an empty centre. Fading out and in
            // on every line is what read as a blink - the line is simply the next one.
            this._karaokeText.text = text;
            this._karaokeText.opacity = 255;
            // The line not yet sung is muted by its own colour, not by a faint white.
            this._karaokeText.style_class = dimmed ? 'notchfolk-compact-karaoke notchfolk-compact-karaoke-coming'
                : 'notchfolk-compact-karaoke';
            if (this.mapped)
                this._queueWidthChanged();
        }
        // The next line's own moment, not a poll every half second: a poll that lands on the wrong
        // side of a line's start shows the previous line again for a moment, which reads as a blink.
        // The song's position is extrapolated from its sample, so the wait is exact.
        this._cancelKaraokeTick();
        const wait = Playback.msUntilLine(this._daemon.state.nowPlaying, this._karaokeLines, index);
        // The sample is a moment old: the line may already have started since it was taken.
        const delay = wait === null ? KARAOKE_IDLE_MS : Math.max(0, Math.round(wait) + 30);
        this._karaokeTick = GLib.timeout_add(GLib.PRIORITY_DEFAULT, delay, () => {
            this._karaokeTick = 0;
            this._tickKaraoke();
            return GLib.SOURCE_REMOVE;
        });
    }

    _cancelKaraokeTick() {
        if (this._karaokeTick) {
            GLib.source_remove(this._karaokeTick);
            this._karaokeTick = 0;
        }
    }

    _syncDateVisibility(recording) {
        this._restDate.visible = clockDateVisible({
            enabled: this._settings.get_boolean('clock-date'),
            recording,
            showsSong: this._showsSong,
            karaoke: this._karaokeActive,
            serviceDown: this._isServiceDown,
        });
    }

    /** The clock and the date, or - while `_showsSong` - the song's title and artist in their places. */
    _syncSongTexts(nowPlaying) {
        if (this._showsSong) {
            this._songText(this._clock, nowPlaying.title);
            this._songText(this._restDate, nowPlaying.artist || nowPlaying.album || nowPlaying.identity);
        } else if (this._songShown) {
            // Back to the clock and the date, at their natural width again.
            for (const label of [this._clock, this._restDate]) {
                label.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
                label.width = -1;
            }
            this._tickClock();
        }
        this._songShown = this._showsSong;
        // The song in the clock's place stays shown whatever the Clock in the island switch says; the clock and its
        // date fade back out when it leaves.
        this._syncClockOpacity();
    }

    /** `label` shows the song's `text`, ellipsized past SONG_TITLE_MAX px; measured afresh for new words,
     * since a label once cut short answers with the width it was cut to. */
    _songText(label, text) {
        if (label.text === text)
            return;
        label.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
        label.width = -1;
        label.text = text;
        if (label.get_preferred_width(-1)[1] > px(SONG_TITLE_MAX)) {
            label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            label.width = px(SONG_TITLE_MAX);
        }
    }

    /** Sets the clock's text; `watchClock` calls it again as the minute changes. */
    _tickClock() {
        // The song's title and artist hold the clock's and the date's places while they show.
        if (this._showsSong)
            return;
        // One label, not upstream's split time and AM/PM labels: the clock's two parts joined, so Show AM/PM off
        // drops it here too. Times in lists keep AM or PM; they go through Format.timeOfDay, not clockParts.
        const {time, meridiem} = Format.clockParts();
        this._clock.text = meridiem ? `${time} ${meridiem}` : time;
        const date = this._settings.get_boolean('clock-date') ? Format.numericDate() : '';
        if (date !== this._restDate.text) {
            this._restDate.text = date;
            if (this.mapped) {
                this.queue_relayout();
                this._queueWidthChanged();
            }
        }
    }

    /** Runs `callback` once after `ms`, replacing any timeout of the same name. */
    _later(name, ms, callback) {
        this._cancel(name);
        this._timeouts[name] = GLib.timeout_add(GLib.PRIORITY_DEFAULT, Math.max(0, Math.round(ms)), () => {
            delete this._timeouts[name];
            callback();
            return GLib.SOURCE_REMOVE;
        });
    }

    /** Drops the timeout of that name, if any. */
    _cancel(name) {
        if (this._timeouts[name]) {
            GLib.source_remove(this._timeouts[name]);
            delete this._timeouts[name];
        }
    }

    /** Keep the resting face aware of the desktop pointer, wherever it is — over the notch, the
     * top bar or another app's window. Motion events only arrive over the shell's own parts, so
     * the pointer is read each frame, as the chat view reads it (see voice.js). Once the pointer
     * has been still for POINTER_REST_MS, the eyes let it go and glance about on their own again;
     * a read a frame while it moves is cheap, and none while it rests. */
    _startAssistantPointerTracking() {
        if (this._assistantPointerTimeline || !this.mapped || this._idle)
            return;
        this._pointerLast = [0, 0];
        this._pointerAt = 0;
        // A metronome, not the stage's paint clock: over a plain app's window (a GTK app,
        // say) nothing repaints the shell, and a timeline's frames stop with the painting —
        // the chat view's eyes keep moving because its panel paints itself. This reads the
        // pointer on its own beat, moving the eyes only when the glance truly changed.
        const started = Date.now();
        const followPointer = () => {
            const [x, y] = global.get_pointer();
            const ms = Date.now() - started;
            if (x !== this._pointerLast[0] || y !== this._pointerLast[1]) {
                this._pointerLast = [x, y];
                this._pointerAt = ms;
                this._assistant.lookAtPointer(x, y);
            } else if (ms - this._pointerAt >= POINTER_REST_MS) {
                this._assistant.lookAway();
            }
            return GLib.SOURCE_CONTINUE;
        };
        followPointer();
        // Animations off: the eyes turn once to where the pointer is and hold there, no ticking.
        if (!St.Settings.get().enable_animations)
            return;
        this._assistantPointerTimeline = GLib.timeout_add(GLib.PRIORITY_DEFAULT, POINTER_POLL_MS, followPointer);
    }

    _stopAssistantPointerTracking() {
        if (!this._assistantPointerTimeline)
            return;
        GLib.source_remove(this._assistantPointerTimeline);
        this._assistantPointerTimeline = 0;
    }

    /** The assistant's shape and colours, from Settings (see bot.js). */
    _botLook() {
        const shape = this._settings.get_string('bot-shape');
        return {shape, palette: paletteFor(this._settings.get_string('bot-color'), this._settings.get_string('bot-glow'), shape)};
    }

    /** Stops timers and signals, and destroys the signs not in a slot right now. */
    _onDestroy() {
        this._destroyed = true;
        if (this._widthChangedIdle) {
            GLib.source_remove(this._widthChangedIdle);
            this._widthChangedIdle = 0;
        }
        this._stopClock();
        this._stopAssistantPointerTracking();
        for (const name of Object.keys(this._timeouts))
            this._cancel(name);
        this._daemon.disconnect(this._daemonChanged);
        this._settings.disconnect(this._settingsChanged);
        this._settings.disconnect(this._vitalChanged);
        this._settings.disconnect(this._openOnChanged);
        for (const id of this._compactChanged)
            this._settings.disconnect(id);
        this._settings.disconnect(this._karaokeChanged);
        this._settings.disconnect(this._songTitleChanged);
        this._settings.disconnect(this._clockDateChanged);
        this._settings.disconnect(this._barsChanged);
        Cava.unlisten(this._onLevels);
        this._cancelKaraokeTick();
        this._settings.disconnect(this._pagesChanged);
        for (const id of this._botLookChanged)
            this._settings.disconnect(id);
        this._privacy.disconnect(this._privacyChanged);
        this._call.disconnect(this._callChanged);
        // The capsule signs are in a holder only while their activity is split out; destroy the rest.
        for (const sign of [this._secondRing, this._secondArt, this._secondPhone, this._thirdRing, this._thirdArt]) {
            if (!sign.get_parent())
                sign.destroy();
        }
    }
});
