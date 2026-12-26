// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// notchfolkd answers only GNOME Shell for app usage and the clipboard's full texts (see
// crates/notchfolk-daemon/src/caller.rs), and the MCP server is a program of its own. This exports
// those reads on Shell's own bus name, along with a read-only snapshot of Shell's notifications.
// The MCP scopes on the server decide which external clients may ask.

import Gio from 'gi://Gio';

import {plainBody} from './notificationRules.js';

const NAME = 'io.galyarderlabs.notchfolk.Shell1';
const PATH = '/io/galyarderlabs/notchfolk/Shell';

const XML = `<node><interface name="${NAME}">
    <method name="GetAppStats"><arg type="s" direction="out"/></method>
    <method name="SearchClipboard"><arg name="query" type="s" direction="in"/><arg type="at" direction="out"/></method>
    <method name="GetClipboardText"><arg name="id" type="t" direction="in"/><arg type="s" direction="out"/></method>
    <method name="ListNotifications"><arg name="limit" type="u" direction="in"/><arg name="unreadOnly" type="b" direction="in"/><arg type="s" direction="out"/></method>
    <method name="GetNotificationSummary"><arg type="s" direction="out"/></method>
</interface></node>`;

function preview(text, limit) {
    // A cut through a surrogate pair would leave invalid Unicode in the JSON.
    return (text ?? '').slice(0, limit).replace(/[\uD800-\uDBFF]$/, '');
}

export class ShellProxy {
    /** `connection` is the session bus unless a test brings its own. */
    constructor(daemon, getNotificationCenter, connection = Gio.DBus.session) {
        this._daemon = daemon;
        this._getNotificationCenter = getNotificationCenter;
        this._exported = Gio.DBusExportedObject.wrapJSObject(XML, this);
        this._exported.export(connection, PATH);
        this._connection = connection;
    }

    /** Takes Shell's name off the bus again; notchfolkd's rules need no change of their own. */
    destroy() {
        this._exported.unexport(this._connection);
    }

    /** App usage as notchfolkd's JSON, most used first. */
    async GetAppStats() {
        return (await this._read('appUsage', 'GetStats'))[0];
    }

    /** The ids of the clipboard items holding `query`, newest first. */
    async SearchClipboard(query) {
        return (await this._read('clipboard', 'Search', query))[0];
    }

    /** One clipboard item's full text: what would go back on the clipboard. */
    async GetClipboardText(id) {
        return (await this._read('clipboard', 'GetText', id))[0];
    }

    ListNotifications(limit, unreadOnly) {
        if (!Number.isInteger(limit) || limit < 1 || limit > 50)
            throw new Error('limit must be between 1 and 50');
        const {notifications} = this._notificationCenter();
        const matching = unreadOnly ? notifications.filter(item => !item.acknowledged) : notifications;
        return JSON.stringify(matching.slice(0, limit).map(item => ({
            app: preview(item.source?.title, 200),
            title: preview(item.title, 300),
            body: preview(plainBody(item), 1000),
            timestamp_ms: item.datetime.to_unix() * 1000,
            unread: !item.acknowledged,
            urgency: ['low', 'normal', 'high', 'critical'][item.urgency] ?? 'unknown',
        })));
    }

    GetNotificationSummary() {
        const {notifications, dnd} = this._notificationCenter();
        const apps = new Map();
        let unread = 0;
        let criticalUnread = 0;
        for (const item of notifications) {
            const app = preview(item.source?.title, 200);
            const counts = apps.get(app) ?? {app, total: 0, unread: 0};
            counts.total++;
            if (!item.acknowledged) {
                counts.unread++;
                unread++;
                if (item.urgency === 3)
                    criticalUnread++;
            }
            apps.set(app, counts);
        }
        return JSON.stringify({total: notifications.length, unread, critical_unread: criticalUnread,
            do_not_disturb: dnd, by_app: [...apps.values()]});
    }

    _notificationCenter() {
        const center = this._getNotificationCenter();
        if (!center)
            throw new Error('Notchfolk notification center is not ready');
        return center;
    }

    /** Asks notchfolkd in Shell's name, with its refusal or silence as the caller's answer. */
    async _read(name, method, ...args) {
        const {result, error, unknownMethod} = await this._daemon.attempt(name, method, ...args);
        if (error)
            throw new Error(error);
        if (!result)
            throw new Error(unknownMethod ? `notchfolkd has no ${method}` : 'notchfolkd did not answer');
        return result;
    }
}
