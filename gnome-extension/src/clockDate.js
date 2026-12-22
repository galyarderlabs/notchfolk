// Copyright (C) 2026 Galyarder Labs

export function parseClockDateState(text) {
    if (typeof text !== 'string')
        return null;
    const value = text.trim();
    if (value === 'settled')
        return 'settled';
    return value === 'true' ? true : value === 'false' ? false : null;
}

function schemaDefault(settings) {
    return settings.settings_schema.get_key('clock-date').get_default_value().unpack();
}

function hasNonSchemaDefault(settings) {
    return settings.get_default_value('clock-date').unpack() !== schemaDefault(settings);
}

export function settleClockDate(settings, stored, consume, probe) {
    const value = parseClockDateState(stored);
    if (value === null)
        return 'pending';
    if (value === 'settled')
        return 'settled';
    if (settings.get_user_value('clock-date') === null) {
        if (!probe)
            return 'pending';
        const pristine = !hasNonSchemaDefault(settings) && !hasNonSchemaDefault(probe);
        if (pristine && value !== schemaDefault(settings))
            settings.set_boolean('clock-date', value);
    }
    return consume() ? 'settled' : 'pending';
}

export function clockDateVisible({enabled, recording, showsSong, karaoke, serviceDown}) {
    if (serviceDown || karaoke)
        return false;
    if (showsSong)
        return true;
    return Boolean(enabled && !recording);
}
