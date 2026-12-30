// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

export const PREFS_PAGES = [
    {name: 'island', title: 'Island'},
    {name: 'bar-dock', title: 'Bar & Dock'},
    {name: 'desktop-widgets', title: 'Desktop Widgets'},
    {name: 'pages', title: 'Pages'},
    {name: 'alerts', title: 'Alerts'},
    {name: 'world-daily-life', title: 'World & Daily Life'},
    {name: 'assistant', title: 'Assistant'},
    {name: 'ai-usage', title: 'AI Usage'},
    {name: 'integrations', title: 'Integrations'},
    {name: 'about', title: 'About'},
];

const ALIASES = {
    clipboard: 'pages',
    timer: 'pages',
    router: 'integrations',
    mcp: 'integrations',
    usage: 'ai-usage',
    voice: 'assistant',
    world: 'world-daily-life',
    bar: 'bar-dock',
};

const NAMES = new Set(PREFS_PAGES.map(({name}) => name));

export function prefsPageName(name) {
    const resolved = ALIASES[name] ?? name;
    return NAMES.has(resolved) ? resolved : null;
}
