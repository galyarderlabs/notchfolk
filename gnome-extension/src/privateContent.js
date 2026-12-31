// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import St from 'gi://St';

/** Replace private actors immediately, without resizing their enclosing widget or page. */
export function protectContent(parent, ...children) {
    const notice = new St.Label({text: 'Hidden for privacy', visible: false, x_expand: true, y_expand: true,
        x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER});
    parent.add_child(notice);
    return sharing => {
        for (const child of children)
            child.visible = !sharing;
        notice.visible = sharing;
    };
}
