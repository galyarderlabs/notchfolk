// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

const LABELS = new Map([
    ['off', 'Off'],
    ['none', 'None'],
    ['minimal', 'Minimal'],
    ['low', 'Low'],
    ['medium', 'Medium'],
    ['high', 'High'],
    ['xhigh', 'Extra high'],
    ['max', 'Maximum'],
]);

function label(level) {
    return LABELS.get(level) ?? level[0].toUpperCase() + level.slice(1);
}

export function catalogModels(provider, models, selected) {
    const listed = Array.isArray(models) ? models : [];
    return provider === 'oh-my-pi' ? listed.filter(model => model?.id === selected) : listed;
}

export function thinkingChoices(model, saved = 'medium') {
    const advertised = Array.isArray(model?.thinking_levels) ? model.thinking_levels : [];
    const levels = [...new Set(advertised.filter(level =>
        typeof level === 'string' && level.trim().length > 0))];
    if (!levels.length)
        return {choices: [], selected: '', fallback: false};
    const choice = typeof saved === 'string' ? saved : 'medium';
    const selected = choice === '' || levels.includes(choice) ? choice : '';
    return {
        choices: [['', 'Provider default'], ...levels.map(level => [level, label(level)])],
        selected,
        fallback: choice !== '' && selected === '',
    };
}
