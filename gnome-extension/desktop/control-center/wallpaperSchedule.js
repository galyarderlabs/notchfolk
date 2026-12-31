// SPDX-License-Identifier: MIT

/** A local-clock interval, including a schedule that passes midnight. */
export function isEvening(hour, morning, evening) {
    if (morning === evening)
        return false;
    return evening > morning ? hour >= evening || hour < morning
        : hour >= evening && hour < morning;
}
