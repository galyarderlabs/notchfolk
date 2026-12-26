// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const usage = readFileSync(new URL('../../docs/usage.md', import.meta.url), 'utf8');

test('Usage guide explains Bluetooth battery reporting and the computer-side gateway roles', () => {
    const start = usage.indexOf('## Troubleshooting');
    assert.notEqual(start, -1, 'Usage guide has no troubleshooting section');
    const next = usage.indexOf('\n## ', start + 3);
    const section = usage.slice(start, next === -1 ? undefined : next);
    for (const text of [
        'No battery info',
        'hands-free profile',
        'busctl --system introspect org.bluez /org/bluez/hci0/dev_XX_XX_XX_XX_XX_XX | grep Battery',
        '~/.config/wireplumber/wireplumber.conf.d/51-bt-roles.conf',
        'bluez5.roles = [ a2dp_source hfp_ag hsp_ag ]',
        'systemctl --user restart wireplumber',
        'hfp_hf',
        'hsp_hs',
        'wpctl settings bluetooth.autoswitch-to-headset-profile false',
    ])
        assert.ok(section.includes(text), `troubleshooting lacks ${text}`);
    assert.doesNotMatch(section, /\bIsle\b/);
});
