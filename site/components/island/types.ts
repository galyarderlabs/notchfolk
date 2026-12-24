// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {createDemoContext} from '../../../docs/island/demo/runtime.js';

export type IslandContext = ReturnType<typeof createDemoContext>;
export type IslandState = ReturnType<IslandContext['getState']>;
