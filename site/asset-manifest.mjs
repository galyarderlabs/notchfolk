// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

const docsIcon = (name) => ({ name: `icons/${name}`, source: `docs/icons/${name}` });
const extensionIcon = (name) => ({ name: `icons/${name}`, source: `gnome-extension/icons/${name}` });
const docsCover = (name) => ({ name: `covers/${name}`, source: `docs/covers/${name}` });

const webIcons = [
  'notchfolk-apps.svg',
  'notchfolk-backward-symbolic.svg',
  'notchfolk-bell.svg',
  'notchfolk-camera.svg',
  'notchfolk-check-symbolic.svg',
  'notchfolk-chevron-down-symbolic.svg',
  'notchfolk-chevron-left-symbolic.svg',
  'notchfolk-chevron-right-symbolic.svg',
  'notchfolk-claude.svg',
  'notchfolk-close-symbolic.svg',
  'notchfolk-cloud-symbolic.svg',
  'notchfolk-flame.svg',
  'notchfolk-forward-symbolic.svg',
  'notchfolk-lyrics.svg',
  'notchfolk-mic-symbolic.svg',
  'notchfolk-minus-symbolic.svg',
  'notchfolk-moon.svg',
  'notchfolk-music.svg',
  'notchfolk-output.svg',
  'notchfolk-pause-symbolic.svg',
  'notchfolk-phone-symbolic.svg',
  'notchfolk-phone.svg',
  'notchfolk-play-symbolic.svg',
  'notchfolk-plus-symbolic.svg',
  'notchfolk-prayer.svg',
  'notchfolk-reset.svg',
  'notchfolk-router.svg',
  'notchfolk-settings.svg',
  'notchfolk-shelf.svg',
  'notchfolk-speaker-2-symbolic.svg',
  'notchfolk-sun-symbolic.svg',
  'notchfolk-terminal-symbolic.svg',
  'notchfolk-terminal.svg',
  'notchfolk-text.svg',
  'notchfolk-timer.svg',
  'notchfolk-video-symbolic.svg',
  'notchfolk-water-blue.svg',
  'notchfolk-water-fill.svg',
  'notchfolk-weather.svg',
  'notchfolk-wifi-symbolic.svg',
];

const extensionIcons = [
  'notchfolk-bell-off.svg',
  'notchfolk-clock-symbolic.svg',
  'notchfolk-globe.svg',
  'notchfolk-lyrics-fill.svg',
  'notchfolk-output-fill.svg',
  'notchfolk-mic-off-symbolic.svg',
  'notchfolk-open-symbolic.svg',
  'notchfolk-pin-fill.svg',
  'notchfolk-search.svg',
  'notchfolk-speaker-off-symbolic.svg',
  'notchfolk-sunset-symbolic.svg',
  'notchfolk-water.svg',
];

export const assetManifest = [
  { name: 'icon.svg', source: 'docs/icon.svg' },
  { name: 'fonts/InterVariable.ttf', source: 'data/fonts/InterVariable.ttf' },
  { name: 'fonts/Inter-LICENSE.txt', source: 'data/fonts/Inter-LICENSE.txt' },
  ...webIcons.map(docsIcon),
  ...extensionIcons.map(extensionIcon),
  docsCover('avatar.png'),
  docsCover('bleachers.png'),
];
