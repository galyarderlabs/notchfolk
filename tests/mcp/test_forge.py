# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Galyarder Labs

"""Unit tests for the optional Forge Anything MCP bridge."""

import asyncio
import os
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

REPO = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(REPO / "mcp"))

from fastmcp import FastMCP
from tools import forge


class FakeClient:
    def __init__(self, result=None, error=None, delay=0):
        self.result = result
        self.error = error
        self.delay = delay
        self.calls = []

    async def __aenter__(self):
        if self.error:
            raise self.error
        return self

    async def __aexit__(self, *_args):
        return False

    async def call_tool(self, name, arguments, **_kwargs):
        self.calls.append((name, arguments))
        if self.delay:
            await asyncio.sleep(self.delay)
        return self.result


class ForgeBridgeTests(unittest.IsolatedAsyncioTestCase):
    def configured(self, **extra):
        values = {
            "FORGE_MCP_URL": "http://forge.invalid/mcp",
            "FORGE_MCP_KEY": "test-key-not-a-secret",
        }
        values.update(extra)
        return patch.dict(os.environ, values, clear=True)

    async def test_success_returns_data_and_forwards_arguments(self):
        result = SimpleNamespace(data={"skills": ["one"]}, content=[], is_error=False)
        client = FakeClient(result=result)
        with self.configured(), patch.object(forge, "_client", return_value=client):
            answer = await forge._request("read_skill", {"name": "one"})
        self.assertEqual(answer, {"ok": True, "result": {"skills": ["one"]}})
        self.assertEqual(client.calls, [("read_skill", {"name": "one"})])

    async def test_generic_forwarding_passes_any_tool_name_through(self):
        # No allowlist: a non-read Forge tool name is forwarded unchanged;
        # the Forge-side credential and scopes decide whether it may run.
        result = SimpleNamespace(data={"exit_code": 0}, content=[], is_error=False)
        client = FakeClient(result=result)
        with self.configured(), patch.object(forge, "_client", return_value=client):
            answer = await forge._request("shell", {"command": "true"})
        self.assertEqual(answer, {"ok": True, "result": {"exit_code": 0}})
        self.assertEqual(client.calls, [("shell", {"command": "true"})])

    async def test_not_configured_is_actionable(self):
        with patch.dict(os.environ, {}, clear=True):
            answer = await forge._request("list_skills", {})
        self.assertFalse(answer["ok"])
        self.assertIn("FORGE_MCP_URL and FORGE_MCP_KEY", answer["error"])

    async def test_unreachable_and_timeout_are_plain_errors(self):
        with self.configured(), patch.object(
                forge, "_client", return_value=FakeClient(error=OSError("connection refused"))):
            unreachable = await forge._request("list_skills", {})
        self.assertEqual(unreachable["ok"], False)
        self.assertIn("unreachable: connection refused", unreachable["error"])

        client = FakeClient(result=None, delay=0.05)
        with self.configured(), patch.object(forge, "TIMEOUT_SECONDS", 0.01), \
                patch.object(forge, "_client", return_value=client):
            timeout = await forge._request("list_skills", {})
        self.assertEqual(timeout["ok"], False)
        self.assertIn("timed out", timeout["error"])

    async def test_loop_guard_rejects_bridge_tools(self):
        for tool in ("notchfolk-call", "notchfolk"):
            with self.configured():
                loop = await forge._request(tool, {"tool": "list_tasks"})
            self.assertEqual(loop["ok"], False)
            self.assertIn("loop blocked", loop["error"])

    async def test_registered_schemas_and_scopes(self):
        async def authorize(_name):
            return None

        async def write(_name):
            return None

        mcp = FastMCP("forge-bridge-test")
        forge.register(mcp, authorize, write)
        tools = {tool.name: tool for tool in await mcp.list_tools(run_middleware=False)}
        self.assertEqual(set(tools), {"forge_call"})
        self.assertEqual(forge.READ_SCOPES, {})
        self.assertEqual(forge.WRITE_SCOPES, {"forge_call": "forge:write"})
        self.assertEqual(tools["forge_call"].parameters["required"], ["tool"])


if __name__ == "__main__":
    unittest.main()
