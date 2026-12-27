# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Galyarder Labs

"""Generic proxy to an optional Forge Anything MCP server.

One tool, ``forge_call``, forwards any existing Forge MCP tool by name —
the MCP-as-a-tool pattern, like Forge's own ``artcraft-call`` forwarding
to FigCraft. There are no typed wrappers and no allowlist: the peer
credential and its scopes on the Forge side are the authority for what
may run, and locally ``forge_call`` itself is gated behind ``forge:write``.
"""

import asyncio
import json
import os

from fastmcp import Client
from fastmcp.client.auth import BearerAuth
from fastmcp.client.transports import StreamableHttpTransport

LOOP_TOOLS = {"notchfolk-call", "notchfolk"}
TIMEOUT_SECONDS = 30

READ_SCOPES = {}
WRITE_SCOPES = {"forge_call": "forge:write"}


def _client(url: str, key: str) -> Client:
    return Client(
        StreamableHttpTransport(url),
        auth=BearerAuth(key),
        timeout=TIMEOUT_SECONDS,
        init_timeout=min(10, TIMEOUT_SECONDS),
    )


def _result_text(result) -> object:
    if getattr(result, "data", None) is not None:
        return result.data
    values = []
    for block in getattr(result, "content", []):
        text = getattr(block, "text", None)
        if text is None:
            continue
        try:
            values.append(json.loads(text))
        except (TypeError, ValueError):
            values.append(text)
    if len(values) == 1:
        return values[0]
    return values


async def _request(tool: str, arguments: dict) -> dict:
    if tool in LOOP_TOOLS:
        return {"ok": False, "error": f"Forge bridge loop blocked: {tool} cannot be proxied"}
    url = os.getenv("FORGE_MCP_URL", "").strip()
    key = os.getenv("FORGE_MCP_KEY", "").strip()
    if not url or not key:
        return {
            "ok": False,
            "error": "Forge MCP is not configured; set FORGE_MCP_URL and FORGE_MCP_KEY",
        }

    async def call():
        async with _client(url, key) as client:
            return await client.call_tool(tool, arguments, raise_on_error=False)

    try:
        result = await asyncio.wait_for(call(), timeout=TIMEOUT_SECONDS)
    except asyncio.TimeoutError:
        return {
            "ok": False,
            "error": f"Forge MCP at {url} is unreachable: timed out after {TIMEOUT_SECONDS}s",
        }
    except Exception as error:
        return {"ok": False, "error": f"Forge MCP at {url} is unreachable: {error}"}
    value = _result_text(result)
    if getattr(result, "is_error", False):
        return {"ok": False, "error": str(value)}
    return {"ok": True, "result": value}


def register(mcp, authorize, write):
    """Register the Forge bridge without probing or requiring Forge at startup."""

    @mcp.tool
    async def forge_call(tool: str, arguments: dict | None = None) -> dict:
        """Call any existing Forge Anything MCP tool by name, forwarding
        `arguments` unchanged. Requires forge:write. The Forge-side
        credential decides what may actually run; Forge's own
        `notchfolk-call` bridge tool is always refused (loop guard)."""
        await write("forge_call")
        return await _request(tool, arguments or {})
