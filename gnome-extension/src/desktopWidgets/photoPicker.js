// SPDX-License-Identifier: GPL-3.0-or-later

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const PORTAL = 'org.freedesktop.portal.Desktop';
const REQUEST = 'org.freedesktop.portal.Request';

/** Opens one local image through the desktop file chooser. */
export function choosePhoto(onSelected, onError) {
    const bus = Gio.DBus.session;
    const token = `notchfolk_photo_${GLib.uuid_string_random().replaceAll('-', '_')}`;
    const sender = bus.get_unique_name().slice(1).replaceAll('.', '_');
    const path = `/org/freedesktop/portal/desktop/request/${sender}/${token}`;
    const cancellable = new Gio.Cancellable();
    let subscription = 0;
    let closed = false;
    let requestOpened = false;
    const unsubscribe = () => {
        if (subscription)
            bus.signal_unsubscribe(subscription);
        subscription = 0;
    };
    subscription = bus.signal_subscribe(PORTAL, REQUEST, 'Response', path, null,
        Gio.DBusSignalFlags.NONE, (_bus, _sender, _path, _interface, _signal, parameters) => {
            if (closed)
                return;
            closed = true;
            unsubscribe();
            const [response, results] = parameters.deep_unpack();
            const uri = results.uris?.deep_unpack()?.[0];
            if (response !== 0 || !uri) {
                onSelected(null);
                return;
            }
            const filePath = Gio.File.new_for_uri(uri).get_path();
            if (filePath)
                onSelected(filePath);
            else
                onError('Choose a local image.');
        });
    const filters = [['Images', [[0, '*.png'], [0, '*.jpg'], [0, '*.jpeg'],
        [0, '*.webp'], [0, '*.gif'], [0, '*.bmp'], [0, '*.tif'], [0, '*.tiff'],
        [0, '*.avif'], [0, '*.heic'], [0, '*.heif']]]];
    const options = {
        handle_token: new GLib.Variant('s', token),
        multiple: new GLib.Variant('b', false),
        filters: new GLib.Variant('a(sa(us))', filters),
    };
    bus.call(PORTAL, '/org/freedesktop/portal/desktop', 'org.freedesktop.portal.FileChooser',
        'OpenFile', new GLib.Variant('(ssa{sv})', ['', 'Choose a photo', options]),
        new GLib.VariantType('(o)'), Gio.DBusCallFlags.NONE, -1, cancellable, (connection, result) => {
            try {
                const [returnedPath] = connection.call_finish(result).deep_unpack();
                requestOpened = true;
                if (closed)
                    connection.call(PORTAL, returnedPath, REQUEST, 'Close', null, null,
                        Gio.DBusCallFlags.NONE, -1, null, null);
                else if (returnedPath !== path) {
                    closed = true;
                    unsubscribe();
                    onError('Could not open the photo picker.');
                }
            } catch (error) {
                if (!closed && !error.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED)) {
                    closed = true;
                    unsubscribe();
                    onError('Could not open the photo picker.');
                }
            }
        });
    return () => {
        if (closed)
            return;
        closed = true;
        unsubscribe();
        if (requestOpened)
            bus.call(PORTAL, path, REQUEST, 'Close', null, null, Gio.DBusCallFlags.NONE, -1, null, null);
        else
            cancellable.cancel();
    };
}
