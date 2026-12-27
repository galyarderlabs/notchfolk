// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

const GNOME_ICONS = {
    'airdrop': 'document-send-symbolic',
    'airplay-audio': 'audio-speakers-symbolic',
    'airpods': 'audio-headphones-symbolic',
    'apps-grid': 'view-app-grid-symbolic',
    'appstore': 'system-software-install-symbolic',
    'bluetooth': 'bluetooth-active-symbolic',
    'bluetooth-connected': 'bluetooth-active-symbolic',
    'caffeine': 'preferences-system-power-symbolic',
    'calculator': 'accessories-calculator-symbolic',
    'clipboard': 'edit-paste-symbolic',
    'control-center': 'emblem-system-symbolic',
    'control-center-panel': 'emblem-system-symbolic',
    'dark-mode': 'weather-clear-night-symbolic',
    'ethernet': 'network-wired-symbolic',
    'folder': 'folder-symbolic',
    'media-next': 'media-skip-forward-symbolic',
    'media-pause': 'media-playback-pause-symbolic',
    'media-play': 'media-playback-start-symbolic',
    'media-previous': 'media-skip-backward-symbolic',
    'mirror': 'video-display-symbolic',
    'moon': 'notifications-disabled-symbolic',
    'record': 'media-record-symbolic',
    'screenshot': 'applets-screenshooter-symbolic',
    'shortcuts': 'system-run-symbolic',
    'speaker-high': 'audio-volume-high-symbolic',
    'speaker-low': 'audio-volume-low-symbolic',
    'spotlight-panel': 'system-search-symbolic',
    'timer': 'alarm-symbolic',
    'wifi': 'network-wireless-signal-excellent-symbolic',
    'wifi-1': 'network-wireless-signal-weak-symbolic',
    'wifi-2': 'network-wireless-signal-ok-symbolic',
    'wifi-3': 'network-wireless-signal-excellent-symbolic',
    'wifi-disabled': 'network-wireless-disabled-symbolic',
    'wifi-error': 'network-wireless-no-route-symbolic',
};

export function iconProps(name) {
    if (!name.startsWith('ext:'))
        return {icon_name: name};
    const key = name.slice(4).replace(/-(?:white|black|blue|red)(?=-|$)/g, '');
    const battery = /^battery-(\d+)(-charging)?$/.exec(key);
    const icon = battery
        ? `battery-level-${Math.round(Number(battery[1]) / 10) * 10}${battery[2] ?? ''}-symbolic`
        : GNOME_ICONS[key] ?? 'emblem-system-symbolic';
    return {icon_name: icon};
}

export function setIcon(actor, name) {
    const {icon_name: iconName} = iconProps(name);
    if (actor.icon_name !== iconName)
        actor.icon_name = iconName;
}

export const setPanelIcon = setIcon;

// Symbolic icons take their foreground from the panel or menu theme automatically.
export function refreshIconTone() {}
