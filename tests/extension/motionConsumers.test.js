// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');

function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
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
