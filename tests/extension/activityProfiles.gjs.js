// SPDX-License-Identifier: GPL-3.0-or-later

import Gio from 'gi://Gio';

import {ACTIVITY_KEY, activeProfile, changeActivityProfile} from '../../gnome-extension/src/activityProfiles.js';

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

settings.set_string(ACTIVITY_KEY, '{"name":"gaming","values":true,"protectedKeys":[]}');
check(activeProfile(settings) === 'personal', 'Invalid profile containers must be ignored');
settings.set_string(ACTIVITY_KEY, '{"name":"gaming","values":{"desktop-widgets":{"original":"bad","applied":true}},"protectedKeys":[]}');
changeActivityProfile(settings, 'personal');
check(settings.get_boolean('desktop-widgets'), 'Invalid stored values must preserve the current preference');

print('ACTIVITY_PROFILE_TRANSITIONS_PASSED');
