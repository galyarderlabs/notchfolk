// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// The order of the open island's tabs (Settings → Island → Pages) and the Usage page's own pure helpers (its
// plans' order, switches, layout and how a limit's reset is worded), needing nothing of GNOME, kept apart so tests
// run it anywhere (tests/) and Settings may import it (prefsImports.test.js). The Call tab is not among the tabs:
// it comes first, and only during a call.

/** The pages that can be moved, in the order they had before it was a setting: the order with none set, as
 * controller.js `_pageMakers()` makes them (the Call page first, excluded here). */
export const DEFAULT_ORDER = ['home', 'music', 'notifications', 'focus', 'reminders', 'shelf', 'terminal', 'calendar',
    'calories', 'water', 'prayer', 'weather', 'usage', 'router', 'apps', 'phone', 'devices', 'vitals', 'camera'];

/** The AI plans on the Usage page, in Notchfolk's own order (notchfolkd reports Claude, then Grok, then ChatGPT as
 * Codex saw it), then the assistant's own providers (Settings → Assistant), for a usage backend that reports them,
 * then the quota backends (OpenCode, Antigravity, Qwen Code, Mistral Vibe). Antigravity's pools (agy-claude-gpt, agy-argon) follow
 * agy. Settings → AI Usage → Order may give another. */
export const PROVIDER_ORDER = ['claude', 'grok', 'codex', 'hermes', 'openai-compatible', 'oh-my-pi', 'opencode', 'agy',
    'qwen', 'vibe'];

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
    if (normalized === 'mistral vibe')
        return 'vibe';
    if (normalized.includes('claude'))
        return 'claude';
    if (normalized.includes('grok'))
        return 'grok';
    if (normalized.includes('gpt') || normalized.includes('codex'))
        return 'codex';
    return null;
}

/** The plans with their own switch, off until turned on. */
export const USAGE_SWITCHES = {agy: 'usage-agy', opencode: 'usage-opencode', qwen: 'usage-qwen', vibe: 'usage-vibe'};

/** The Settings switch for a Usage alert's display name, or null for a provider without its own switch. */
export function usageSwitch(provider) {
    return USAGE_SWITCHES[usageProvider(provider)] ?? null;
}

/** How the plans show on the Usage page: 'rows' or 'columns' as Settings asks, anything else 'single'. */
export function usageLayout(layout) {
    return ['rows', 'columns'].includes(layout) ? layout : 'single';
}

/** With every plan on the Usage page, Antigravity's pools as one plan: a limit for each pool, the one most used of
 * its windows, named short enough for a column ("Gemini 5h", "Claude/GPT wk"); one at a time, each pool keeps its
 * own card with every window. */
export function grouped(providers) {
    const pools = providers.filter(provider => providerOwn(provider.id) === 'agy' && provider.windows.length);
    if (pools.length < 2)
        return providers;
    const windows = pools.map(pool => {
        const most = pool.windows.reduce((a, b) => (b.percent > a.percent ? b : a));
        const window = {'5 hours': '5h', 'Week': 'wk', 'Day': 'day'}[most.label] ?? most.label;
        return {...most, label: `${pool.name.replace(' and ', '/')} ${window}`};
    });
    const merged = {...pools[0], name: 'Antigravity', plan: '', windows};
    return providers.filter(provider => !pools.includes(provider) || provider === pools[0])
        .map(provider => (provider === pools[0] ? merged : provider));
}

/** "resets in 1h 20m", "resets in 2d 5h", "resets in 12m"; `short`, the time alone ("1h 20m", "soon"). */
export function resets(ms, short = false) {
    const minutes = Math.max(0, Math.round((ms - Date.now()) / 60000));
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    const left = minutes < 1 ? 'soon'
        : days > 0 ? hours ? `${days}d ${hours}h` : `${days}d`
            : hours > 0 ? minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`
                : `${minutes}m`;
    return short || minutes < 1 ? `${short ? '' : 'resets '}${left}` : `resets in ${left}`;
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
