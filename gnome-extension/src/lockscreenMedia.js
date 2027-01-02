// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {BarLevel} from 'resource:///org/gnome/shell/ui/barLevel.js';

import {vividColorOfFile} from './colors.js';
import {VERTICAL, iconSize} from './compat.js';
import {duration} from './format.js';
import {GlassBackdrop} from './glass.js';
import * as Playback from './playback.js';
import {lookOf} from './theme.js';
import {Bars, coverKey, icon, smallCover} from './widgets.js';

const REPEAT_MODES = ['None', 'Playlist', 'Track'];

export class LockscreenMedia {
    constructor(getDaemon, gettext, background) {
        this._getDaemon = getDaemon;
        this._gettext = gettext;
        this._timer = 0;
        this._effectsIdle = 0;
        this.actor = new St.Widget({
            layout_manager: new Clutter.BinLayout(),
            x_align: Clutter.ActorAlign.CENTER,
            visible: false,
        });
        // Artwork and glow fill this layer without determining the media card's requested size.
        const effects = new Clutter.Actor({
            layout_manager: new Clutter.FixedLayout(),
            x_expand: true,
            y_expand: true,
            min_width: 0,
            natural_width: 0,
            min_height: 0,
            natural_height: 0,
        });
        this._glow = new St.Widget({style_class: 'notchfolk-lockscreen-media-glow'});
        this._backdrop = new GlassBackdrop({wallpaperOnly: true, background});
        this._backdrop.set_position(0, 0);
        effects.add_child(this._backdrop);
        // The cover tint lights the lower edge of the glass, beneath the controls and text.
        effects.add_child(this._glow);
        this._surface = new St.BoxLayout({style_class: 'notchfolk-lockscreen-media', ...VERTICAL});
        this.actor.add_child(effects);
        this.actor.add_child(this._surface);
        this.actor.connect('notify::allocation', () => this.queueEffects());
        this.actor.connect('notify::mapped', () => {
            this._backdrop.look = this.actor.mapped ? lookOf('crystal').blur : null;
            this.queueEffects();
            this._syncProgress();
        });
        this.actor.connect('destroy', () => {
            this._glowKey = null;
            if (this._effectsIdle)
                GLib.source_remove(this._effectsIdle);
            this._stopTimer();
        });

        const header = new St.BoxLayout({style_class: 'notchfolk-lockscreen-media-header'});
        this._cover = new St.Icon({gicon: icon('notchfolk-music-fill'), icon_size: iconSize(64)});
        const info = new St.BoxLayout({
            ...VERTICAL,
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._title = new St.Label({style_class: 'notchfolk-lockscreen-media-title'});
        this._artist = new St.Label();
        info.add_child(this._title);
        info.add_child(this._artist);
        header.add_child(this._cover);
        header.add_child(info);
        this._bars = new Bars({height: 13, count: 3});
        this._bars.add_style_class_name('notchfolk-lockscreen-media-bars');
        this._bars.y_align = Clutter.ActorAlign.START;
        header.add_child(this._bars);
        this._surface.add_child(header);

        this._progress = new BarLevel({style_class: 'barlevel notchfolk-lockscreen-media-progress'});
        this._surface.add_child(this._progress);
        this._times = new St.Label({style_class: 'notchfolk-lockscreen-media-time'});
        this._surface.add_child(this._times);

        const controls = new St.BoxLayout({
            style_class: 'notchfolk-lockscreen-media-controls',
            x_align: Clutter.ActorAlign.CENTER,
        });
        this._shuffle = this._button(controls, 'notchfolk-shuffle-symbolic', gettext('Shuffle'), 'SetShuffle', 16,
            track => typeof track?.shuffle === 'boolean' ? !track.shuffle : undefined);
        this._previous = this._button(controls, 'notchfolk-backward-symbolic', gettext('Previous track'), 'Previous', 22);
        this._play = this._button(controls, 'notchfolk-play-symbolic', gettext('Play'), 'PlayPause', 32);
        this._next = this._button(controls, 'notchfolk-forward-symbolic', gettext('Next track'), 'Next', 22);
        this._repeat = this._button(controls, 'notchfolk-repeat-symbolic', gettext('Repeat'), 'SetLoopStatus', 16, track => {
            const index = REPEAT_MODES.indexOf(track?.loop_status);
            return index >= 0 ? REPEAT_MODES[(index + 1) % REPEAT_MODES.length] : undefined;
        });
        this._surface.add_child(controls);

        this._lyrics = new St.BoxLayout({
            ...VERTICAL,
            style_class: 'notchfolk-lockscreen-media-lyrics',
            visible: false,
            clip_to_allocation: true,
        });
        this._lyric = this._addLyric('notchfolk-lockscreen-media-lyric');
        this._nextLyric = this._addLyric('notchfolk-lockscreen-media-lyric notchfolk-lockscreen-media-lyric-next');
        this._surface.add_child(this._lyrics);
    }

    _addLyric(styleClass) {
        const label = new St.Label({style_class: styleClass, x_expand: true});
        const text = label.clutter_text;
        text.single_line_mode = true;
        text.ellipsize = Pango.EllipsizeMode.END;
        const center = () => text.set_line_alignment(Pango.Alignment.CENTER);
        label.connect_after('style-changed', center);
        center();
        this._lyrics.add_child(label);
        return label;
    }

    _button(controls, iconName, accessibleName, method, size, argumentForTrack = null) {
        const button = new St.Button({
            style_class: argumentForTrack
                ? 'notchfolk-lockscreen-media-button notchfolk-lockscreen-media-mode'
                : 'notchfolk-lockscreen-media-button',
            accessible_name: accessibleName,
            child: new St.Icon({gicon: icon(iconName), icon_size: iconSize(size)}),
        });
        button.connect('clicked', () => {
            const daemon = this._getDaemon();
            if (!daemon)
                return;
            if (!argumentForTrack) {
                daemon.attemptQuietly('media', method);
                return;
            }
            const argument = argumentForTrack(daemon.state.nowPlaying);
            if (argument !== undefined)
                daemon.attemptQuietly('media', method, argument);
        });
        controls.add_child(button);
        return button;
    }

    get lyricSpace() {
        return this._lyrics.visible
            ? this._lyrics.get_preferred_height(-1)[1] + this._surface.get_theme_node().get_length('spacing')
            : 0;
    }

    update(allowed) {
        const state = this._getDaemon()?.state;
        const track = state?.nowPlaying;
        this._track = allowed && Playback.showsClosed(track) &&
            ['Playing', 'Paused'].includes(track.status) ? track : null;
        this._bars.playing = Boolean(Playback.isPlaying(this._track));
        if (this._track) {
            this._title.text = track.title;
            this._artist.text = track.artist || track.identity || '';
            const path = track.art_path;
            if (path !== this._artPath) {
                this._artPath = path;
                this._cover.gicon = path
                    ? new Gio.FileIcon({file: Gio.File.new_for_path(path)})
                    : icon('notchfolk-music-fill');
            }
            this._updateGlow(path);
            const playing = Playback.isPlaying(track);
            this._play.child.gicon = icon(playing ? 'notchfolk-pause-symbolic' : 'notchfolk-play-symbolic');
            this._play.accessible_name = this._gettext(playing ? 'Pause' : 'Play');
            const canShuffle = typeof track.shuffle === 'boolean';
            const canRepeat = REPEAT_MODES.includes(track.loop_status);
            this._shuffle.checked = track.shuffle === true;
            this._repeat.checked = canRepeat && track.loop_status !== 'None';
            this._repeat.child.gicon = icon(track.loop_status === 'Track'
                ? 'notchfolk-repeat-one-symbolic' : 'notchfolk-repeat-symbolic');
            this._shuffle.accessible_name = this._gettext(!canShuffle ? 'Shuffle unavailable'
                : track.shuffle ? 'Shuffle on' : 'Shuffle off');
            this._repeat.accessible_name = this._gettext(!canRepeat ? 'Repeat unavailable'
                : track.loop_status === 'Track' ? 'Repeat track'
                    : track.loop_status === 'Playlist' ? 'Repeat playlist' : 'Repeat off');
            for (const [button, enabled] of [
                [this._shuffle, canShuffle],
                [this._previous, track.can_go_previous],
                [this._play, track.can_play_pause],
                [this._next, track.can_go_next],
                [this._repeat, canRepeat],
            ]) {
                button.reactive = Boolean(enabled);
                button.opacity = enabled ? 255 : 110;
            }
        }
        this._lines = this._track ? this._syncedLines(track, state.lyrics) : [];
        this._lyrics.visible = this._lines.length > 0;
        this.actor.visible = Boolean(this._track);
        this._syncProgress();
        return this.actor.visible;
    }

    queueEffects() {
        if (this._effectsIdle || !this.actor.mapped)
            return;
        this._effectsIdle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._effectsIdle = 0;
            this._placeEffects();
            return GLib.SOURCE_REMOVE;
        });
    }

