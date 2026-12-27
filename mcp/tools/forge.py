# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Galyarder Labs

"""Least-privilege proxies to an optional Forge Anything MCP server."""

import asyncio
import json
import os

from fastmcp import Client
from fastmcp.client.auth import BearerAuth
from fastmcp.client.transports import StreamableHttpTransport

DEFAULT_TOOLS = {
    "list_skills",
    "read_skill",
    "read_command",
    "skills-search",
    "memory-search",
}
LOOP_TOOLS = {"notchfolk"}
TIMEOUT_SECONDS = 30

READ_SCOPES = {
    "forge_list_skills": "forge:read",
    "forge_read_skill": "forge:read",
    "forge_read_command": "forge:read",
    "forge_skills_search": "forge:read",
    "forge_memory_search": "forge:read",
}
WRITE_SCOPES = {"forge_call": "forge:write"}


def _allowlist() -> set[str]:
    configured = os.getenv("FORGE_MCP_TOOLS")
    if configured is None:
        return DEFAULT_TOOLS
    return {item.strip() for item in configured.split(",") if item.strip()}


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
    if tool not in _allowlist():
        return {
            "ok": False,
            "error": f"Forge tool {tool!r} is not allowed; add it to FORGE_MCP_TOOLS to opt in",
        }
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
    async def forge_list_skills() -> dict:
        """List Forge Anything skills. Requires forge:read."""
        await authorize("forge_list_skills")
        return await _request("list_skills", {})

    @mcp.tool
    async def forge_read_skill(name: str) -> dict:
        """Read a Forge Anything skill by name. Requires forge:read."""
        await authorize("forge_read_skill")
        return await _request("read_skill", {"name": name})

    @mcp.tool
    async def forge_read_command(name: str) -> dict:
        """Read a Forge Anything slash command by name. Requires forge:read."""
        await authorize("forge_read_command")
        return await _request("read_command", {"name": name})

    @mcp.tool
    async def forge_skills_search(query: str, case_insensitive: bool = True,
                                  max_results: int = 20) -> dict:
        """Search Forge skills by a literal query. Requires forge:read."""
        await authorize("forge_skills_search")
        return await _request("skills-search", {
            "query": query,
            "case_insensitive": case_insensitive,
            "max_results": max_results,
        })

    @mcp.tool
    async def forge_memory_search(query: str, case_insensitive: bool = False,
                                  max_results: int = 50) -> dict:
        """Search Forge's memory corpus by a literal query. Requires forge:read."""
        await authorize("forge_memory_search")
        return await _request("memory-search", {
            "query": query,
            "case_insensitive": case_insensitive,
            "max_results": max_results,
        })

    @mcp.tool
    async def forge_call(tool: str, arguments: dict | None = None) -> dict:
        """Call an explicitly allowed Forge tool. Requires forge:write and FORGE_MCP_TOOLS opt-in."""
        await write("forge_call")
        return await _request(tool, arguments or {})
