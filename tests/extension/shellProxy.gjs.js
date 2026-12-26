// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The Shell-side proxy for the MCP tools, against a stub exporter, daemon and notification center:
// `gjs -m tests/extension/shellProxy.gjs.js`.

import Gio from 'gi://Gio';

const {ShellProxy} = await import('../../gnome-extension/src/shellProxy.js');

let failures = 0;
function check(what, actual, expected) {
    if (JSON.stringify(actual) === JSON.stringify(expected))
        return;
    failures++;
    printerr(`FAIL ${what}: ${JSON.stringify(actual)}, wanted ${JSON.stringify(expected)}`);
}

// What the proxy does with what wrapJSObject hands back: its export and unexport calls
// are this test's business; how wrapJSObject builds the object is GJS's, so it is stood
// in for here.
const exported = [];
const bus = {};
Gio.DBusExportedObject.wrapJSObject = (xml, impl) => ({
    export: (connection, path) => {
        exported.push({connection, path, impl});
        return true;
    },
    unexport: () => {
        bus.unexported = true;
    },
});

/** notchfolkd as the test wants it: canned answers, or a refusal with its own words. */
const daemon = {
    attempt: async (name, method, ...args) => {
        const answer = daemon.answers[method];
        if (answer.error)
            return {result: null, error: answer.error, unknownMethod: false};
        return {result: answer.result, error: null, unknownMethod: false};
    },
};

const center = {notifications: [], dnd: false};
const proxy = new ShellProxy(daemon, () => center, bus);
check('exported once, on the given bus and path',
    exported.map(({connection, path}) => [connection === bus, path]), [[true, '/io/galyarderlabs/notchfolk/Shell']]);
check('the exported implementation is the proxy itself', exported[0].impl === proxy, true);

daemon.answers = {GetStats: {result: ['{"today":[]}']}};
check('app stats as notchfolkd wrote them', await proxy.GetAppStats(), '{"today":[]}');

daemon.answers = {Search: {result: [[3, 1]]}};
check('clipboard ids in the list order', await proxy.SearchClipboard('report'), [3, 1]);

daemon.answers = {GetText: {result: ['quarterly report.txt']}};
check('a clipboard item text', await proxy.GetClipboardText(3), 'quarterly report.txt');

daemon.answers = {GetText: {result: null, error: 'only GNOME Shell may call this'}};
let refused = null;
try {
    await proxy.GetClipboardText(3);
} catch (e) {
    refused = e.message;
}
check("notchfolkd's refusal in the caller's answer", refused, 'only GNOME Shell may call this');

daemon.answers = {Search: {result: null, error: null}};
let silent = null;
try {
    await proxy.SearchClipboard('gone');
} catch (e) {
    silent = e.message;
}
check('silence named as such', silent, 'notchfolkd did not answer');

const datetime = {to_unix: () => 100};
center.notifications = [
    {source: {title: 'Mail'}, title: 'Read', acknowledged: true, urgency: 1, datetime},
    {source: {title: 'Chat'}, title: 'Ping', body: '<b>Hello</b>', useBodyMarkup: true,
        acknowledged: false, urgency: 3, datetime},
    {source: {title: 'Mail'}, title: 'New message', body: 'x'.repeat(1100), acknowledged: false, urgency: 1, datetime},
];
center.dnd = true;
check('unread filter before the list limit, with plain body text', JSON.parse(proxy.ListNotifications(1, true)), [
    {app: 'Chat', title: 'Ping', body: 'Hello', timestamp_ms: 100000, unread: true, urgency: 'critical'},
]);
const listed = JSON.parse(proxy.ListNotifications(3, false));
check('all notifications in the center order', listed.map(item => item.title), ['Read', 'Ping', 'New message']);
check('long body limited', listed[2].body.length, 1000);
center.notifications[2].body = 'x'.repeat(999) + '😀';
check('body preview avoids cutting a character in half', JSON.parse(proxy.ListNotifications(3, false))[2].body,
    'x'.repeat(999));
check('summary counts without notification text', JSON.parse(proxy.GetNotificationSummary()), {
    total: 3, unread: 2, critical_unread: 1, do_not_disturb: true,
    by_app: [{app: 'Mail', total: 2, unread: 1}, {app: 'Chat', total: 1, unread: 1}],
});
check('reading leaves the notifications as they were', center.notifications.map(item => item.acknowledged),
    [true, false, false]);

proxy.destroy();
check('unexported what it exported', bus.unexported, true);

if (failures) {
    printerr(`${failures} failed`);
    imports.system.exit(1);
}
print('shellProxy.gjs.js passed');
