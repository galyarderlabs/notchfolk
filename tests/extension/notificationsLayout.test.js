// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const source = read('src/pages/notifications.js');
function method(text, signature) {
    const start = text.indexOf(signature);
    assert.notEqual(start, -1, `missing ${signature}`);
    const end = text.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed ${signature}`);
    return text.slice(start, end + 6);
}

test('the Notifications list is never resized from inside a layout', () => {
    const handlers = [...source.matchAll(/\.connect\('notify::(height|width|allocation|mapped)',\s*\(\)\s*=>\s*([^\n]+)\);/g)];
    assert.ok(handlers.some(([, property]) => property === 'height'));
    for (const [, property, body] of handlers) {
        assert.doesNotMatch(body, /_snapToRows\(|_update\(|_fillRoom\(|_setExtra\(/, `notify::${property} acts at once`);
        assert.match(body, /_snapWhenLaidOut\(\)|_buildMoreIfNear\(\)|_keepAtEnd\(\)|_scrolledLater\(\)/, `notify::${property}`);
    }
    assert.ok(source.includes("this._scroll.vadjustment.connect('notify::value', () => this._scrolledLater());"));
    assert.ok(source.includes("this._scroll.vadjustment.connect('notify::upper', () => this._scrolledLater());"));
});

test('cards fold with their gap and right-drags show Delete before deterministic dismissal or rest', () => {
    for (const contract of ['class NotificationSlot extends St.BoxLayout', 'const LEAVE_MS = 240;',
        'const SWIPE_DISMISS_SHARE = 0.5;', '_showDeleteHint(entry, x)', '_finishTouchSwipe(swipe)',
        '_cancelSwipe()', '_resetSwipe(entry)', 'entry.swipeOutDir'])
        assert.ok(source.includes(contract), `missing ${contract}`);
    assert.ok(source.includes("style_class: 'notchfolk-notification-delete'"));
    assert.ok(source.includes("icon('notchfolk-trash-red')"));
    assert.ok(source.includes("label('Delete', 'notchfolk-notification-delete-label'"));
    assert.ok(source.includes('soundOnClick(row, () => {'));
});

test('urgency changes rebuild a card, critical leads, and low cards sit under Earlier', () => {
    assert.ok(source.includes('const notifications = listOrder(this._center.notifications);'));
    assert.ok(source.includes('notification.datetime, notification.urgency, this._sharing,'));
    assert.ok(source.includes('urgencyClass(notification.urgency)'));
    assert.ok(source.includes('groupCaptions(wanted.map(notification => urgencyRank(notification.urgency)))'));
    const center = read('src/notifications.js');
    assert.ok(center.includes("notification.connectObject('notify::title', changed, 'notify::body', changed, 'notify::urgency', changed, this);"));
    assert.ok(center.includes('source.notifications.forEach(notification => notification.disconnectObject(this));'));
    const controller = read('src/controller.js');
    assert.ok(controller.includes('const alertFor = notification => Alerts.notification('));
    assert.ok(controller.includes("notifications.connect('updated', (_center, notification) => {"));
    assert.ok(controller.includes('const shown = this._alert?.item === notification ? this._alert : null;'));
    assert.ok(controller.includes('this._queue.some(alert => alert.item === notification)'));
    assert.ok(controller.includes('fresh.shown = Boolean(shown?.shown);'));
});

test('Notchfolk expanded view owns tall height while the page only snaps its viewport', () => {
    assert.equal(source.includes('this._fitsRows'), false);
    assert.equal(source.includes('this._extra'), false);
    assert.equal(source.includes('_setExtra('), false);
    assert.ok(source.includes('const room = this._listArea.height;'));
    assert.ok(source.includes('row.cardHeight(width)'));
    assert.ok(source.includes('row.gapHeight(width)'));
    const expanded = read('src/expanded.js');
    assert.ok(expanded.includes('resolvedPageHeight(page, height, this._notificationsRoom, this._large, cards)'));
});

test('sharing still hides notification text and DND uses the crossed-out bell everywhere', () => {
    assert.ok(source.includes("return this._sharing ? '' : shownText(plainBody(notification).replace(/\\s+/g, ' ').trim());"));
    assert.ok(source.includes('const actions = this._sharing ? [] :'));
    assert.ok(source.includes("setButtonIcon(this._dndButton, !on ? 'notchfolk-bell' : Theme.translucent() ? 'notchfolk-bell-off' : 'notchfolk-bell-off-dark');"));
    const controller = read('src/controller.js');
    assert.ok(controller.includes("this._expanded.setTabIcon('notifications', dnd ? 'notchfolk-bell-off' : null);"));
    const compact = read('src/compact.js');
    assert.ok(compact.includes("icon('notchfolk-bell-off')"));
});

test('a replaced unread notification coalesces title, body, and urgency into one update', async () => {
    const centerSource = read('src/notifications.js');
    const follow = runInNewContext(`({${method(centerSource, '_follow(notification) {')}})._follow`, {Promise});
    const callbacks = {};
    const notification = {
        connectObject: (...args) => {
            callbacks.title = args[1];
            callbacks.body = args[3];
            callbacks.urgency = args[5];
        },
    };
    const events = [];
    const center = {_listed: () => true, emit: (...args) => events.push(args)};
    follow.call(center, notification);
    callbacks.title();
    callbacks.body();
    callbacks.urgency();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(events.length, 1);
    assert.equal(events[0][0], 'updated');
    assert.equal(events[0][1], notification);
});

test('a card right-drag dismisses at half its width and snaps back below it', () => {
    const T = {
        BUTTON_PRESS: 1, BUTTON_RELEASE: 2, MOTION: 3, TOUCH_BEGIN: 4, TOUCH_UPDATE: 5, TOUCH_END: 6, TOUCH_CANCEL: 7,
    };
    const onCardEvent = runInNewContext(`({${method(source, '_onCardEvent(entry, event) {')}})._onCardEvent`, {
        Clutter: {EventType: T, BUTTON_PRIMARY: 1, EVENT_PROPAGATE: false, EVENT_STOP: true},
        St: {Button: class {}},
        eventActor: () => null,
        px: value => value,
        SWIPE_START_PX: 10,
        SWIPE_DISMISS_SHARE: 0.5,
        global: {},
    });
    const event = (type, x) => ({
        type: () => type,
        get_button: () => 1,
        get_coords: () => [x, 0],
    });
    const run = x => {
        const calls = [];
        const entry = {
            actor: {translation_x: 0}, button: {}, leaving: false, swipeOut: false,
            notification: {destroy: () => calls.push('destroy')},
        };
        const page = {
            _swipe: null,
            _startSwipe(drag) { drag.active = true; drag.width = 200; },
            _moveSwipe(drag, pointerX) { drag.x = pointerX - drag.startX; },
            _showDeleteHint() {}, _hideDeleteHint() {}, _blockClick() {},
            _snapBack: () => calls.push('back'),
            _setPanEnabled() {},
        };
        onCardEvent.call(page, entry, event(T.BUTTON_PRESS, 0));
        onCardEvent.call(page, entry, event(T.MOTION, x));
        onCardEvent.call(page, entry, event(T.BUTTON_RELEASE, x));
        return {calls, entry};
    };
    assert.deepEqual(run(100).calls, ['destroy']);
    assert.deepEqual(run(99).calls, ['back']);
    assert.equal(run(100).entry.swipeOut, true);
    assert.equal(run(99).entry.swipeOut, false);
});
