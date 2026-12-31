// SPDX-License-Identifier: GPL-3.0-or-later

/** Bottom-edge quarters leave Mutter's lateral and top targets free. */
export function bottomQuarter(monitor, area, x, y) {
    if (y < monitor.y + monitor.height - 8 || y >= monitor.y + monitor.height ||
        x < monitor.x + 24 || x >= monitor.x + monitor.width - 24)
        return null;

    const fraction = (x - monitor.x) / monitor.width;
    if (fraction > 0.25 && fraction < 0.75)
        return null;

    const leftWidth = Math.floor(area.width / 2);
    const topHeight = Math.floor(area.height / 2);
    const left = fraction <= 0.25;
    return {
        x: area.x + (left ? 0 : leftWidth),
        y: area.y + topHeight,
        width: left ? leftWidth : area.width - leftWidth,
        height: area.height - topHeight,
    };
}
