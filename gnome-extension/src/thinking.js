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

export function hermesProviders(catalog) {
    if (!Array.isArray(catalog?.models))
        return [];
    const names = catalog.providers && typeof catalog.providers === 'object' ? catalog.providers : {};
    const ids = [...new Set(catalog.models.map(model => model?.provider).filter(provider =>
        typeof provider === 'string' && provider.length > 0))].sort();
    const choices = ids.map(id => [id, typeof names[id] === 'string' && names[id] ? names[id] : id]);
    const fallback = typeof catalog.default_provider === 'string' ? catalog.default_provider : '';
    if (fallback && ids.includes(fallback)) {
        const name = typeof names[fallback] === 'string' && names[fallback] ? names[fallback] : fallback;
        choices.unshift(['', `Hermes default (${name})`]);
    }
    return choices;
}

export function hermesModels(catalog, provider) {
    if (!Array.isArray(catalog?.models))
        return [];
    const route = provider || catalog.default_provider || '';
    return catalog.models.filter(model => typeof model?.id === 'string' && model.id &&
        model.provider === route).map(model => [model.id, typeof model.name === 'string' && model.name ? model.name : model.id]);
}

export function hermesThinkingModel(catalog, provider, model) {
    if (!Array.isArray(catalog?.models))
        return null;
    const route = provider || catalog.default_provider || '';
    const id = model || (provider ? '' : catalog.default || '');
    return catalog.models.find(candidate => candidate?.id === id && candidate.provider === route) ?? null;
}

export function thinkingModel(provider, catalog, model, hermesProvider = '') {
    if (provider === 'openai-compatible')
        return null;
    if (provider === 'hermes')
        return hermesThinkingModel(catalog, hermesProvider, model);
    const selected = model || catalog?.default || '';
    return catalog?.models?.find(candidate => candidate?.id === selected) ?? null;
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
