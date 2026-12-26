// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');

test('Ring draws a plain track and progress arc without a centre hand', () => {
    const widgets = read('src/widgets.js');
    assert.ok(widgets.includes('this._trackOpacity * (Theme.translucent() ? 1.5 : 1)'));
    assert.ok(widgets.includes('cr.arc(width / 2, height / 2, radius, start, start + this._progress * 2 * Math.PI);'));
    assert.ok(!widgets.includes('this._hand'));
    assert.ok(!widgets.includes('cr.moveTo(width / 2 + Math.cos(angle)'));
});

test('all closed timer rings are plain arcs and drain by the shared rule, with theme refresh', () => {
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
        const ring = compact.slice(start, compact.indexOf(');', start));
        assert.ok(!ring.includes('hand: true'), `${name} has no centre hand`);
        assert.ok(ring.includes('trackOpacity: 0.34'), `${name} keeps its track contrast`);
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
