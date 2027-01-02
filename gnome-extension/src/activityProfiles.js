// SPDX-License-Identifier: GPL-3.0-or-later

import GLib from 'gi://GLib';

import {applyPreset} from './desktopPresets.js';

export const ACTIVITY_KEY = 'activity-profile-state';
export const ACTIVITIES = {
    personal: {title: 'Personal', values: {}},
    work: {title: 'Work', values: {'desktop-widgets': true}},
    gaming: {title: 'Gaming', quiet: true, values: {'desktop-widgets': false, 'top-bar-assistant': false}},
    meeting: {title: 'Meeting', quiet: true, values: {'desktop-widgets': false, 'presentation-privacy': true}},
};
const KEYS = new Set(Object.values(ACTIVITIES).flatMap(({values}) => Object.keys(values)));

function profileEntries(settings, {background, controls, lock} = {}) {
    const entries = new Map();
    const add = (source, key, id = key) => {
        if (source?.settings_schema.has_key(key))
            entries.set(id, {source, key});
    };
    for (const key of [...KEYS, 'island-shape', 'island-theme'])
        add(settings, key);
    for (const key of ['light-wallpaper', 'dark-wallpaper'])
        add(controls, key);
    for (const key of ['picture-uri', 'picture-uri-dark'])
        add(background, key);
    add(lock, 'picture-uri', 'lock-wallpaper');
    return entries;
}

function storedChoices(current, name) {
    const choices = current.desktops?.[name];
    return choices && typeof choices === 'object' && !Array.isArray(choices) ? choices : {};
}

function state(settings) {
    try {
        const parsed = JSON.parse(settings.get_string(ACTIVITY_KEY));
        if (Object.hasOwn(ACTIVITIES, parsed?.name) && parsed.values &&
            typeof parsed.values === 'object' && !Array.isArray(parsed.values) && Array.isArray(parsed.protectedKeys))
            return parsed;
    } catch {
        // Accounts without a profile start in Personal.
    }
    return {name: 'personal', values: {}, protectedKeys: []};
}

export function activeProfile(settings) {
    return state(settings).name;
}

export function saveActivityDesktop(settings, changes, sources) {
    const current = state(settings);
    const writes = changes.filter(({before, value}) => !before.equal(value));
    if (current.name === 'personal') {
        applyPreset(writes);
        return;
    }

    const values = {...current.values};
    const choices = {...storedChoices(current, current.name)};
    const protectedKeys = new Set(current.protectedKeys);
    for (const [id, {source, key}] of profileEntries(settings, sources)) {
        const change = changes.find(item => item.source === source && item.key === key);
        if (!change)
            continue;

        const before = change.before.unpack();
        const previous = values[id];
        const original = !protectedKeys.has(id) && previous?.applied === before &&
            typeof previous.original === typeof before ? previous.original : before;
        const applied = change.value.unpack();
        choices[id] = applied;
        values[id] = {original, applied};
        protectedKeys.delete(id);
    }
    applyPreset([...writes, stateChange(settings, {
        ...current, values, protectedKeys: [...protectedKeys],
        desktops: {...current.desktops, [current.name]: choices},
    })]);
}

function stateChange(settings, next) {
    return {
        source: settings,
        key: ACTIVITY_KEY,
        before: settings.get_value(ACTIVITY_KEY),
        value: new GLib.Variant('s', JSON.stringify(next)),
    };
}

export function changeActivityProfile(settings, name, sources) {
    if (!Object.hasOwn(ACTIVITIES, name))
        throw new Error('Unknown activity profile.');
    const current = state(settings);
    if (current.name === name)
        return;

    const target = {...ACTIVITIES[name].values, ...storedChoices(current, name)};
    const entries = profileEntries(settings, sources);
    const protectedKeys = new Set(current.protectedKeys.filter(key => entries.has(key)));
    const values = {};
    const changes = [];

    for (const [id, {source, key}] of entries) {
        const before = source.get_value(key);
        const currentValue = before.unpack();
        const previous = current.values[id];
        if (Object.hasOwn(current.values, id) &&
            (typeof previous?.original !== typeof currentValue || currentValue !== previous?.applied))
            protectedKeys.add(id);
        if (protectedKeys.has(id))
            continue;
        const configured = Object.hasOwn(target, id) && typeof target[id] === typeof currentValue;
        if (!previous && !configured)
            continue;
        const original = previous?.original ?? currentValue;
        const applied = configured ? target[id] : original;
        const value = new GLib.Variant(before.get_type_string(), applied);
        if (!source.settings_schema.get_key(key).range_check(value))
            continue;
        if (!value.equal(before))
            changes.push({source, key, before, value});
        if (configured)
            values[id] = {original, applied};
    }
    changes.push(stateChange(settings, {
        ...current, name, values,
        protectedKeys: name === 'personal' ? [] : [...protectedKeys],
    }));
    applyPreset(changes);
}
