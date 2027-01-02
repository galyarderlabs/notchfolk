// SPDX-License-Identifier: GPL-3.0-or-later

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {ACTIVITY_KEY, activeProfile, changeActivityProfile, saveActivityDesktop} from '../../gnome-extension/src/activityProfiles.js';

const id = 'org.gnome.shell.extensions.notchfolk';
const settings = new Gio.Settings({schema_id: id});
const check = (condition, message) => {
    if (!condition)
        throw new Error(message);
};

settings.set_boolean('desktop-widgets', false);
changeActivityProfile(settings, 'work');
check(settings.get_boolean('desktop-widgets'), 'Work should show widgets');
settings.set_boolean('desktop-widgets', false);
changeActivityProfile(settings, 'meeting');
check(activeProfile(settings) === 'meeting' && settings.get_boolean('presentation-privacy'), 'Meeting should enable privacy');
settings.set_boolean('desktop-widgets', true);
const reopened = new Gio.Settings({schema_id: id});
changeActivityProfile(reopened, 'gaming');
check(reopened.get_boolean('desktop-widgets'), 'An edit made in Work must survive the next profiles');
check(!reopened.get_boolean('presentation-privacy'), 'Leaving Meeting should restore privacy');
changeActivityProfile(reopened, 'personal');
check(reopened.get_boolean('desktop-widgets'), 'Personal must preserve the most recent manual change');

settings.set_boolean('top-bar-assistant', true);
changeActivityProfile(settings, 'gaming');
check(!settings.get_boolean('top-bar-assistant'), 'Gaming should hide the assistant shortcut');
changeActivityProfile(settings, 'personal');
check(settings.get_boolean('top-bar-assistant'), 'Personal should restore the assistant shortcut');

// Desktop Setup while Meeting is active must keep a Personal baseline,
// including an implicit choice to keep the existing wallpaper.
const background = new Gio.Settings({schema_id: 'org.gnome.desktop.background'});
const sources = {background};
settings.set_string('island-shape', 'pill');
settings.set_string('island-theme', 'crystal');
settings.set_boolean('desktop-widgets', true);
settings.set_boolean('top-bar-assistant', true);
background.set_string('picture-uri', 'file:///personal-light.jpg');
background.set_string('picture-uri-dark', 'file:///personal-dark.jpg');
changeActivityProfile(settings, 'meeting', sources);

const stage = (source, key, next) => {
    const before = source.get_value(key);
    return {source, key, before, value: new GLib.Variant(before.get_type_string(), next)};
};
saveActivityDesktop(settings, [
    stage(settings, 'island-shape', 'notch'),
    stage(settings, 'island-theme', 'black'),
    stage(settings, 'desktop-widgets', false),
    stage(settings, 'top-bar-assistant', false),
    stage(background, 'picture-uri', 'file:///cloud-forest.jpg'),
    stage(background, 'picture-uri-dark', 'file:///cloud-forest.jpg'),
], sources);

changeActivityProfile(reopened, 'personal', sources);
check(reopened.get_string('island-shape') === 'pill' && reopened.get_string('island-theme') === 'crystal',
    'Personal restores Pill and Crystal after Meeting setup');
check(reopened.get_boolean('top-bar-assistant') && reopened.get_boolean('desktop-widgets'),
    'Personal restores both visibility settings');
check(background.get_string('picture-uri') === 'file:///personal-light.jpg' &&
    background.get_string('picture-uri-dark') === 'file:///personal-dark.jpg',
    'Personal restores both previous wallpaper slots');
changeActivityProfile(reopened, 'meeting', sources);
check(reopened.get_string('island-shape') === 'notch' && reopened.get_string('island-theme') === 'black' &&
    !reopened.get_boolean('desktop-widgets') && !reopened.get_boolean('top-bar-assistant') &&
    background.get_string('picture-uri-dark') === 'file:///cloud-forest.jpg',
    'Meeting reapplies its saved desktop setup');
changeActivityProfile(reopened, 'personal', sources);

const appearances = {
    work: ['notch', 'glass', true, false, 'work'],
    gaming: ['pill', 'clear', false, true, 'gaming'],
    meeting: ['notch', 'black', false, false, 'cloud-forest'],
};
for (const [profile, [shape, theme, widgets, assistant, wallpaper]] of Object.entries(appearances)) {
    changeActivityProfile(settings, profile, sources);
    saveActivityDesktop(settings, [
        stage(settings, 'island-shape', shape),
        stage(settings, 'island-theme', theme),
        stage(settings, 'desktop-widgets', widgets),
        stage(settings, 'top-bar-assistant', assistant),
        stage(background, 'picture-uri', `file:///${wallpaper}-light.jpg`),
        stage(background, 'picture-uri-dark', `file:///${wallpaper}-dark.jpg`),
    ], sources);
}

const expected = {...appearances, personal: ['pill', 'crystal', true, true, 'personal']};
const verifyDesktop = (profile, previous) => {
    const [shape, theme, widgets, assistant, wallpaper] = expected[profile];
    const transition = `${previous} to ${profile}`;
    check(activeProfile(reopened) === profile, `${transition} selects the target profile`);
    check(reopened.get_string('island-shape') === shape && reopened.get_string('island-theme') === theme,
        `${transition} restores island shape and material`);
    check(reopened.get_boolean('desktop-widgets') === widgets &&
        reopened.get_boolean('top-bar-assistant') === assistant,
        `${transition} restores widget and Assistant visibility`);
    check(background.get_string('picture-uri') === `file:///${wallpaper}-light.jpg` &&
        background.get_string('picture-uri-dark') === `file:///${wallpaper}-dark.jpg`,
        `${transition} restores both wallpapers`);
};
for (const previous of Object.keys(expected)) {
    for (const profile of Object.keys(expected)) {
        if (profile === previous)
            continue;
        changeActivityProfile(reopened, previous, sources);
        changeActivityProfile(reopened, profile, sources);
        verifyDesktop(profile, previous);
    }
}
changeActivityProfile(reopened, 'personal', sources);

settings.set_string(ACTIVITY_KEY, '{"name":"gaming","values":true,"protectedKeys":[]}');
check(activeProfile(settings) === 'personal', 'Invalid profile containers must be ignored');
settings.set_string(ACTIVITY_KEY, '{"name":"gaming","values":{"desktop-widgets":{"original":"bad","applied":true}},"protectedKeys":[]}');
changeActivityProfile(settings, 'personal');
check(settings.get_boolean('desktop-widgets'), 'Invalid stored values must preserve the current preference');

print('ACTIVITY_PROFILE_TRANSITIONS_PASSED');
