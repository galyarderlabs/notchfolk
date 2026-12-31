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

export function changeActivityProfile(settings, name) {
    if (!Object.hasOwn(ACTIVITIES, name))
        throw new Error('Unknown activity profile.');
    const current = state(settings);
    if (current.name === name)
        return;

    const target = ACTIVITIES[name].values;
    const protectedKeys = new Set(current.protectedKeys.filter(key => KEYS.has(key)));
    const values = {};
    const changes = [];

    for (const key of KEYS) {
        const before = settings.get_value(key);
        const currentValue = before.unpack();
        const hadPrevious = Object.hasOwn(current.values, key);
        const previous = hadPrevious ? current.values[key] : null;
        if (hadPrevious && (typeof previous?.original !== typeof currentValue || currentValue !== previous?.applied))
            protectedKeys.add(key);
        if (protectedKeys.has(key))
            continue;
        if (!previous && !Object.hasOwn(target, key))
            continue;
        const original = previous?.original ?? currentValue;
        const applied = Object.hasOwn(target, key) ? target[key] : original;
        const value = new GLib.Variant(before.get_type_string(), applied);
        if (!settings.settings_schema.get_key(key).range_check(value))
            throw new Error(`Invalid profile value for ${key}.`);
        if (!value.equal(before))
            changes.push({source: settings, key, before, value});
        if (Object.hasOwn(target, key))
            values[key] = {original, applied};
    }
    changes.push({
        source: settings,
        key: ACTIVITY_KEY,
        before: settings.get_value(ACTIVITY_KEY),
        value: new GLib.Variant('s', JSON.stringify({
            // Personal ends the profile session. A later profile takes a fresh baseline.
            name, values, protectedKeys: name === 'personal' ? [] : [...protectedKeys],
        })),
    });
    applyPreset(changes);
}