    _placeEffects() {
        if (!this.actor.mapped)
            return;
        const [width, height] = this.actor.get_allocation_box().get_size();
        const [stageX, stageY] = this.actor.get_transformed_position();
        if (![stageX, stageY, width, height].every(Number.isFinite) || width <= 0 || height <= 0)
            return;
        const radius = this._surface.get_theme_node().get_border_radius(St.Corner.TOPLEFT);
        this._backdrop.place({stageX, stageY, width, height, left: 0, right: width,
            radius, crown: radius, reach: 4, open: 1});
        // Keep the light source inside the lower edge, with its halo spilling below.
        this._glow.set_position(width * 0.14, height - 5);
        this._glow.set_size(width * 0.72, 5);
    }

    async _updateGlow(path) {
        const key = coverKey(path);
        if (key === this._glowKey)
            return;
        this._glowKey = key;
        this._surface.style = null;
        this._glow.style = null;
        if (!key)
            return;
        const cover = await smallCover(path);
        if (key !== this._glowKey)
            return;
        const tint = vividColorOfFile(cover);
        if (!tint)
            return;
        // Keep the title on a dark surface and concentrate the cover colour below the controls.
        const glow = tint.map(channel => Math.round(channel * 255)).join(', ');
        const base = tint.map((channel, index) => Math.round(channel * 92 + [20, 24, 32][index])).join(', ');
        this._surface.style = `
            background-gradient-direction: vertical;
            background-gradient-start: rgba(18, 25, 36, 0.44);
            background-gradient-end: rgba(${base}, 0.52);
        `;
        this._glow.style = `background-color: rgba(${glow}, 0.20);
            box-shadow: 0 5px 14px 3px rgba(${glow}, 0.86);`;
    }

