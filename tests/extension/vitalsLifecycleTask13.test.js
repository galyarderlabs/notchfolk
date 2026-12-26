// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const controller = read('gnome-extension/src/controller.js');
const daemon = read('gnome-extension/src/daemon.js');
const rust = read('crates/notchfolk-daemon/src/vitals.rs');

test('Vitals1 exposes SetConfig and the daemon starts disabled', () => {
    assert.match(daemon, /<method name="SetConfig"><arg name="config" type="s" direction="in"\/><\/method>/);
    assert.match(rust, /enabled: false,\s*interval_seconds: 2/);
    assert.match(rust, /\[1, 2, 5, 10\]\.contains\(&config\.interval_seconds\)/);
});

test('controller sampling unions visible page, Home look, and closed island consumers', () => {
    assert.match(controller, /_vitalsConsumers\(\)/);
    assert.doesNotMatch(controller, /_vitalsSamplingNeeded/);
    assert.match(controller, /page\?\.active && page\?\.visible && page\?\.mapped/);
    assert.match(controller, /home\?\.showsCard\('vitals'\)/);
    assert.match(controller, /get_string\('vitals-closed-island'\)/);
    assert.match(controller, /get_string\('vitals-card-look'\)/);
    assert.match(controller, /this\._mirrors/);
    assert.match(controller, /requiredMetrics\(\{/);
    assert.match(controller, /vitalsConfig\(\{/);
    assert.match(controller, /attemptQuietly\('vitals', 'SetConfig', config\)/);
});

test('visibility, settings, daemon restart, and destruction all resync sampling', () => {
    assert.match(controller, /name === 'vitals'\)\s*this\._syncVitals\(true\)/);
    assert.match(controller, /\['home-cards', 'vitals-closed-island', 'vitals-sample-seconds', 'vitals-card-look', 'vitals-fan',/);
    for (const key of ['vitals-cpu', 'vitals-gpu', 'vitals-memory', 'vitals-network'])
        assert.ok(controller.includes(`'${key}'`), key);
    assert.match(controller, /notify::mapped', \(\) => this\._syncVitals\(\)/);
    assert.match(controller, /for \(const name of \['vitals', 'home'\]\)/);
    assert.match(controller, /_stopVitalsSampling\(\)/);
    assert.match(rust, /_ = wake\.notified\(\) => None/);
    assert.match(rust, /net_before = None;/);
});
