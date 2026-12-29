// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// The camera's retry exists for the slow camera at login: the daemon probes at
// start-up, answers "no camera" before it appears, and only re-probes inside
// StartPreview. A retry that goes through the page's availability check never
// reaches the daemon — the first cut of this fix did exactly that, and its timer
// fired ten times doing nothing while the page stayed black.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const page = () => readFileSync(resolve(root, 'gnome-extension/src/pages/camera.js'), 'utf8');

test('the camera retry asks the daemon even when the state says there is no camera', () => {
    const source = page();
    assert.ok(source.includes('this._startPreview({again: true});'),
        'the retry must ask with the flag that gets past the availability check');
    assert.ok(/async _startPreview\(\{again = false\} = \{\}\)/.test(source),
        '_startPreview must take the retry flag');
    assert.ok(source.includes('if (!again && !state?.available)'),
        'the availability check must let the retry through');
});

test('the retry is bounded and ends with the page or with a running preview', () => {
    const source = page();
    assert.ok(source.includes('if (this._retries >= RETRIES)'), 'the asks must be bounded');
    assert.ok(source.includes("this.cancel('retry');"), 'the pending ask must go with the page');
    assert.ok(source.includes('if (this.daemon.state.camera?.preview)'),
        'a preview that runs must end the retries');
});

test('a successful retry restores the view before a delayed state update', async () => {
    const source = page();
    const start = source.indexOf('    async _startPreview({again = false} = {}) {');
    const end = source.indexOf('\n    /** One frame into the image content', start);
    const method = source.slice(start, end);
    const Camera = new Function('asPath', `return class { ${method} }`)(
        answer => Array.isArray(answer) ? answer[0] : answer);
    let resolveStart;
    const camera = new Camera();
    Object.assign(camera, {
        active: true,
        _destroyed: false,
        _previewStarting: false,
        _retry: {reactive: true, can_focus: true},
        _statusPill: {visible: true},
        daemon: {
            state: {camera: {available: false}},
            attempt: () => new Promise(resolve => { resolveStart = resolve; }),
        },
        _showPreview() { this._statusPill.visible = false; },
        _syncActions() { this.actionsSynced = true; },
        _tickPreview() { this.previewTicked = true; },
    });

    const started = camera._startPreview({again: true});
    assert.equal(camera._retry.reactive, false);
    resolveStart({result: ['/tmp/camera-preview.jpg']});
    await started;
    assert.equal(camera._retry.reactive, true);
    assert.equal(camera._path, '/tmp/camera-preview.jpg');
    assert.equal(camera._statusPill.visible, false);
    assert.equal(camera.actionsSynced, true);
    assert.equal(camera.previewTicked, true);
});
