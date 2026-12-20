// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The order of the open island's tabs (Settings → Island → Pages), needing nothing of GNOME, kept apart so tests
// run it anywhere (tests/) and Settings may import it (prefsImports.test.js). The Call tab is not among them: it
// comes first, and only during a call.

/** The pages that can be moved, in the order they had before it was a setting: the order with none set, as
 * controller.js `_pageMakers()` makes them (the Call page first, excluded here). */
export const DEFAULT_ORDER = ['home', 'music', 'notifications', 'focus', 'reminders', 'shelf', 'terminal', 'calendar',
    'calories', 'water', 'prayer', 'weather', 'usage', 'router', 'apps', 'phone', 'devices', 'vitals', 'camera'];

/** The AI plans on the Usage page, in Notchfolk's own order (notchfolkd reports Claude, then Grok, then ChatGPT as
 * Codex saw it), then the assistant's own providers (Settings → Assistant), for a usage backend that reports them,
 * then the quota backends (OpenCode, Antigravity, Qwen Code). Antigravity's pools (agy-claude-gpt, agy-argon) follow
 * agy. Settings → AI Usage → Order may give another. */
export const PROVIDER_ORDER = ['claude', 'grok', 'codex', 'hermes', 'openai-compatible', 'oh-my-pi', 'opencode', 'agy',
    'qwen'];

/** A provider's own id: only Antigravity's pools share their parent's colour, logo, switch and place. */
export function providerOwn(id) {
    return id.startsWith('agy-') ? 'agy' : id;
}

/** The provider id behind a display name in a Usage alert; Antigravity comes first because its pools name other AIs. */
export function usageProvider(name) {
    const normalized = name.toLowerCase();
    if (normalized.startsWith('antigravity'))
        return 'agy';
    if (normalized.includes('opencode'))
        return 'opencode';
    if (normalized.includes('qwen'))
        return 'qwen';
    if (normalized.includes('claude'))
        return 'claude';
    if (normalized.includes('grok'))
        return 'grok';
    if (normalized.includes('gpt') || normalized.includes('codex'))
        return 'codex';
    return null;
}

/** The plans with their own switch, off until turned on. */
export const USAGE_SWITCHES = {agy: 'usage-agy', opencode: 'usage-opencode', qwen: 'usage-qwen'};

/** The Settings switch for a Usage alert's display name, or null for a provider without its own switch. */
export function usageSwitch(provider) {
    return USAGE_SWITCHES[usageProvider(provider)] ?? null;
}

/**
 * `wanted` (the `page-order` setting) made whole: names not in `defaults` and repeats are dropped, and each page it
 * leaves out (one new in this version, say) goes back after the page it follows by default, or first.
 */
export function pageOrder(wanted, defaults = DEFAULT_ORDER) {
    const order = [];
    for (const name of wanted ?? []) {
        if (defaults.includes(name) && !order.includes(name))
            order.push(name);
    }
    defaults.forEach((name, index) => {
        if (order.includes(name))
            return;
        const before = defaults.slice(0, index).findLast(other => order.includes(other));
        order.splice(before === undefined ? 0 : order.indexOf(before) + 1, 0, name);
    });
    return order;
}

/** `order` with `name` swapped with its neighbour `step` (±1) away; the same order at either end. */
export function movePage(order, name, step) {
    const from = order.indexOf(name);
    const to = from + step;
    if (from < 0 || to < 0 || to >= order.length)
        return [...order];
    const moved = [...order];
    [moved[from], moved[to]] = [moved[to], moved[from]];
    return moved;
}

/** `order` with `name` swapped with its neighbour `step` (±1) away among `shown`; the names not shown (a plan not
 * signed in to now) keep their places. The same order at either end of those shown. */
export function moveAmong(order, shown, name, step) {
    const among = order.filter(other => shown.includes(other));
    const other = among[among.indexOf(name) + step];
    if (!among.includes(name) || other === undefined)
        return [...order];
    return order.map(each => (each === name ? other : each === other ? name : each));
}

/** What to store for `order`: none (the default, which then follows Notchfolk's own) when it is the default order. */
export function storedOrder(order, defaults = DEFAULT_ORDER) {
    const whole = pageOrder(order, defaults);
    return whole.join() === defaults.join() ? [] : whole;
}
