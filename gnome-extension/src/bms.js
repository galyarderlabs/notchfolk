// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import St from 'gi://St';

import {displayScale} from './compat.js';

const ACKNOWLEDGED = 'bms-popup-blurred';
export const TRANSPARENT_FILL = [0, 0, 0, 0];

export function popupBlurTarget(owner, onAcknowledgementChanged) {
    const target = new St.Widget({
        reactive: false,
        visible: false,
        style_class: 'bms-popup-blur-target bms-redraw-blur-instant',
    });
    let acknowledged = false;
    target.connectObject('notify::style-class', () => {
        const next = target.has_style_class_name(ACKNOWLEDGED);
        if (next === acknowledged)
            return;
        acknowledged = next;
        onAcknowledgementChanged();
    }, owner);
    return target;
}

export function popupBlurActive(target) {
    return Boolean(target?.visible && target.has_style_class_name(ACKNOWLEDGED));
}

export function setPopupBlurRadius(target, radius) {
    const style = `border-radius: ${(radius / displayScale()).toFixed(2)}px;`;
    if (target.get_style() !== style)
        target.set_style(style);
}

export function placePillBlur(target, box, height, fraction, x = 0, y = 0) {
    const width = box.right - box.left;
    const bodyHeight = height - box.gap;
    if (width <= 0 || bodyHeight <= 0 || box.crown !== box.radius || box.shoulder) {
        if (target.visible)
            target.hide();
        return;
    }
    target.set_position(x + box.left + fraction, y + box.gap);
    target.set_size(width, bodyHeight);
    setPopupBlurRadius(target, Math.min(box.radius, width / 2, bodyHeight / 2));
    if (!target.visible)
        target.show();
}
