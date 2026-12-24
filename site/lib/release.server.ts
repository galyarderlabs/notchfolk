// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// Single factual source for the current Notchfolk release and install
// command. Landing copy reads from here; do not restate these values in
// components.

export const RELEASE = {
  version: '1.9.0',
  tag: 'v1.9.0',
  name: 'Notchfolk 1.9.0',
  published: '2026-12-22',
  url: 'https://github.com/galyarderlabs/notchfolk/releases/tag/v1.9.0',
  deb: 'https://github.com/galyarderlabs/notchfolk/releases/download/v1.9.0/notchfolk_1.9.0_amd64.deb',
  rpm: 'https://github.com/galyarderlabs/notchfolk/releases/download/v1.9.0/notchfolk-1.9.0-1.x86_64.rpm',
  tarball: 'https://github.com/galyarderlabs/notchfolk/releases/download/v1.9.0/notchfolk-1.9.0-x86_64-linux.tar.gz',
} as const;

export const INSTALL_COMMAND = 'curl -fsSL https://raw.githubusercontent.com/galyarderlabs/notchfolk/main/get.sh | bash';