    _syncedLines(track, lyrics) {
        if (lyrics?.status !== 'synced')
            return [];
        // The daemon publishes track metadata and lyrics separately. Drop the old lyrics during a track change.
        // The final part of the daemon's key is the track duration rounded to seconds.
        const prefix = `${track.artist}\u001f${track.title}\u001f${track.album ?? ''}\u001f`;
        if (!lyrics.track?.startsWith(prefix))
            return [];
        const seconds = lyrics.track.slice(prefix.length);
        return /^\d+$/.test(seconds) && Math.abs(Number(seconds) - Playback.lengthMs(track) / 1000) <= 0.5
            ? lyrics.lines ?? [] : [];
    }

    _refreshProgress() {
        const length = Playback.lengthMs(this._track);
        const position = Playback.positionMs(this._track);
        this._progress.visible = length > 0;
        if (length > 0)
            this._progress.value = position / length;
        this._times.text = length > 0 ? `${duration(position)} / ${duration(length)}` : duration(position);
        if (this._lyrics.visible) {
            const index = Playback.lineIndexAt(this._lines, position);
            const singleLine = line => line?.text.replace(/\s+/g, ' ').trim() ?? '';
            this._lyric.text = singleLine(this._lines[index]);
            this._nextLyric.text = singleLine(this._lines[index + 1]);
        }
    }

    _syncProgress() {
        if (!this.actor.mapped || !this._track) {
            this._stopTimer();
            return;
        }
        this._refreshProgress();
        if (!Playback.isPlaying(this._track))
            this._stopTimer();
        else if (!this._timer) {
            this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 250, () => {
                this._refreshProgress();
                return GLib.SOURCE_CONTINUE;
            });
        }
    }

    _stopTimer() {
        if (this._timer) {
            GLib.source_remove(this._timer);
            this._timer = 0;
        }
    }
}
