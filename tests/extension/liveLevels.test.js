// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const controller = read('src/controller.js');

function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

class FakeSignals {
    constructor() {
        this.handlers = new Map();
        this.nextId = 1;
    }

    connect(signal, callback) {
        const id = this.nextId++;
        this.handlers.set(id, {signal, callback});
        return id;
    }

    disconnect(id) {
        this.handlers.delete(id);
    }

    emit(signal, ...args) {
        for (const {signal: watched, callback} of [...this.handlers.values()]) {
            if (watched === signal)
                callback(this, ...args);
        }
    }
}

class EventEmitter extends FakeSignals {
    disconnectAll() {
        this.handlers.clear();
    }
}

function audioHarness() {
    const clock = {ms: 5000};
    const idle = new Map();
    let nextIdle = 1;
    const GLib = {
        PRIORITY_DEFAULT: 0,
        SOURCE_REMOVE: false,
        get_monotonic_time: () => clock.ms * 1000,
        idle_add(_priority, callback) {
            const id = nextIdle++;
            idle.set(id, callback);
            return id;
        },
        source_remove(id) {
            idle.delete(id);
        },
    };
    const sink = new FakeSignals();
    Object.assign(sink, {
        volume: 50,
        is_muted: false,
        port: 'analog-output-headphones',
        formFactor: 'external',
        get_port() {
            return {port: this.port};
        },
        get_form_factor() {
            return this.formFactor;
        },
        push_volume() {},
        change_is_muted(muted) {
            this.is_muted = muted;
        },
    });
    const mixer = new FakeSignals();
    Object.assign(mixer, {
        allowAbove100: false,
        sink,
        lookup_output_id: () => null,
        get_default_sink() {
            return this.sink;
        },
        get_vol_max_norm: () => 100,
        get_vol_max_amplified: () => 150,
        lookup_device_from_stream: () => ({get_description: () => 'Headphones', get_id: () => 1}),
        change_output() {},
    });
    const sound = {allowAbove100: false};
    class Settings {
        get_boolean(key) {
            assert.equal(key, 'allow-volume-above-100-percent');
            return sound.allowAbove100;
        }
    }
    const source = read('src/audio.js').replace(/^import .*$/gm, '').replace('export class AudioOutputs', 'class AudioOutputs');
    const {AudioOutputs} = runInNewContext(`${source}; ({AudioOutputs})`, {
        Signals: {EventEmitter},
        GLib,
        Gio: {Settings},
        getMixerControl: () => mixer,
    });
    const audio = new AudioOutputs();
    const runIdle = () => {
        const pending = [...idle.entries()];
        idle.clear();
        for (const [, callback] of pending)
            callback();
    };
    return {audio, clock, idle, mixer, runIdle, sink, sound};
}

test('audio level changes wait for the mixer idle, fire once per level, and clean up', () => {
    const {audio, clock, idle, mixer, runIdle, sink} = audioHarness();
    let changed = 0;
    let levels = 0;
    audio.connect('changed', () => changed++);
    audio.connect('level-changed', () => levels++);

    clock.ms = 6001;
    sink.volume = 60;
    sink.emit('notify::volume');
    assert.equal(changed, 1);
    assert.equal(levels, 0);
    assert.equal(idle.size, 1);
    runIdle();
    assert.equal(levels, 1);

    sink.emit('notify::volume');
    runIdle();
    assert.equal(levels, 1, 'the mixer repeating one level is deduplicated');
    sink.volume = 61;
    sink.emit('notify::volume');
    runIdle();
    assert.equal(levels, 2);
    clock.ms = 7002;
    sink.is_muted = true;
    sink.emit('notify::is-muted');
    runIdle();
    assert.equal(levels, 3);

    sink.volume = 62;
    sink.emit('notify::volume');
    assert.equal(idle.size, 1);
    audio.destroy();
    assert.equal(idle.size, 0);
    assert.equal(sink.handlers.size, 0);
    assert.equal(mixer.handlers.size, 0);
    runIdle();
    assert.equal(levels, 3);
});

