// SPDX-License-Identifier: GPL-3.0-or-later

// What the widget gallery lists: the widget catalogue is data, so the
// featured sizes, category filter and search can be tested without GNOME.

export const SIZE_NAMES = {small: 'Small', medium: 'Medium', large: 'Large'};

// The one size shown per type while browsing All Widgets.
export const FEATURED = {calendar: 'small', weather: 'medium', calories: 'medium', usage: 'medium'};

/** Choices for the gallery: a category shows every size, a search shows every matching type. */
export function galleryChoices(types, {type = null, query = ''} = {}) {
    const text = query.trim().toLowerCase();
    const entries = Object.entries(types).filter(([key, {name}]) =>
        text ? name.toLowerCase().includes(text) : !type || type === key);
    return entries.map(([key, {sizes}]) => ({
        type: key,
        sizes: [...(text || type ? sizes : [FEATURED[key] ?? sizes[0]])],
    }));
}

/** Heading shown above the gallery grid. */
export function galleryHeading(types, {type = null, query = ''} = {}) {
    const text = query.trim().toLowerCase();
    return text ? 'Search results' : type ? types[type].name : 'Available widgets';
}
