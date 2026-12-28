# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Galyarder Labs

"""The one bridge domain of Notchfolk's MCP: Forge Anything.

The island's own data tools stay in server.py. Everything beyond the island
(system, browser, memory, notes, skills, office, accounts) is Forge's job,
reached through the single generic `forge_call` tool instead of duplicated
world domains here.
"""

from . import forge

DOMAINS = [forge]


def register(mcp, authorize, write):
    """Registers the Forge bridge; a missing Forge errors plainly per call."""
    for domain in DOMAINS:
        domain.register(mcp, authorize, write)


def scopes():
    """Every domain's scope maps, merged: {tool: scope} for read and for write."""
    read, written = {}, {}
    for domain in DOMAINS:
        read.update(domain.READ_SCOPES)
        written.update(domain.WRITE_SCOPES)
    return read, written