test('a new output or port establishes a quiet baseline before later changes are told', () => {
    const {audio, clock, mixer, runIdle, sink: oldSink} = audioHarness();
    const sink = new FakeSignals();
    Object.assign(sink, {
        volume: 65,
        is_muted: false,
        port: 'analog-output-headphones',
        get_port() { return {port: this.port}; },
        get_form_factor: () => 'external',
    });
    let levels = 0;
    audio.connect('level-changed', () => levels++);
    clock.ms = 0;
    mixer.sink = sink;
    mixer.emit('default-sink-changed');
    assert.equal(oldSink.handlers.size, 0, 'the previous output is unwatched');

    sink.volume = 70;
    sink.emit('notify::volume');
    clock.ms = 500;
    runIdle();
    assert.equal(levels, 0, 'the volume a new output arrives with is not a user change');
    sink.volume = 71;
    sink.emit('notify::volume');
    clock.ms = 1001;
    runIdle();
    assert.equal(levels, 1);

    clock.ms = 2000;
    sink.port = 'analog-output-speaker';
    sink.emit('notify::port');
    sink.volume = 75;
    sink.emit('notify::volume');
    clock.ms = 2500;
    runIdle();
    assert.equal(levels, 1, 'a port change also starts a new settling window');
    sink.volume = 76;
    sink.emit('notify::volume');
    clock.ms = 3002;
    runIdle();
    assert.equal(levels, 2);
    audio.destroy();
});

test('audio exposes the amplified maximum and labels only external output ports', () => {
    const {audio, mixer, sink, sound} = audioHarness();
    assert.equal(audio.maxVolume, 1);
    sound.allowAbove100 = true;
    assert.equal(audio.maxVolume, 1.5);
    assert.equal(mixer.get_vol_max_amplified() / mixer.get_vol_max_norm(), audio.maxVolume);
    assert.equal(audio.levelLabel, 'Headphones');

    sink.formFactor = 'internal';
    assert.equal(audio.levelLabel, null);
    sink.formFactor = 'external';
    sink.port = 'analog-output-speaker';
    assert.equal(audio.levelLabel, null);
    sink.port = 'analog-output';
    assert.equal(audio.levelLabel, null);
    sink.port = '[OUT] Speaker';
    assert.equal(audio.levelLabel, null);
    sink.port = '[OUT] Handset';
    assert.equal(audio.levelLabel, null);
    audio.destroy();
});

function osdAlert(gicon, text, level, maxLevel) {
    const iconName = gicon?.get_names?.()[0] ?? '';
    const title = iconName.startsWith('audio-volume') ? 'Volume' : iconName.startsWith('display-brightness') ? 'Brightness' : text;
    const hasLevel = typeof level === 'number';
    return {
        key: 'osd',
        title,
        level: hasLevel ? Math.min(level / (maxLevel || 1), 1) : null,
        levelText: hasLevel ? `${Math.round(level * 100)}%` : null,
        duration: 1500,
        volume: title === 'Volume' ? {muted: iconName.includes('muted')} : undefined,
    };
}

function controllerOsdHarness() {
    class ThemedIcon {
        constructor({name}) {
            this.name = name;
        }

        get_names() {
            return [this.name];
        }
    }
    const methods = runInNewContext(`({${method(controller, '_onLevelChanged() {')}, ${method(controller, '_postOsd(icon, label, level, maxLevel) {')}})`, {
        Alerts: {osd: osdAlert},
        Gio: {ThemedIcon},
    });
    const page = {
        _alert: null,
        _osdAsked: null,
        _audio: {iconName: 'audio-volume-high-symbolic', levelLabel: 'Headphones', muted: false, volume: 1.2, maxVolume: 1.5},
        _island: {nudges: 0, nudge() { this.nudges++; }},
        posted: [],
        _post(alert) {
            this._alert = alert;
            this.posted.push(alert);
        },
        _showOsd(...args) {
            this._postOsd(...args);
        },
        ...methods,
    };
    return page;
}

test('live mixer levels become volume alerts without duplicating the volume keys OSD', () => {
    const page = controllerOsdHarness();
    page._onLevelChanged();
    assert.equal(page.posted.length, 1);
    assert.equal(page.posted[0].title, 'Volume');
    assert.ok(Math.abs(page.posted[0].level - 0.8) < 1e-12);
    assert.equal(page.posted[0].levelText, '120%');
    assert.equal(page._osdAsked, null, 'a mixer change must not arm the keys repeat-at-limit nudge');

    page._onLevelChanged();
    assert.equal(page.posted.length, 1, 'the keys already showed this exact level and mute state');
    page._audio.iconName = 'audio-volume-muted-symbolic';
    page._audio.muted = true;
    page._onLevelChanged();
    assert.equal(page.posted.length, 2);
    assert.equal(page.posted[1].level, 0);
    assert.equal(page.posted[1].volume.muted, true);
});

