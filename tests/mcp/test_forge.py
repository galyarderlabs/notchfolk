# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Galyarder Labs

"""Unit tests for the optional Forge Anything MCP bridge."""

import asyncio
import os
import stat
import sys
import tempfile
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
        self.entered = 0
        self.exited = 0

    async def __aenter__(self):
        self.entered += 1
        if self.error:
            raise self.error
        return self

    async def __aexit__(self, *_args):
        self.exited += 1
        return False

    async def call_tool(self, name, arguments, **_kwargs):
        self.calls.append((name, arguments))
        if self.delay:
            await asyncio.sleep(self.delay)
        return self.result


def make_executable(path: Path) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("#!/bin/sh\n")
    path.chmod(path.stat().st_mode | stat.S_IXUSR)
    return path


class ForgeBridgeTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        await forge._drop_client()
        forge._STARTING = None

    async def asyncTearDown(self):
        await forge._drop_client()
        forge._STARTING = None

    def local_env(self, home: Path, path: str = ""):
        """No bridge variables at all: the same-machine default. HOME and
        PATH point at the test's own directories so discovery is exact."""
        return patch.dict(os.environ, {"HOME": str(home), "PATH": path}, clear=True)

    def remote_env(self, **extra):
        values = {
            "FORGE_MCP_URL": "http://forge.invalid/mcp",
            "FORGE_MCP_KEY": "test-key-not-a-secret",
        }
        values.update(extra)
        return patch.dict(os.environ, values, clear=True)

    async def test_default_spawns_local_forge_over_stdio(self):
        # No FORGE_MCP_* at all: discovery finds forge-anything in
        # ~/.local/bin and the target is a stdio spawn, no URL, no key.
        result = SimpleNamespace(data={"skills": ["one"]}, content=[], is_error=False)
        client = FakeClient(result=result)
        targets = []
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            binary = make_executable(home / ".local" / "bin" / "forge-anything")
            with self.local_env(home), patch.object(
                    forge, "_make_client",
                    side_effect=lambda target: targets.append(target) or client):
                answer = await forge._request("read_skill", {"name": "one"})
        self.assertEqual(answer, {"ok": True, "result": {"skills": ["one"]}})
        self.assertEqual(targets, [("stdio", (str(binary), "mcp"))])
        self.assertEqual(client.calls, [("read_skill", {"name": "one"})])

    async def test_discovery_checks_path_then_cargo_bin(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp) / "home"
            path_dir = Path(tmp) / "pathbin"
            on_path = make_executable(path_dir / "forge-anything")
            make_executable(home / ".cargo" / "bin" / "forge-anything")
            with self.local_env(home, path=str(path_dir)):
                self.assertEqual(forge._local_command(), [str(on_path), "mcp"])
            with self.local_env(home):
                self.assertEqual(
                    forge._local_command(),
                    [str(home / ".cargo" / "bin" / "forge-anything"), "mcp"])

    async def test_command_override_replaces_discovery(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            custom = make_executable(home / "my-forge")
            env = {"HOME": str(home), "PATH": "",
                   "FORGE_MCP_COMMAND": f"{custom} mcp --flag"}
            with patch.dict(os.environ, env, clear=True):
                self.assertEqual(forge._local_command(), [str(custom), "mcp", "--flag"])
            env["FORGE_MCP_COMMAND"] = "/no/such/forge mcp"
            with patch.dict(os.environ, env, clear=True):
                self.assertIsNone(forge._local_command())

    async def test_warm_client_is_reused_and_respawned_after_failure(self):
        result = SimpleNamespace(data={"ok": 1}, content=[], is_error=False)
        clients = [FakeClient(result=result), FakeClient(error=OSError("died")),
                   FakeClient(result=result)]
        made = []
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            make_executable(home / ".local" / "bin" / "forge-anything")
            with self.local_env(home), patch.object(
                    forge, "_make_client",
                    side_effect=lambda target: made.append(target) or clients[len(made) - 1]):
                first = await forge._request("list_skills", {})
                second = await forge._request("list_skills", {})
                self.assertEqual(len(made), 1)  # warm: one spawn, reused
                await forge._drop_client()
                failed = await forge._request("list_skills", {})
                self.assertFalse(failed["ok"])
                self.assertIn("unreachable: died", failed["error"])
                # The dead client was dropped, not kept: next call respawns.
                third = await forge._request("list_skills", {})
        self.assertTrue(first["ok"] and second["ok"] and third["ok"])
        self.assertEqual(len(made), 3)
        self.assertEqual(clients[0].entered, 1)
        self.assertEqual(clients[0].exited, 1)

    async def test_not_installed_is_a_plain_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.local_env(Path(tmp)), patch.object(forge, "_make_client") as make:
                answer = await forge._request("list_skills", {})
        self.assertFalse(answer["ok"])
        self.assertIn("not installed on this machine", answer["error"])
        self.assertIn("forge-anything", answer["error"])
        self.assertIn("~/.local/bin", answer["error"])
        self.assertIn("~/.cargo/bin", answer["error"])
        make.assert_not_called()

    async def test_remote_override_wins_over_local(self):
        # URL+KEY set: the remote Forge is used and local discovery is
        # never consulted, even with a local binary present.
        result = SimpleNamespace(data={"exit_code": 0}, content=[], is_error=False)
        client = FakeClient(result=result)
        targets = []
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            make_executable(home / ".local" / "bin" / "forge-anything")
            env = {"HOME": str(home), "PATH": "",
                   "FORGE_MCP_URL": "http://forge.invalid/mcp",
                   "FORGE_MCP_KEY": "test-key-not-a-secret"}
            with patch.dict(os.environ, env, clear=True), \
                    patch.object(forge, "_local_command",
                                 side_effect=AssertionError("local consulted")), \
                    patch.object(forge, "_make_client",
                                 side_effect=lambda target: targets.append(target) or client):
                # Generic forwarding: no allowlist, any tool name passes
                # through; the remote credential decides what may run.
                answer = await forge._request("shell", {"command": "true"})
        self.assertEqual(answer, {"ok": True, "result": {"exit_code": 0}})
        self.assertEqual(targets, [("http", "http://forge.invalid/mcp",
                                     "test-key-not-a-secret")])
        self.assertEqual(client.calls, [("shell", {"command": "true"})])

    async def test_partial_remote_override_is_a_plain_error(self):
        for env in ({"FORGE_MCP_URL": "http://forge.invalid/mcp"},
                    {"FORGE_MCP_KEY": "test-key-not-a-secret"}):
            with patch.dict(os.environ, env, clear=True), \
                    patch.object(forge, "_make_client") as make:
                answer = await forge._request("list_skills", {})
            self.assertFalse(answer["ok"])
            self.assertIn("both FORGE_MCP_URL and FORGE_MCP_KEY", answer["error"])
            make.assert_not_called()

    async def test_unreachable_and_timeout_are_plain_errors(self):
        with self.remote_env(), patch.object(
                forge, "_make_client",
                return_value=FakeClient(error=OSError("connection refused"))):
            unreachable = await forge._request("list_skills", {})
        self.assertEqual(unreachable["ok"], False)
        self.assertIn("unreachable: connection refused", unreachable["error"])

        client = FakeClient(result=None, delay=0.05)
        with self.remote_env(), patch.object(forge, "TIMEOUT_SECONDS", 0.01), \
                patch.object(forge, "_make_client", return_value=client):
            timeout = await forge._request("list_skills", {})
        self.assertEqual(timeout["ok"], False)
        self.assertIn("timed out", timeout["error"])

    async def test_loop_guard_rejects_bridge_tools(self):
        for tool in ("notchfolk-call", "notchfolk"):
            with patch.dict(os.environ, {}, clear=True):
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
