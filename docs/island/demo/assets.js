// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

export function resolveAssetReferences(html, assetUrl) {
  return html.replace(/(src=")(icons\/|covers\/)([^"]+)(")/g,
    (_, before, folder, name, after) => `${before}${assetUrl(`${folder}${name}`)}${after}`);
}
