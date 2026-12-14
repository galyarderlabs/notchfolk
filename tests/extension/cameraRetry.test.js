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