test('only a repeated volume-key request at a limit nudges the island', () => {
    const page = controllerOsdHarness();
    const icon = {get_names: () => ['audio-volume-muted-symbolic']};
    page._postOsd(icon, null, 0, 1);
    page._postOsd(icon, null, 0, 1);
    assert.equal(page._island.nudges, 1);
    page._onLevelChanged();
    assert.equal(page._island.nudges, 1, 'the mixer notification deduplicates instead of nudging again');
});

function lockHarness({locked = true, replace = true, multiple = false} = {}) {
    const timers = new Map();
    let nextTimer = 1;
    const events = [];
    const GLib = {
        PRIORITY_DEFAULT: 0,
        SOURCE_REMOVE: false,
        timeout_add(_priority, ms, callback) {
            const id = nextTimer++;
            timers.set(id, {ms, callback});
            return id;
        },
        source_remove(id) {
            timers.delete(id);
        },
    };
    class Bin {
        constructor(properties) {
            Object.assign(this, properties);
            this.destroyed = false;
        }
        show() { this.visible = true; }
        hide() { this.visible = false; }
        set(properties) { Object.assign(this, properties); }
        set_size(width, height) { this.width = width; this.height = height; }
        set_position(x, y) { this.x = x; this.y = y; }
        remove_all_transitions() { this.transitionsRemoved = (this.transitionsRemoved ?? 0) + 1; }
        ease(properties) { this.lastEase = properties; }
        destroy() { this.destroyed = true; }
    }
    class PeekView {
        constructor() {
            this.preferredWidth = 200;
            this.preferredHeight = 40;
        }
        setAlert(alert, _target, options) {
            this.alert = alert;
            this.options = options;
        }
    }
    class OsdHook {
        constructor(handler) {
            this.handler = handler;
            this.destroyed = false;
            events.push('hook+');
        }
        destroy() {
            this.destroyed = true;
            events.push('hook-');
        }
    }
    const monitor = {x: -1920, y: 30, width: 1280};
    const Main = {
        layoutManager: {
            primaryMonitor: monitor,
            primaryIndex: 0,
            monitors: multiple ? [monitor, {x: 0, y: 0, width: 1920}] : [monitor],
            addTopChrome(pill) { events.push('chrome+'); },
        },
        sessionMode: {isLocked: locked},
    };
    const source = read('src/lockLevel.js').replace(/^import .*$/gm, '').replace('export class LockLevel', 'class LockLevel');
    const {LockLevel} = runInNewContext(`${source}; ({LockLevel})`, {
        Alerts: {osd: osdAlert},
        Clutter: {ActorAlign: {FILL: 1}, AnimationMode: {EASE_OUT_CUBIC: 1, EASE_IN_CUBIC: 2}},
        GLib,
        Main,
        OsdHook,
        PeekView,
        St: {Bin},
        Theme: {setTheme: name => events.push(`theme:${name}`)},
        px: value => value,
        MARGIN: 6,
        COME_MS: 260,
        GO_MS: 200,
    });
    const settings = {get_boolean: key => key === 'replace-osd' ? replace : false};
    const lock = new LockLevel(settings);
    const volume = {get_names: () => ['audio-volume-high-symbolic']};
    const brightness = {get_names: () => ['display-brightness-symbolic']};
    return {brightness, events, lock, Main, monitor, settings, timers, volume};
}

test('lock levels show only Volume and Brightness in one black pill on the main display', () => {
    const {brightness, events, lock, monitor, timers, volume} = lockHarness({multiple: true});
    assert.equal(lock._pill, null, 'the hook exists before any pill is built');
    const volumeShown = lock._show(volume, 'Speakers', 50, 100, null);
    assert.equal(Array.isArray(volumeShown), true);
    assert.equal(volumeShown[0], 0);
    assert.equal(lock._pill.style_class, 'notchfolk-lock-level');
    assert.equal(lock._pill.x, monitor.x + Math.round((monitor.width - 200) / 2));
    assert.equal(lock._pill.y, monitor.y + 6);
    assert.equal(lock._peek.alert.title, 'Volume');
    assert.equal(lock._peek.alert.level, 0.5);
    assert.equal(lock._peek.options.fresh, true);
    assert.ok(events.includes('theme:black'));
    assert.equal(timers.size, 1);

    const shown = lock._show(brightness, null, 25, 100, {0: {level: 25, maxLevel: 100}, 1: {level: 80, maxLevel: 100}});
    assert.equal(Array.isArray(shown), true);
    assert.equal(shown[0], 0);
    assert.equal(lock._peek.alert.title, 'Brightness');
    assert.equal(lock._peek.alert.level, 0.25);
    assert.equal(timers.size, 1, 'a newer level replaces the old hide timer');

    assert.equal(lock._show({get_names: () => ['network-wireless-symbolic']}, 'Wi-Fi', 50, 100, null), false);
    assert.equal(lock._show(volume, null, null, 100, null), false);
    assert.equal(lock._show(brightness, null, 25, 100, {1: {level: 80, maxLevel: 100}}), false);
    lock.destroy();
});

