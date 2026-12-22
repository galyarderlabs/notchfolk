// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The island's looks, as Settings offers them and theme.js draws them.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

import * as Theme from '../../gnome-extension/src/theme.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../gnome-extension');

test('the schema offers Black, Glass, Clear Glass and Crystal, Black by default', () => {
    const schema = readFileSync(resolve(root, 'schemas/org.gnome.shell.extensions.notchfolk.gschema.xml'), 'utf8');
    const key = schema.match(/<key name="island-theme"[\s\S]*?<\/key>/)[0];
    assert.deepEqual([...key.matchAll(/<choice value="([^"]+)"\/>/g)].map(m => m[1]), ['black', 'glass', 'clear', 'crystal']);
    assert.match(key, /<default>'black'<\/default>/);
});

test('glass, clear and crystal show what is behind them; black, and any name it doesn\'t know, is solid black', () => {
    for (const name of ['glass', 'clear', 'crystal']) {
        Theme.setTheme(name);
        assert.equal(Theme.translucent(), true);
        assert.ok(Theme.blur());
    }
    for (const name of ['black', 'gnome', '']) {
        Theme.setTheme(name);
        assert.equal(Theme.translucent(), false);
        assert.equal(Theme.blur(), null);
        assert.deepEqual(Theme.fill(), [0, 0, 0, 1]);
    }
});

test('clear glass keeps Notchfolk\'s blur while letting more of the backdrop through than glass', () => {
    // How light a mid-grey backdrop ends up, after the tone and the fill (as glass.js draws it).
    const tone = () => {
        const b = Theme.blur(), [r, , , a] = Theme.fill();
        const toned = b.lo + b.span * 0.3 ** b.gamma;
        return toned * (1 - a) + r * a;
    };
    Theme.setTheme('glass', 0);
    const glassRadius = Theme.blur().radius;
    const glassTone = tone();
    // The tint is Glass's alone: even at 100, clear glass is its one fixed look.
    Theme.setTheme('clear', 100);
    assert.equal(Theme.blur().radius, glassRadius);
    assert.ok(tone() > glassTone);
    assert.ok(Theme.fill()[3] < 0.1);
});

test('crystal has no smoke, keeps colour, and adds ripples and a round bezel', () => {
    Theme.setTheme('glass', 0);
    const glass = Theme.blur();
    for (const tint of [0, 100]) {
        Theme.setTheme('crystal', tint);
        const blur = Theme.blur();
        assert.equal(Theme.fill()[3], 0);
        assert.deepEqual([blur.lo, blur.span, blur.gamma, blur.small, blur.large, blur.brightness], [0, 1, 1, 1, 1, 1]);
        assert.ok(blur.knee >= 0.25 && blur.deep > 0.5);
        assert.ok(blur.radius >= 10 && blur.radius < glass.radius);
        assert.ok(blur.frost > 0 && blur.ripple > blur.frost);
        assert.ok(blur.lens > 0 && blur.band >= blur.lens && blur.spread > 0);
        assert.ok(Theme.edge().top > Theme.edge().bottom);
    }
});

test('white text keeps contrast on Crystal over a white page', () => {
    const toned = light => {
        const blur = Theme.blur(), [r, , , alpha] = Theme.fill();
        const hold = Math.min(1, Math.max(0, (light - blur.knee) / (1 - blur.knee)));
        const value = blur.lo + blur.span * light ** blur.gamma * (1 - blur.deep * hold * hold * (3 - 2 * hold));
        return value * (1 - alpha) + r * alpha;
    };
    const luminance = value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    Theme.setTheme('crystal');
    for (let light = 0; light <= 1; light += 0.05) {
        const contrast = 1.05 / (luminance(toned(light)) + 0.05);
        assert.ok(contrast >= 4.5, `Crystal over backdrop ${light.toFixed(2)}: ${contrast.toFixed(1)}:1`);
    }
});

test('Glass and Clear Glass have no ripples', () => {
    for (const [name, tint] of [['glass', 0], ['glass', 100], ['clear', 0]]) {
        Theme.setTheme(name, tint);
        assert.equal(Theme.blur().frost ?? 0, 0);
    }
});

test('the glass tint runs from clear glass to dark smoked glass, still blurred', () => {
    // How light a mid-grey backdrop ends up, after the tone and the smoke (as glass.js draws it).
    const tone = () => {
        const b = Theme.blur(), [r, , , a] = Theme.fill();
        const toned = b.lo + b.span * 0.3 ** b.gamma;
        return toned * (1 - a) + r * a;
    };
    Theme.setTheme('glass', 0);
    const clear = [...Theme.fill()], light = tone();
    assert.ok(Theme.blur());
    Theme.setTheme('glass', 100);
    assert.ok(Theme.blur() && tone() < light * 0.7);
    Theme.setTheme('glass', 50);
    const mid = tone();
    Theme.setTheme('glass', 100);
    assert.ok(mid < light && mid > tone());
    Theme.setTheme('black', 100);
    assert.deepEqual(Theme.fill(), [0, 0, 0, 1]);
    Theme.setTheme('glass', 0);
    assert.deepEqual(Theme.fill(), clear);
});

test('a dock look has its own tint without changing the island, and followed glass wins', () => {
    assert.equal(typeof Theme.lookOf, 'function', 'lookOf is available for independent surfaces');
    Theme.setFollowed(null);
    Theme.setTheme('black');
    const dock = Theme.lookOf('glass', 100);
    assert.ok(dock.blur);
    assert.equal(Theme.name(), 'black');
    assert.equal(Theme.blur(), null);
    assert.equal(Theme.lookOf('clear', 100).blur.radius, Theme.lookOf('clear', 0).blur.radius);
    Theme.setFollowed({color: [1, 1, 1, 0.5], radius: 18, brightness: 0.9});
    assert.equal(Theme.lookOf('black').name, 'followed');
    Theme.setFollowed(null);
});
