// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import * as rules from '../../gnome-extension/src/barRules.js';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}
const actor = ({x = 10, y = 20, width = 12, height = 14, mapped = true, opacity = 255} = {}) => ({
    mapped,
    get_paint_opacity: () => opacity,
    get_transformed_position: () => [x, y],
    get_transformed_size: () => [width, height],
});

test('a status sign opens its page inside its transformed bounds and five-pixel reach', () => {
    assert.equal(typeof rules.statusPageAt, 'function');
    const signs = [
        ['focus', [actor()]],
        ['music', [actor({x: 40})]],
    ];
    assert.equal(rules.statusPageAt(signs, 16, 27), 'focus');
    assert.equal(rules.statusPageAt(signs, 5, 20), 'focus');
    assert.equal(rules.statusPageAt(signs, 27, 34), 'focus');
    assert.equal(rules.statusPageAt(signs, 46, 27), 'music');
    assert.equal(rules.statusPageAt(signs, 4.9, 20), null);
    assert.equal(rules.statusPageAt(signs, 16, 13), null);
});

test('unmapped, transparent, and empty signs are not click targets', () => {
    assert.equal(typeof rules.statusPageAt, 'function');
    const signs = [['notifications', [
        actor({mapped: false}),
        actor({opacity: 0}),
        actor({width: 0}),
        actor({x: 50}),
    ]]];
    assert.equal(rules.statusPageAt(signs, 16, 27), null);
    assert.equal(rules.statusPageAt(signs, 56, 27), 'notifications');
});

test('the real compact pageUnder reads the mapped status actors', () => {
    const compact = read('src/compact.js');
    const pageUnder = runInNewContext('({' + method(compact, 'pageUnder(x, y) {') + '}).pageUnder', {
        statusPageAt: rules.statusPageAt,
    });
    const view = new Proxy({
        _ring: actor(),
        _musicArt: actor({x: 40}),
        _callStatus: actor({x: 70}),
        _notificationStatus: actor({x: 100}),
    }, {get: (target, key) => target[key] ?? null});
    assert.equal(pageUnder.call(view, 16, 27), 'focus');
    assert.equal(pageUnder.call(view, 46, 27), 'music');
    assert.equal(pageUnder.call(view, 76, 27), 'call');
    assert.equal(pageUnder.call(view, 106, 27), 'notifications');
    assert.equal(pageUnder.call(view, 200, 200), null);
});

test('the real controller page lookup rejects hidden and missing pages', () => {
    const controller = read('src/controller.js');
    const pagePointedAt = runInNewContext('({' + method(controller, '_pagePointedAt() {') + '})._pagePointedAt', {
        global: {get_pointer: () => [16, 27]},
    });
    const page = {hidden: false};
    const view = {
        _compact: {pageUnder: () => 'focus'},
        _expanded: {pageNamed: () => page},
    };
    assert.equal(pagePointedAt.call(view), 'focus');
    page.hidden = true;
    assert.equal(pagePointedAt.call(view), null);
    view._expanded.pageNamed = () => null;
    assert.equal(pagePointedAt.call(view), null);
});

test('compact and controller route each status to its page and preserve the fallback', () => {
    const compact = read('src/compact.js');
    const controller = read('src/controller.js');
    assert.ok(compact.includes('pageUnder(x, y)'));
    assert.ok(compact.includes('statusPageAt(signs, x, y)'));
    for (const [page, actors] of [
        ['focus', ['_ring', '_secondRing', '_thirdRing', '_timerTime', '_timerStatus']],
        ['music', ['_musicArt', '_secondArt', '_thirdArt', '_bars', '_musicStatus']],
        ['call', ['_callIcon', '_secondPhone', '_callStatus', '_callTime', '_micOff', '_splitMicOff']],
        ['notifications', ['_moon', '_notificationStatus']],
    ]) {
        assert.ok(compact.includes(`['${page}', [`), `${page} has a status route`);
        for (const name of actors)
            assert.ok(compact.includes(`this.${name}`), `${page} includes ${name}`);
    }
    assert.ok(controller.includes('_pagePointedAt()'));
    assert.ok(controller.includes('this.expand(this._pagePointedAt());'));
    assert.ok(controller.includes("!this._expanded.pageNamed(name).hidden"));
});

test('the real DND sync hides the bell with the clock and restores it with both present', () => {
    const compact = read('src/compact.js');
    const syncDnd = runInNewContext('({' + method(compact, '_syncDnd() {') + '})._syncDnd');
    const view = {_dnd: true, _clockAway: false, _moon: {visible: false}, refreshes: 0, _refresh() { this.refreshes++; }};
    syncDnd.call(view);
    assert.equal(view._moon.visible, true);
    view._clockAway = true;
    syncDnd.call(view);
    assert.equal(view._moon.visible, false);
    view._clockAway = false;
    syncDnd.call(view);
    assert.equal(view._moon.visible, true);
    view._dnd = false;
    syncDnd.call(view);
    assert.equal(view._moon.visible, false);
    assert.equal(view.refreshes, 4);
});

test('the real tab icon override restores the Notifications own plain and filled icons', () => {
    const expanded = read('src/expanded.js');
    const setTabIcon = runInNewContext('({' + method(expanded, 'setTabIcon(name, iconName) {') + '}).setTabIcon', {
        icon: name => name,
        TABS: {notifications: {icon: 'notchfolk-bell'}},
    });
    const entry = {page: {name: 'notifications'}, icon: {}, open: false, gicons: []};
    const view = {_tabs: [entry]};
    setTabIcon.call(view, 'notifications', 'notchfolk-bell-off');
    assert.deepEqual(Array.from(entry.gicons), ['notchfolk-bell-off', 'notchfolk-bell-off-fill']);
    assert.equal(entry.icon.gicon, 'notchfolk-bell-off');
    entry.open = true;
    setTabIcon.call(view, 'notifications', null);
    assert.deepEqual(Array.from(entry.gicons), ['notchfolk-bell', 'notchfolk-bell-fill']);
    assert.equal(entry.icon.gicon, 'notchfolk-bell-fill');
});

test('DND uses crossed-out bells and never stands alone without the clock', () => {
    const compact = read('src/compact.js');
    const notifications = read('src/pages/notifications.js');
    const expanded = read('src/expanded.js');
    const controller = read('src/controller.js');
    assert.ok(compact.includes("icon('notchfolk-bell-off')"));
    assert.ok(compact.includes('Boolean(this._dnd) && !this._clockAway'));
    assert.ok(compact.includes('this._syncDnd();'));
    assert.ok(notifications.includes("Theme.translucent() ? 'notchfolk-bell-off' : 'notchfolk-bell-off-dark'"));
    assert.ok(notifications.includes('syncTheme()'));
    assert.ok(expanded.includes('setTabIcon(name, iconName)'));
    assert.ok(controller.includes("this._expanded.setTabIcon('notifications', dnd ? 'notchfolk-bell-off' : null);"));
    for (const name of ['notchfolk-bell-off.svg', 'notchfolk-bell-off-fill.svg', 'notchfolk-bell-off-dark.svg']) {
        const path = new URL(`../../gnome-extension/icons/${name}`, import.meta.url);
        assert.ok(existsSync(path), `${name} exists`);
        const svg = readFileSync(path, 'utf8');
        assert.ok(svg.includes('<mask'), `${name} cuts the slash out of the bell`);
        assert.ok(svg.includes('M2.1 2.1L13.9 13.9'), `${name} draws the slash`);
    }
    assert.ok(read('icons/notchfolk-bell-off-dark.svg').includes('stroke="#000000"'));
});
