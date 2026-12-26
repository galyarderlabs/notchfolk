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

class Actor {
    constructor(props = {}) {
        Object.assign(this, props);
        this.children = [];
        if (props.child)
            this.add_child(props.child);
    }

    add_child(child) {
        this.children.push(child);
    }

    get_first_child() {
        return this.children[0] ?? null;
    }
}

class Label extends Actor {
    constructor(props = {}) {
        super(props);
        this.clutter_text = {
            cleared: 0,
            clear_actions() {
                this.cleared++;
            },
        };
    }
}

class Button extends Actor {}

const Clutter = {
    ActorAlign: {CENTER: 'center', END: 'end'},
    BinLayout: class BinLayout {},
};
const St = {Widget: Actor, Button, Label};
const Format = {localDateTime: () => ({format: () => 'accessible date'})};

function sharedLabel() {
    const source = read('src/widgets.js');
    const start = source.indexOf('export function label(');
    assert.notEqual(start, -1);
    const end = source.indexOf('\n}', start);
    const declaration = source.slice(start, end + 2).replace('export ', '');
    return runInNewContext(`(${declaration})`, {St, Clutter});
}

function dayCell(path, signature, extras = {}) {
    const source = read(path);
    const context = {
        St,
        Clutter,
        Format,
        label: sharedLabel(),
        soundOnClick: () => {},
        pressable: button => button,
        ...extras,
    };
    return runInNewContext(`({${method(source, signature)}})`, context)[signature.split('(')[0]];
}

test('shared read-only labels clear text actions while Chat selectable labels keep theirs', () => {
    const made = sharedLabel()('read only', 'read-only');
    assert.equal(made.clutter_text.cleared, 1);

    const chat = read('src/chat.js');
    const local = chat.match(/^const label = .*$/m)?.[0];
    assert.ok(local, 'Chat keeps its own label helper');
    const selectable = runInNewContext(`${local}; label('selectable', 'chat-reply')`, {St});
    assert.equal(selectable.clutter_text.cleared, 0);
    assert.match(chat, /text\.set\(\{selectable: true, reactive: true\}\);/);
    assert.doesNotMatch(chat, /clear_actions\(/);
    assert.doesNotMatch(chat.match(/import \{.*\} from '\.\/widgets\.js';/)?.[0] ?? '', /\blabel\b/);
});

test('MonthGrid creates a face only for busy days and exposes the number directly', () => {
    const _dayCell = dayCell('src/monthGrid.js', '_dayCell(day, busy, today, selected) {');
    const grid = {
        _pick: null,
        _fill: false,
        dayButtons: [],
        dayClass: () => 'notchfolk-cal-day',
    };
    const today = new Date(2026, 11, 22);
    const plain = _dayCell.call(grid, today, false, today, null).get_first_child();
    assert.equal(plain.child, plain._number);
    assert.equal(plain.children.length, 1);
    assert.equal(plain._number.text, '22');

    const busy = _dayCell.call(grid, today, true, today, null).get_first_child();
    assert.notEqual(busy.child, busy._number);
    assert.equal(busy.children.length, 1);
    assert.deepEqual(busy.child.children, [busy._number, busy.child.children[1]]);
    assert.match(busy.child.children[1].style_class, /notchfolk-cal-dot on-today/);
    assert.equal(grid.dayButtons[1]._number, busy._number);
});

test('Calendar keeps its custom grid but creates a face only for busy days', () => {
    const _dayCell = dayCell('src/pages/calendar.js', '_dayCell(day, busy) {');
    const page = {
        _today: new Date(2026, 11, 22),
        _selected: new Date(2026, 11, 22),
        _dayButtons: [],
        _dayClass: () => 'notchfolk-cal-day today',
        _select: () => {},
    };
    const plain = _dayCell.call(page, page._today, false).get_first_child();
    assert.equal(plain.child, plain._number);
    assert.equal(plain.children.length, 1);
    assert.equal(plain._number.text, '22');

    const busy = _dayCell.call(page, page._today, true).get_first_child();
    assert.notEqual(busy.child, busy._number);
    assert.equal(busy.children.length, 1);
    assert.equal(busy.child.children[0], busy._number);
    assert.match(busy.child.children[1].style_class, /notchfolk-cal-dot on-today/);
    assert.equal(page._dayButtons[1]._number, busy._number);
});

test('Calendar and Home align titles through the direct day number', () => {
    const calendar = read('src/pages/calendar.js');
    assert.ok(calendar.includes('this._grid?.get_last_child()?.get_first_child()?.get_first_child()?._number'));
    assert.doesNotMatch(calendar, /get_first_child\(\)?\.child\?\.get_first_child\(\)/);

    const home = read('src/pages/home.js');
    assert.ok(home.includes('this.get_last_child()?.get_last_child()?.get_first_child()?.get_first_child()?._number'));
    assert.doesNotMatch(home, /get_first_child\(\)?\.child\s*\n?\s*\?\.get_first_child\(\)/);
});

test('local Ring and notification helper dispositions retain existing behavior', () => {
    const widgets = read('src/widgets.js');
    assert.match(widgets, /export const Ring =/);
    assert.match(widgets, /fillTo\(progress, \{delay = 0\} = \{\}\) \{/);
    assert.match(widgets, /jumpTo\(progress\) \{/);
    const rules = read('src/notificationRules.js');
    assert.match(rules, /export function listChanges\(built, wanted\) \{/);
});
