// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');

test('Ring can draw a timer hand and gives its track the dial contrast', () => {
    const widgets = read('src/widgets.js');
    assert.ok(widgets.includes('child = null, hand = false'));
    assert.ok(widgets.includes('this._hand = hand;'));
    assert.ok(widgets.includes('this._hand ? 0.34 : this._trackOpacity'));
    assert.ok(widgets.includes('const angle = -Math.PI / 2 + this._progress * 2 * Math.PI;'));
    assert.ok(widgets.includes('cr.moveTo(width / 2 + Math.cos(angle) * inner * 0.12'));
    assert.ok(widgets.includes('cr.lineTo(width / 2 + Math.cos(angle) * inner * 0.72'));
});

test('all closed timer rings are hands and drain by the shared rule, with theme refresh', () => {
    const compact = read('src/compact.js');
    assert.ok(compact.includes("import {leftOf, timerColor as phaseColor} from './timerRules.js';"));
    assert.ok(compact.includes('ring.progress = leftOf(pomodoro, now);'));
    assert.ok(compact.includes('Format.duration(Math.ceil(remaining / 1000) * 1000)'));
    assert.ok(compact.includes('remaining % 1000 + 20'));
    assert.ok(!compact.includes('1 - remaining /'));
    assert.ok(compact.includes('syncTheme() {'));
    for (const name of ['_ring', '_secondRing', '_thirdRing']) {
        const start = compact.indexOf(`this.${name} = new Ring(`);
        assert.ok(start >= 0, `${name} exists`);
        assert.ok(compact.slice(start, compact.indexOf(');', start)).includes('hand: true'), `${name} has a hand`);
    }
});

test('Home and the Timer page share draining progress, phase colour, and theme refresh', () => {
    for (const path of ['src/pages/home.js', 'src/pages/timer.js']) {
        const source = read(path);
        assert.ok(source.includes("import {timerColor} from '../compact.js';"), `${path} shares timerColor`);
        assert.ok(source.includes('leftOf('), `${path} uses the shared draining rule`);
        assert.ok(!source.includes('1 - remaining /'), `${path} no longer fills as elapsed`);
        assert.ok(source.includes('syncTheme'), `${path} refreshes its ring on a look change`);
    }
    assert.ok(read('src/pages/home.js').includes('body.syncTheme = update;'));
});
