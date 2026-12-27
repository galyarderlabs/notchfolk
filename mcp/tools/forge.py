# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Galyarder Labs

"""Generic proxy to a Forge Anything MCP server.

One tool, ``forge_call``, forwards any existing Forge MCP tool by name —
the MCP-as-a-tool pattern, like Forge's own ``artcraft-call`` forwarding
to FigCraft. There are no typed wrappers and no allowlist.

Same machine is the default: Notchfolk spawns the locally installed
``forge-anything mcp`` over stdio — no URL, no key, nothing to configure —
and keeps that subprocess warm across calls, like the Office domain does
with OfficeCLI. ``FORGE_MCP_COMMAND`` overrides the local command.
``FORGE_MCP_URL`` + ``FORGE_MCP_KEY`` remain only as an optional remote
override for a Forge on another machine. Locally ``forge_call`` itself is
gated behind ``forge:write``, because a forwarded call can do anything
Forge on this machine (or the remote credential) allows.
"""

import asyncio
import json
import os
import shlex
import shutil
from pathlib import Path

from fastmcp import Client
from fastmcp.client.auth import BearerAuth
from fastmcp.client.transports import StdioTransport, StreamableHttpTransport

LOOP_TOOLS = {"notchfolk-call", "notchfolk"}
TIMEOUT_SECONDS = 30
BINARY = "forge-anything"

READ_SCOPES = {}
WRITE_SCOPES = {"forge_call": "forge:write"}


def _discover_binary() -> str | None:
    """The local Forge CLI: PATH first, then the usual install locations,
    the same discovery Forge itself uses for the ArtCraft CLIs."""
    found = shutil.which(BINARY)
    if found:
        return found
    for directory in (Path.home() / ".local" / "bin", Path.home() / ".cargo" / "bin"):
        candidate = directory / BINARY
        if candidate.is_file() and os.access(candidate, os.X_OK):
            return str(candidate)
    return None


def _local_command() -> list[str] | None:
    """The argv that runs Forge's MCP server on this machine, or None when
    Forge is not installed here. ``FORGE_MCP_COMMAND`` (a shell-style
    command line) overrides discovery entirely."""
    override = os.getenv("FORGE_MCP_COMMAND", "").strip()
    if override:
        try:
            argv = shlex.split(override)
        except ValueError:
            return None
        if not argv:
            return None
        program = argv[0]
        if "/" in program:
            if not (Path(program).is_file() and os.access(program, os.X_OK)):
                return None
        elif not shutil.which(program):
            return None
        return argv
    binary = _discover_binary()
    return [binary, "mcp"] if binary else None


def _target() -> tuple | dict:
    """Where forge_call goes: ("stdio", argv) on this machine by default,
    ("http", url, key) when the remote override is configured, or a plain
    error dict when neither is available."""
    url = os.getenv("FORGE_MCP_URL", "").strip()
    key = os.getenv("FORGE_MCP_KEY", "").strip()
    if url or key:
        if not url or not key:
            return {
                "ok": False,
                "error": "Forge MCP remote override is incomplete; "
                         "set both FORGE_MCP_URL and FORGE_MCP_KEY, or neither "
                         "to use the Forge installed on this machine",
            }
        return ("http", url, key)
    command = _local_command()
    if command is None:
        return {
            "ok": False,
            "error": f"Forge Anything is not installed on this machine "
                     f"(looked for '{BINARY}' on PATH, in ~/.local/bin and "
                     f"~/.cargo/bin). Install Forge Anything, set "
                     f"FORGE_MCP_COMMAND to its MCP command, or set "
                     f"FORGE_MCP_URL and FORGE_MCP_KEY for a remote Forge.",
        }
    return ("stdio", tuple(command))


def _make_client(target: tuple) -> Client:
    if target[0] == "http":
        _, url, key = target
        return Client(
            StreamableHttpTransport(url),
            auth=BearerAuth(key),
            timeout=TIMEOUT_SECONDS,
            init_timeout=min(10, TIMEOUT_SECONDS),
        )
    command = list(target[1])
    return Client(
        StdioTransport(command[0], command[1:], keep_alive=True),
        timeout=TIMEOUT_SECONDS,
        init_timeout=min(10, TIMEOUT_SECONDS),
    )


_CLIENT: Client | None = None
_CLIENT_TARGET: tuple | None = None
_STARTING: asyncio.Lock | None = None


async def _warm_client(target: tuple) -> Client:
    """The warm proxy: one Forge subprocess (or remote session), kept alive
    across calls like office.py's. The lock holds the first start whole —
    a concurrent call cannot see a client half-entered. A changed target
    (configuration edited, service restarted into a new shape) replaces
    the cached client instead of reusing the wrong peer."""
    global _CLIENT, _CLIENT_TARGET, _STARTING
    if _CLIENT is not None and _CLIENT_TARGET == target:
        return _CLIENT
    if _STARTING is None:
        _STARTING = asyncio.Lock()
    async with _STARTING:
        if _CLIENT is not None and _CLIENT_TARGET == target:
            return _CLIENT
        await _drop_client_locked()
        client = _make_client(target)
        await client.__aenter__()
        # Only a client that started whole is kept: a failed start leaves
        # nothing behind to be reused as broken.
        _CLIENT = client
        _CLIENT_TARGET = target
    return _CLIENT


async def _drop_client_locked() -> None:
    global _CLIENT, _CLIENT_TARGET
    client, _CLIENT, _CLIENT_TARGET = _CLIENT, None, None
    if client is not None:
        try:
            await client.__aexit__(None, None, None)
        except Exception:
            pass


async def _drop_client() -> None:
    """Forget the warm client so the next call respawns Forge fresh —
    a dead or timed-out peer is never reused as broken."""
    global _STARTING
    if _STARTING is None:
        _STARTING = asyncio.Lock()
    async with _STARTING:
        await _drop_client_locked()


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
    target = _target()
    if isinstance(target, dict):
        return target
    where = target[1] if target[0] == "http" else " ".join(target[1])
    try:
        client = await asyncio.wait_for(_warm_client(target), timeout=TIMEOUT_SECONDS)
        result = await asyncio.wait_for(
            client.call_tool(tool, arguments, raise_on_error=False),
            timeout=TIMEOUT_SECONDS,
        )
    except asyncio.TimeoutError:
        await _drop_client()
        return {
            "ok": False,
            "error": f"Forge MCP ({where}) is unreachable: timed out after {TIMEOUT_SECONDS}s",
        }
    except Exception as error:
        await _drop_client()
        return {"ok": False, "error": f"Forge MCP ({where}) is unreachable: {error}"}
    value = _result_text(result)
    if getattr(result, "is_error", False):
        return {"ok": False, "error": str(value)}
    return {"ok": True, "result": value}


def register(mcp, authorize, write):
    """Register the Forge bridge without probing or requiring Forge at startup."""

    @mcp.tool
    async def forge_call(tool: str, arguments: dict | None = None) -> dict:
        """Call any existing Forge Anything MCP tool by name, forwarding
        `arguments` unchanged. By default this spawns the Forge installed
        on this machine (`forge-anything mcp` over stdio) — no URL or key
        to configure. Requires forge:write. Forge's own `notchfolk-call`
        bridge tool is always refused (loop guard)."""
        await write("forge_call")
        return await _request(tool, arguments or {})
