// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');

function method(source, signature) {
    const start = source.indexOf(`    ${signature}`);
    assert.ok(start >= 0, `${signature} exists`);
    const ends = [source.indexOf('\n    /**', start), source.indexOf('\n    _', start + 5)].filter(end => end > start);
    const end = Math.min(...ends);
    assert.ok(Number.isFinite(end), `${signature} has a complete body`);
    return source.slice(start, end);
}

test('an enter event is ignored when an unlaid-out island is not under the pointer', () => {
    const source = read('src/island.js');
    const enter = method(source, 'vfunc_enter_event(event) {')
        .replace('return super.vfunc_enter_event(event);', 'return true;');
    const afar = source.includes('    _enteredFromAfar(event) {')
        ? method(source, '_enteredFromAfar(event) {')
        : '    _enteredFromAfar(event) { return false; }';
    const handlers = runInNewContext(`({${enter}, ${afar}})`, {});
    const hovered = [];
    const actor = {
        ...handlers,
        x: 100,
        y: 10,
        width: 200,
        height: 40,
        get_transformed_position: () => [NaN, NaN],
        _setHovered: value => hovered.push(value),
    };
    const event = (x, y, sequence = null) => ({
        get_event_sequence: () => sequence,
        get_coords: () => [x, y],
    });

    actor.vfunc_enter_event(event(50, 20));
    assert.deepEqual(hovered, [], 'a pointer outside the pending allocation does not hover it');
    actor.vfunc_enter_event(event(150, 20));
    assert.deepEqual(hovered, [true], 'a pointer inside the pending allocation still hovers it');
    actor.vfunc_enter_event(event(150, 20, {}));
    assert.ok(enter.includes('!this._enteredFromAfar(event)'));

    actor.get_transformed_position = () => [100, 10];
    actor.vfunc_enter_event(event(50, 20));
    assert.deepEqual(hovered, [true, true], 'a laid-out actor keeps the normal enter behavior');
    actor.vfunc_enter_event(event(150, 20, {}));
    assert.deepEqual(hovered, [true, true], 'a touch sequence is not a hover');
});

test('other-bar clock discovery is recursive and never takes GNOME’s own clock', () => {
    const source = read('src/otherBars.js');
    assert.ok(source.includes('// Copyright (C) 2026 Galyarder Labs'));
    assert.ok(!source.includes('isle-'));
    class DateMenuButton {
        constructor(children = []) {
            this.children = children;
        }

        get_children() {
            return this.children;
        }
    }
    const gnomeClock = new DateMenuButton();
    const otherClock = new DateMenuButton();
    const nested = {get_children: () => [otherClock]};
    const root = {get_children: () => [gnomeClock, {get_children: () => [nested]}]};
    const Main = {panel: {statusArea: {dateMenu: gnomeClock}}};
    const executable = source.split('\n').filter(line => !line.startsWith('import ')).join('\n')
        .replaceAll('export ', '');
    const {clocksIn} = runInNewContext(`${executable}\n({clocksIn});`, {DateMenuButton, Main});

    assert.deepEqual([...clocksIn(gnomeClock)], []);
    assert.deepEqual([...clocksIn(otherClock)], [otherClock]);
    assert.deepEqual([...clocksIn(root)], [otherClock]);
});