test('lock levels leave GNOME in control when replacement is off and destroy every owner', () => {
    const {events, lock, timers, volume} = lockHarness({replace: false});
    assert.equal(lock._show(volume, null, 50, 100, null), false);
    assert.equal(lock._pill, null);
    lock.destroy();
    assert.equal(lock._hook.destroyed, true);
    assert.equal(lock._pill, null);
    assert.equal(lock._peek, null);
    assert.equal(timers.size, 0);
    assert.ok(events.includes('hook-'));

    const shown = lockHarness();
    assert.equal(shown.lock._show(shown.volume, null, 50, 100, null), true);
    const pill = shown.lock._pill;
    shown.lock.destroy();
    assert.equal(pill.destroyed, true);
    assert.equal(shown.timers.size, 0);
});

test('controller hands OSD ownership across lock and unlock without two owners', () => {
    const events = [];
    class OsdHook {
        constructor() { events.push('osd+'); }
        destroy() { events.push('osd-'); }
    }
    class LockLevel {
        constructor() { events.push('lock+'); }
        destroy() { events.push('lock-'); }
    }
    const sync = runInNewContext(`({${method(controller, '_syncOsdOwner(locked) {')}})._syncOsdOwner`, {LockLevel, OsdHook});
    const page = {
        _osd: null,
        _lockLevel: null,
        _settings: {},
        _syncTheme() { events.push('theme'); },
    };
    sync.call(page, false);
    assert.equal(Boolean(page._osd), true);
    assert.equal(page._lockLevel, null);
    sync.call(page, false);
    sync.call(page, true);
    assert.equal(page._osd, null);
    assert.equal(Boolean(page._lockLevel), true);
    sync.call(page, true);
    sync.call(page, false);
    assert.equal(Boolean(page._osd), true);
    assert.equal(page._lockLevel, null);
    assert.deepEqual(events, ['osd+', 'osd-', 'lock+', 'lock-', 'theme', 'osd+']);
    assert.ok(controller.includes('this._syncOsdOwner(locked);'));
    assert.ok(controller.includes("this._audio.connect('level-changed', () => this._onLevelChanged());"));
    assert.ok(controller.includes('this._lockLevel?.destroy();'));
    assert.ok(read('stylesheet.css').includes('.notchfolk-lock-level'));
});

test('a mixer echo between limit key presses does not duplicate the nudge', () => {
    const page = controllerOsdHarness();
    const keyIcon = {get_names: () => ['audio-volume-high-symbolic']};
    page._audio = {iconName: 'audio-volume-high-symbolic', levelLabel: 'Headphones', muted: false, volume: 1.5, maxVolume: 1.5};
    page._postOsd(keyIcon, null, 1, 1);
    assert.equal(page._island.nudges, 0);
    page._onLevelChanged();
    assert.equal(page._island.nudges, 0, 'the mixer echo itself must not nudge');
    assert.equal(page._osdAsked, 'Volume 1');
    page._postOsd(keyIcon, null, 1, 1);
    assert.equal(page._island.nudges, 1);
});

test('a mixer change between limit key presses preserves one key repeat', () => {
    const page = controllerOsdHarness();
    const keyIcon = {get_names: () => ['audio-volume-high-symbolic']};
    page._audio = {iconName: 'audio-volume-high-symbolic', levelLabel: 'Headphones', muted: false, volume: 1.2, maxVolume: 1.5};
    page._postOsd(keyIcon, null, 1, 1);
    assert.equal(page._island.nudges, 0);
    page._onLevelChanged();
    assert.equal(page._island.nudges, 0, 'the mixer change itself must not nudge');
    assert.equal(page._osdAsked, 'Volume 1');
    page._postOsd(keyIcon, null, 1, 1);
    assert.equal(page._island.nudges, 1);
});
