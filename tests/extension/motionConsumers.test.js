// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import {SWAP_SCALE, TOUCH} from '../../gnome-extension/src/motion.js';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');

function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

function functionSource(source, name) {
    const match = new RegExp(`(?:export )?function ${name}\\(`).exec(source);
    assert.ok(match, `missing function: ${name}`);
    const end = source.indexOf('\n}\n', match.index);
    assert.notEqual(end, -1, `unclosed function: ${name}`);
    return source.slice(match.index, end + 3).replace('export ', '');
}

test('growth-linked consumers use paced timing while independent timers keep their own time', () => {
    const island = read('src/island.js');
    assert.match(island, /import \{GENTLE, paced\} from '\.\/motion\.js';/);
    assert.match(island, /duration: paced\(FADE_OUT\)/);
    assert.match(island, /duration: paced\(FADE_IN\)/);
    assert.match(island, /duration: paced\(GLIDE_MS\)/);
    assert.match(island, /px\(NUDGE_VELOCITY\) \* GENTLE\.pace/);

    const expanded = read('src/expanded.js');
    assert.match(expanded, /import \{paced\} from '\.\/motion\.js';/);
    assert.match(expanded, /paced\(SLIDE_DURATION\)/);
    assert.match(expanded, /paced\(OPEN_WARM_MS \* 2\)/);
    assert.match(expanded, /ms = paced\(OPEN_WARM_MS\)/);

    const peek = read('src/peek.js');
    assert.match(peek, /delay: paced\(MOTION_DELAY\)/);
    assert.match(peek, /delay: paced\(LEVEL_DELAY\)/);
    assert.match(read('src/widgets.js'), /Math\.min\(delay, paced\(RISE_DELAY\)\)/);

    const controller = read('src/controller.js');
    assert.match(controller, /import \{paced\} from '\.\/motion\.js';/);
    assert.match(controller, /paced\(WARM_AFTER_CLOSE_MS\)/);
    assert.match(controller, /paced\(CAPTURE_WAIT_MS\)/);
    assert.doesNotMatch(controller, /paced\(WARM_GAP_MS\)/);
    assert.doesNotMatch(controller, /paced\(WARM_AFTER_UNLOCK_MS\)/);
    assert.match(controller, /_later\('warm', WARM_STEP_MS/);
});

test('settle exposes geometric rest and finishes split-pill separation', () => {
    const island = read('src/island.js');
    assert.match(island, /get nearRest\(\)/);
    assert.match(island, /Math\.abs\(spring\.value - spring\.target\) <= px\(1\.5\)/);
    const settle = method(island, 'settle({views = false} = {}) {');
    assert.match(settle, /this\._splitTimeline\?\.stop\(\);/);
    assert.match(settle, /this\._splitParted = 1;/);
});

test('capture retries until rest, waits for after-paint once, and cleans up', () => {
    const controller = read('src/controller.js');
    const captureAtRest = method(controller, '_captureAtRest(tries = CAPTURE_TRIES) {');
    const scheduled = [];
    const stage = {
        connect(signal, callback) {
            assert.equal(signal, 'after-paint');
            this.callback = callback;
            this.connections = (this.connections ?? 0) + 1;
            return 42;
        },
        disconnect(id) {
            assert.equal(id, 42);
            this.disconnected = (this.disconnected ?? 0) + 1;
        },
        queue_redraw() {
            this.redraws = (this.redraws ?? 0) + 1;
        },
    };
    const {_captureAtRest} = runInNewContext(`({${captureAtRest}})`, {CAPTURE_TRIES: 60, global: {stage}});
    const context = {
        _captureAtRest,
        _captureDrawn: 0,
        _island: {
            nearRest: false,
            settle(options) {
                this.options = options;
            },
        },
        _later(name, ms, callback) {
            scheduled.push({name, ms, callback});
        },
        _capture() {
            this.captured = (this.captured ?? 0) + 1;
        },
    };

    _captureAtRest.call(context, 1);
    assert.equal(scheduled.length, 1);
    assert.equal(scheduled[0].ms, 16);
    assert.equal(context._island.options, undefined);
    assert.equal(context.captured, undefined);

    context._island.nearRest = true;
    scheduled.shift().callback();
    assert.equal(context._island.options?.views, true);
    assert.equal(stage.connections, 1);
    assert.equal(stage.redraws, 1);
    assert.equal(context._captureDrawn, 42);
    assert.equal(context.captured, undefined);

    _captureAtRest.call(context, 0);
    assert.equal(stage.connections, 1, 'an existing after-paint handler is reused');
    stage.callback();
    assert.equal(stage.disconnected, 1);
    assert.equal(context._captureDrawn, 0);
    assert.equal(scheduled.at(-1).ms, 0);
    scheduled.at(-1).callback();
    assert.equal(context.captured, 1);
});

test('widget timing, mapped-motion, and rest helpers use Clutter property names', () => {
    const source = read('src/widgets.js');
    const timed = runInNewContext(`(${functionSource(source, 'timed')})`, {
        Clutter: {AnimationMode: {EASE_OUT_QUAD: 7}},
    });
    assert.deepEqual({...timed({ms: 80, curve: 'EASE_OUT_QUAD'})}, {duration: 80, mode: 7});
    const moves = runInNewContext(`(${functionSource(source, 'moves')})`, {
        St: {Settings: {get: () => ({enable_animations: true})}},
    });
    assert.equal(moves({mapped: true}), true);
    assert.equal(moves({mapped: false}), false);
    const restsAt = runInNewContext(`(${functionSource(source, 'restsAt')})`, {});
    let property = null;
    const actor = {scale_x: 1, get_transition: name => (property = name) && null};
    assert.equal(restsAt(actor, 'scale_x', 1), true);
    assert.equal(property, 'scale-x');
    actor.get_transition = () => ({});
    assert.equal(restsAt(actor, 'scale_x', 1), false);
});

test('pressable and tap dip and rise with Notchfolk-owned press state', () => {
    const source = read('src/widgets.js');
    const names = ['restsAt', 'timed', 'moves', 'pressable', 'tap', 'dip', 'rise'];
    const context = {
        Clutter: {AnimationMode: new Proxy({}, {get: (_target, name) => name}), get_current_event: () => null},
        St: {Settings: {get: () => ({enable_animations: true})}},
        PRESS_DIM: 185,
        TOUCH,
        eventActor: () => null,
        held: button => button.has_style_pseudo_class('active'),
        pressScale: () => 0.96,
        uiScale: () => 1,
    };
    const {pressable, tap} = runInNewContext(`${names.map(name => functionSource(source, name)).join('\n')}\n({pressable, tap})`, context);
    let active = false;
    let listener;
    const child = {
        mapped: true, width: 100, height: 20, scale_x: 1, scale_y: 1, opacity: 255,
        set_pivot_point() {},
        get_transition: () => null,
        ease(props) { this.lastEase = props; },
    };
    const button = {
        child,
        connect: (_signal, callback) => (listener = callback),
        has_style_pseudo_class: () => active,
    };
    pressable(button);
    active = true;
    listener();
    const dip = button._notchfolkDip;
    const press = child.lastEase;
    assert.ok(dip);
    assert.equal(press.scale_x, 0.96);
    active = false;
    listener();
    child.scale_x = 0.96;
    press.onStopped(true);
    assert.equal(button._notchfolkDip, null);
    assert.equal(child.lastEase.scale_x, 1);
    child.scale_x = 1;
    tap(button);
    assert.ok(button._notchfolkDip);
    const current = button._notchfolkDip;
    child.scale_x = 0.96;
    tap(button);
    assert.equal(button._notchfolkDip, current);
    assert.doesNotMatch(source, /_isle/);
});

test('popIn and reveal share touch timing and Notchfolk-owned reveal state', () => {
    const source = read('src/widgets.js');
    const context = {SWAP_SCALE, TOUCH, timed: ({ms}) => ({duration: ms})};
    const popIn = runInNewContext(`(${functionSource(source, 'popIn')})`, context);
    const actor = {
        set_pivot_point() {},
        set(props) { Object.assign(this, props); },
        ease(props) { this.lastEase = props; },
    };
    popIn(actor);
    assert.equal(actor.opacity, 0);
    assert.equal(actor.scale_x, SWAP_SCALE);
    assert.equal(actor.lastEase.duration, TOUCH.iconIn.ms);
    const reveal = runInNewContext(`(${functionSource(source, 'reveal')})`, context);
    const shown = {
        visible: false,
        opacity: 255,
        show() { this.visible = true; },
        ease(props) { this.lastEase = props; },
    };
    reveal(shown, true);
    assert.equal(shown._notchfolkRevealed, true);
    assert.equal(shown.visible, true);
    assert.equal(shown.opacity, 0);
    shown.lastEase.onComplete();
    assert.equal(shown.visible, true);
    const ease = shown.lastEase;
    reveal(shown, true);
    assert.equal(shown.lastEase, ease);
    reveal(shown, false);
    shown.lastEase.onComplete();
    assert.equal(shown.visible, false);
});

test('swapIcon keeps the newest icon and setButtonIcon delegates to it', () => {
    const source = read('src/widgets.js');
    const pops = [];
    const swapIcon = runInNewContext(`(${functionSource(source, 'swapIcon')})`, {
        moves: () => true,
        timed: ({ms}) => ({duration: ms}),
        popIn: actor => pops.push(actor),
        SWAP_SCALE,
        TOUCH,
    });
    const picture = {};
    const gicon = name => ({name, equal: other => other?.name === name});
    const newest = gicon('newest');
    const sign = {
        gicon: gicon('old'),
        set_pivot_point() {},
        ease(props) { this.lastEase = props; },
        get_stage: () => ({}),
        get_first_child: () => picture,
        connect: (_signal, callback) => (sign.read = callback) && 7,
        disconnect() {},
    };
    swapIcon(sign, gicon('new'));
    const outgoing = sign.lastEase;
    swapIcon(sign, newest);
    assert.equal(sign._notchfolkNext, newest);
    outgoing.onStopped();
    assert.equal(sign.gicon, newest);
    assert.equal(sign._notchfolkNext, null);
    assert.equal(typeof sign.read, 'function');
    sign.read();
    assert.deepEqual(pops, [sign]);
    assert.match(source, /export function setButtonIcon\(button, iconName, options\) \{\n    swapIcon\(button\.child, icon\(iconName\), options\);/);
    assert.doesNotMatch(source, /_isle/);
});

test('reflow slides retained children and fades in new ones', () => {
    const source = read('src/widgets.js');
    const slides = [];
    const reflow = runInNewContext(`(${functionSource(source, 'reflow')})`, {
        moves: () => true,
        slideBy: (...args) => slides.push(args),
        timed: ({ms}) => ({duration: ms}),
        TOUCH,
    });
    const child = (before, after) => ({
        visible: true,
        allocation: {x1: before},
        translation_x: 0,
        get_allocation_box: () => ({x1: after}),
        ease(props) { this.lastEase = props; },
    });
    const a = child(0, 100), b = child(100, 0), c = child(200, 200);
    let children = [a, b];
    const box = {get_children: () => children};
    reflow(box, () => (children = [b, a, c]));
    assert.deepEqual(slides.map(([actor, axis, from, to]) => [actor, axis, from, to]), [[b, 'x', 100, 0], [a, 'x', -100, 0]]);
    assert.equal(c.opacity, 0);
    assert.equal(c.lastEase.opacity, 255);
    assert.equal(c.lastEase.duration, TOUCH.appear.ms);
});

test('Slider direct input cancels glide and destroyed timelines stop', () => {
    const source = read('src/widgets.js');
    assert.match(source, /glides\(this\._width \* \(this\._value - this\._drawn\), shownFor\)/);
    assert.match(source, /_glideThere\(\)/);
    assert.match(source, /this\._glide\?\.stop\(\);/);
    const put = runInNewContext(`({${method(source, '_put(value) {')}})._put`, {});
    let stopped = 0, relaid = 0;
    const slider = {_glide: {stop: () => stopped++}, queue_relayout: () => relaid++};
    put.call(slider, 1.5);
    assert.equal(stopped, 1);
    assert.equal(relaid, 1);
    assert.equal(slider._value, 1);
    assert.equal(slider._drawn, 1);
    const moveTo = runInNewContext(`({${method(source, '_moveTo(event) {')}})._moveTo`, {});
    const emitted = [];
    const direct = {
        _value: 0.5,
        width: 200,
        transform_stage_point: () => [true, 50],
        _put(value) { this._value = value; this.put = value; },
        emit: (signal, value) => emitted.push([signal, value]),
    };
    moveTo.call(direct, {get_coords: () => [50, 0]});
    assert.equal(direct.put, 0.25);
    assert.deepEqual(emitted, [['value-changed', 0.25]]);
    assert.ok(read('src/choices.js').includes("this.connect('destroy', () => this._slide.stop())"));
});

test('Choices replace manual checked grounds without replacing Notchfolk header and page behavior', () => {
    const expanded = read('src/expanded.js');
    assert.ok(expanded.includes("import {Choices} from './choices.js';"));
    assert.ok(expanded.includes('this._choices = this._buildTabs();'));
    assert.ok(expanded.includes('this._tabsBox = this._choices.row;'));
    assert.ok(expanded.includes('this._tabsSlot.add_child(this._choices);'));
    assert.ok(expanded.includes('this._choices.choose(tab);'));
    assert.ok(expanded.includes('reveal(badge,'));
    assert.ok(expanded.includes('soundOnClick(this._recordingButton'));
    assert.ok(expanded.includes('this._clockSlot.add_child(clock);'));
    assert.ok(expanded.includes('this._statusSlot.add_child(status);'));

    const apps = read('src/pages/apps.js');
    assert.ok(apps.includes("import {Choices} from '../choices.js';"));
    assert.ok(apps.includes('this._toggle = new Choices('));
    assert.ok(apps.includes('this._toggle.choose(this._buttons.get(period));'));
    assert.ok(apps.includes('soundOnClick(button, () => this._show(name));'));
    assert.ok(!apps.includes('_syncButtons()'));

    const shelf = read('src/pages/shelf.js');
    assert.ok(shelf.includes('this._tabChoices = new Choices('));
    assert.ok(shelf.includes('this._filterChoices = new Choices('));
    assert.ok(shelf.includes('this._tabChoices.choose(this._tabButtons.get(name));'));
    assert.ok(shelf.includes('this._filterChoices.choose(this._filterButtons.get(kind) ?? null);'));
    assert.ok(shelf.includes('soundOnClick(button, () => this.showTab(name));'));
    assert.ok(shelf.includes('onComplete: () => this.emit(\'helper-area-changed\')'));

    const timer = read('src/pages/timer.js');
    assert.ok(timer.includes('this._presetChoices = new Choices('));
    assert.ok(timer.includes('this._presetChoices.choose(picked === null ? null : this._presets[picked] ?? this._custom);'));
    assert.ok(timer.includes('soundOnClick(button, () => onClick());'));

    const css = read('stylesheet.css');
    for (const selector of ['.notchfolk-tab-lit', '.notchfolk-segment-lit', '.notchfolk-segments', '.notchfolk-timer-preset-lit'])
        assert.ok(css.includes(selector), `${selector} styles the shared lit ground`);
});

test('page controls use shared press, tap, pop, reveal, and icon swaps while preserving Notchfolk controls', () => {
    const contracts = new Map([
        ['src/chat.js', ['pressable(button, {dims: true})', 'tap(run ? this._run : this._deny)']],
        ['src/monthGrid.js', ['pressable(new St.Button({']],
        ['src/pages/call.js', ['pressable(new St.Button({', 'swapIcon(this._mute.sign,']],
        ['src/pages/media.js', ['pressable(new St.Button({', 'swapIcon(this._playerIcon,', '{still: audio.muted === this._muted}']],
        ['src/pages/notifications.js', ['pressable(new St.Button({', '{dims: true}']],
        ['src/pages/timer.js', ['pressable(new St.Button({', 'swapIcon(this._play.sign,']],
        ['src/voice.js', ['pressable(new St.Button({', 'popIn(this._sendButton)', 'popIn(button)']],
    ]);
    for (const [path, tokens] of contracts) {
        const source = read(path);
        for (const token of tokens)
            assert.ok(source.includes(token), `${path} includes ${token}`);
    }
    const chat = read('src/chat.js');
    assert.ok(!chat.includes('scale_x: 0.92'));
    const voice = read('src/voice.js');
    assert.ok(voice.includes('const STILL_WORKING_S = 8;'));
    assert.ok(voice.includes('this._closeButton = iconButton('));
    assert.ok(voice.includes('for (const other of [this._typeButton, this._stop, this._closeButton])'));
});

test('clipboard and file cards reflow while removal and helper behavior stay ordered', () => {
    const clips = read('src/pages/clips.js');
    assert.ok(clips.includes("import {TOUCH} from '../motion.js';"));
    assert.ok(clips.includes('reflow(this._strip, () => this._arrange(keys), card => card._item.id);'));
    assert.ok(clips.includes('if (this._leaving && !hidden)'));
    assert.ok(clips.includes('this._leaving++;'));
    assert.ok(clips.includes('...timed(TOUCH.release), onStopped: () => {'));
    assert.ok(clips.includes('this._leaving--;'));
    const reflowAt = clips.indexOf('reflow(this._strip');
    const queryAt = clips.indexOf('if (this._query)\n            this._search(this._query);');
    assert.ok(reflowAt !== -1, 'the strip reflow is present');
    assert.ok(queryAt !== -1, 'the query search is present');
    assert.ok(reflowAt < queryAt);

    const files = read('src/pages/files.js');
    assert.ok(files.includes('pressable, reflow'));
    assert.ok(files.includes('if (this._helperActive)\n            this._syncTiles(items);\n        else\n            reflow(this._tiles, () => this._syncTiles(items));'));
    assert.ok(files.includes('pressable(new St.Button({'));
    assert.ok(files.includes('}), {dims: true});'));
});

test('usage provider dots update in place when their count is unchanged', () => {
    const source = read('src/pages/usage.js');
    const update = runInNewContext(`({${method(source, '_updateDots(count, index) {')}})._updateDots`, {});
    const dots = [
        {style_class: 'old', accessible_name: ''},
        {style_class: 'old', accessible_name: ''},
    ];
    let destroyed = 0;
    const page = {
        _dots: {
            visible: false,
            get_n_children: () => dots.length,
            get_children: () => dots,
            destroy_all_children: () => destroyed++,
        },
        _providers: () => [{name: 'One'}, {name: 'Two'}],
    };
    update.call(page, 2, 1);
    assert.equal(destroyed, 0);
    assert.equal(page._dots.visible, true);
    assert.deepEqual(dots.map(dot => dot.style_class), ['notchfolk-usage-dot', 'notchfolk-usage-dot shown']);
    assert.deepEqual(dots.map(dot => dot.accessible_name), ['One', 'Two']);
});

test('reminder deletion folds once and restores the row when the daemon refuses', async () => {
    const source = read('src/pages/tasks.js');
    assert.ok(source.includes('this._leaving = new Map();'));
    assert.ok(source.includes("this._leaving.set(task.id, 'ticked');"));
    assert.ok(source.includes("this._leaving.set(task.id, 'deleted');"));
    assert.ok(source.includes('for (const [id, how] of this._leaving)'));
    assert.ok(source.includes("if (how === 'ticked')"));
    assert.ok(source.includes('if (this._leaving.has(task.id))'));
    assert.ok(source.includes('this._syncProgress();'));
    assert.ok(source.includes('this._scheduledRows.add_child(this._scheduledRow(item));'));
    assert.ok(source.includes('row._removeButton = remove;'));
    assert.ok(source.includes('soundOnClick(check,'));

    const remove = runInNewContext(`({${method(source, 'async _remove(task, row) {')}})._remove`, {});
    const task = {id: 7};
    const row = {_folding: false, _key: 'old'};
    let cancelled = null, folded = 0, updated = 0, attempted = 0;
    const page = {
        _leaving: new Map(),
        _gone: new Set([7]),
        _destroyed: false,
        cancel: name => (cancelled = name),
        _fold: () => folded++,
        daemon: {attempt: async () => (attempted++, {result: null})},
        _update: () => updated++,
    };
    await remove.call(page, task, row);
    assert.equal(cancelled, 'leave-7');
    assert.equal(folded, 1);
    assert.equal(attempted, 1);
    assert.equal(updated, 1);
    assert.equal(page._leaving.has(7), false);
    assert.equal(page._gone.has(7), false);
    assert.equal(row._key, null);
    row._folding = true;
    await remove.call(page, task, row);
    assert.equal(attempted, 1, 'a folding row is never deleted twice');
});

test('new Voice work resets both clocks even when its step text is unchanged', () => {
    const source = read('src/voice.js');
    const timing = /if \(WORKING\.includes\(state\.phase\)[\s\S]*?this\._lastPhase = state\.phase;/.exec(source)?.[0];
    assert.ok(timing, 'the working-phase clock block exists');
    assert.ok(timing.includes('this._workingAt = this._stepAt = Date.now() / 1000;'));
    assert.ok(timing.includes('const newStep = step !== this._lastStep;'));
    assert.ok(source.includes('const STILL_WORKING_S = 8;'));
    assert.ok(source.includes('now - this._stepAt > STILL_WORKING_S'));
});

test('file names measure their last word in CSS pixels at the label’s resource scale', () => {
    const files = read('src/pages/files.js');
    const split = runInNewContext(`(${functionSource(files, 'splitAtExtension')})`, {LINE_BREAK: '\u2028'});
    const label = scale => {
        let text = '';
        const layout = {
            set_width() {},
            set_text(value) { text = value; },
            get_pixel_size: () => [text.length * scale, 0],
        };
        return {
            clutter_text: {get_layout: () => ({copy: () => layout})},
            get_resource_scale: () => scale,
        };
    };
    assert.equal(split(label(1), 'abc def.txt', 8), 'abc def.txt');
    assert.equal(split(label(2), 'abcdefg.txt', 8), 'abcdefg.\u2028txt');
    assert.equal(split(label(2), 'abc.txt', 8), 'abc.txt');
});

test('Calendar controls gain press feedback without replacing Notchfolk sounds and account wording', () => {
    const calendar = read('src/pages/calendar.js');
    assert.equal([...calendar.matchAll(/pressable\(new St\.Button\(/g)].length, 7);
    assert.ok(calendar.includes('this._worldStrip = pressable(new St.Button({'));
    assert.ok(calendar.includes('soundOnClick(titleButton, () => this.goToToday());'));
    assert.ok(calendar.includes("label: 'Add calendars in Online Accounts'"));
    assert.ok(calendar.includes('soundOnClick(this._noAccounts'));
});

test('Shelf icons use bag geometry and keep no download-arrow path or upstream identifier', () => {
    const shelf = read('icons/notchfolk-shelf.svg');
    const fill = read('icons/notchfolk-shelf-fill.svg');
    for (const svg of [shelf, fill]) {
        assert.ok(svg.includes('M1.75 8.5L4.05 3.85'));
        assert.ok(!svg.includes('M8 1.8v5.6'));
        assert.ok(!svg.includes('M5.6 5.2'));
        assert.ok(!svg.includes('isle-'));
    }
    assert.ok(fill.includes('M1.75 8.8H4.35'));
});
