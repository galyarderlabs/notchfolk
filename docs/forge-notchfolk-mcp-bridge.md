# Forge Anything ↔ Notchfolk MCP bridge

## Goal and boundaries

The bridge makes each server's existing MCP available as **one generic tool**
inside the other: the whole peer MCP as a single tool that forwards a call by
name, the same pattern as Forge's `artcraft-call` forwarding to FigCraft.
There are no typed wrappers mirroring individual peer tools and no allowlist
environment variables to maintain — a new tool on either side is reachable
through the bridge as soon as it exists there, under its real name.

Each server remains independently installable and usable. Bridge configuration
is optional, there is no startup probe, and an absent or failed peer produces
a plain tool error without affecting unrelated tools. This change adds no
release, version, site, or deployment work. Same machine is the default:
Notchfolk spawns the locally installed `forge-anything mcp` over stdio, the
same way Forge's `artcraft-call` spawns an ArtCraft CLI's `mcp` subcommand —
no URL, no key, nothing to configure. A Forge on another machine remains
reachable through an optional HTTP + bearer-key override. Calls have a
deadline of at most 30 seconds.

## Architecture

### Forge tools in Notchfolk

`mcp/tools/forge.py` registers exactly one tool:

`forge_call({tool: string, arguments?: object = {}})`

`tool` is the exact name of an existing Forge Anything MCP tool and
`arguments` is its existing MCP argument object, forwarded unchanged. By
default Notchfolk discovers the `forge-anything` binary (on `PATH`, then in
`~/.local/bin`, then in `~/.cargo/bin` — the same discovery Forge itself
uses for the ArtCraft CLIs), spawns `forge-anything mcp` over stdio through
FastMCP's `StdioTransport`, and keeps that subprocess warm across calls,
like the Office domain keeps OfficeCLI warm. A dead or timed-out peer is
dropped, so the next call respawns it fresh. For example,
`forge_call("list_skills")` and `forge_call("read_skill", {"name": "…"})`
call Forge's own tools under their real names; write and destructive Forge
tools are forwarded the same way. Only when `FORGE_MCP_URL` and
`FORGE_MCP_KEY` are both set does the bridge instead call that remote
Forge's `POST /mcp` endpoint through FastMCP's streamable HTTP client.

Because a forwarded call can do anything Forge on this machine (or the
remote credential) allows — reads and writes alike — `forge_call` is gated
locally as a write:
it requires the `forge:write` scope, is hidden from clients without that
scope, and for keyless loopback callers also requires `forge_call` in
`NOTCHFOLK_MCP_WRITE_TOOLS`. There is no read scope for the bridge and no
allowlist variable.

### Notchfolk tools in Forge

Forge registers exactly one tool, the mirror image:

`notchfolk-call({tool: string, arguments?: object = {}})`

`tool` is the exact name of an existing Notchfolk MCP tool and `arguments`
is its existing MCP argument object, forwarded unchanged. It performs the
MCP initialize/initialized handshake, preserves the returned session id,
then calls `tools/call` over streamable HTTP. The tool is conservatively
annotated as mutating and open-world, because a forwarded call may write.
There is no typed wrapper per Notchfolk tool and no allowlist variable.

## Configuration

No credential is stored in source, documentation examples, generated files,
or logs. On the same machine there is nothing to configure: install Forge
Anything and `forge_call` finds it. These variables are the entire optional
bridge configuration:

| Server | Environment variable | Meaning |
| --- | --- | --- |
| Notchfolk | `FORGE_MCP_COMMAND` | Optional local command override, e.g. `/path/to/forge-anything mcp`; replaces binary discovery |
| Notchfolk | `FORGE_MCP_URL` | Optional remote override: exact Forge streamable HTTP endpoint |
| Notchfolk | `FORGE_MCP_KEY` | Optional remote override: Forge HTTP bearer key |
| Forge | `NOTCHFOLK_MCP_URL` | Exact Notchfolk streamable HTTP endpoint, normally `http://127.0.0.1:8765/mcp` |
| Forge | `NOTCHFOLK_MCP_TOKEN` | Notchfolk bearer token |

`FORGE_MCP_URL` and `FORGE_MCP_KEY` work only as a pair: both set replaces
the local spawn with the remote Forge; exactly one set is a plain
incomplete-override error rather than a silent fallback. With neither set
and no local `forge-anything` found, `forge_call` returns a plain
not-installed error naming where it looked. URLs and peer error bodies may
appear in returned diagnostics; bearer values never do.

## Security and loop prevention

- **The peer is the authority.** The bridge forwards any tool name; what
  may actually run is decided by the peer server. On the same machine the
  spawned `forge-anything mcp` runs as the same user with Forge's own tool
  permissions, exactly as if an agent had connected to it directly — there
  is no credential to scope down, so the local `forge:write` gate below is
  the control. With the remote override, the configured credential and its
  scopes decide: a read-only Forge key makes `forge_call` read-only in
  effect, and a Notchfolk token carrying only `:read` scopes makes
  `notchfolk-call` read-only in effect. Notchfolk remains the final
  authority for its per-domain read/write scopes, and Forge for its own
  tool permissions.
- **The local gate is conservative.** `forge_call` requires `forge:write`
  (plus the keyless write allowlist entry where that applies) even when the
  forwarded call happens to be a read, so the bridge cannot weaken
  Notchfolk's scope model. `notchfolk-call` is likewise treated as mutating
  on the Forge side.
- **Loop guard, both ways.** `forge_call` always rejects the upstream tool
  names `notchfolk-call` and the legacy `notchfolk`; `notchfolk-call`
  always rejects the upstream tool name `forge_call`. The guard is a fixed
  name check, not a caller-controlled depth field, so
  Notchfolk → Forge → Notchfolk and Forge → Notchfolk → Forge cannot be
  constructed.
- **Caps.** Every forwarded call has a deadline of at most 30 seconds,
  bounded request and response bodies, and an arguments object forwarded
  as-is. Calls do not forward arbitrary headers or credentials; the only
  credential ever sent is the remote override's configured peer bearer.
  Errors are reduced to plain messages with no
  traceback.

## Failure modes

| Failure | Tool result |
| --- | --- |
| Forge not installed on this machine | Plain not-installed error naming the binary and where it looked (`PATH`, `~/.local/bin`, `~/.cargo/bin`) |
| Exactly one of `FORGE_MCP_URL` / `FORGE_MCP_KEY` set | Plain incomplete-override error; no silent fallback to local |
| Local Forge subprocess dies or times out | Plain `unreachable` error with the command; the warm client is dropped and the next call respawns |
| Peer refuses authentication or authorization | Plain peer/HTTP error; other local tools remain available |
| DNS, connection, TLS, or timeout failure | Plain `unreachable` error with the endpoint and bounded timeout; no stack trace |
| Unknown upstream tool name | Plain peer error naming the tool; nothing is filtered locally |
| Loop target requested | Plain loop-guard rejection |
| Malformed JSON-RPC, SSE, missing session id, or upstream tool error | Plain protocol/tool error; server process continues |

## Test plan

### Notchfolk

- Unit-test the Forge proxy with a mocked FastMCP client: the default
  same-machine path (no bridge variables, binary discovered in
  `~/.local/bin`, stdio target), discovery order (`PATH` before
  `~/.cargo/bin`), `FORGE_MCP_COMMAND` override, warm-client reuse and
  respawn after failure, the not-installed plain error, the remote
  URL+key override winning over local (with generic forwarding of a
  non-read tool name, for example `shell`, unchanged), the
  partial-override plain error, connection/timeout failure, and
  `notchfolk-call` / `notchfolk` loop rejection.
- Assert the registered tool set is exactly `{forge_call}` with `tool`
  required, `READ_SCOPES` empty, and `WRITE_SCOPES` mapping `forge_call`
  to `forge:write`.
- Run the focused bridge test, the existing MCP Python tests, Python
  byte-compilation, and the repository's applicable formatting/lint checks.

### Forge Anything

- Unit-test the Notchfolk client against a local mock HTTP transport:
  initialize/session handshake and success, generic forwarding of a
  non-read tool name unchanged, missing configuration,
  unreachable/timeout, `forge_call` loop rejection, HTTP errors, SSE
  parsing, and upstream `isError` mapping.
- Extend the MCP list/call acceptance test and pinned internal tool count.
- Run `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`,
  `cargo test --locked`, and the repository smoke check used by CI.

### Live path

After mocked tests pass, make at least one protocol-level `forge_call`
against the Forge binary installed on the same machine (spawned over
stdio, no configuration) and one `notchfolk-call` against a local
Notchfolk FastMCP process, where the local environment permits it.
GNOME/D-Bus-backed results may remain unproved on the VPS; record that
distinction in the handoff report.

## Rollout

1. Merge and deploy either repository independently. On a machine with
   Forge Anything installed, `forge_call` works with no bridge
   environment variables at all; without Forge it returns the plain
   not-installed error and nothing else changes.
2. Verify a read call through the generic tool before relying on writes.
3. Only for a Forge on another machine: start it over HTTP, create a
   least-privilege bearer credential (its scopes are the bridge's real
   limit), set `FORGE_MCP_URL` + `FORGE_MCP_KEY` in the service
   environment, and restart that one service.
4. Roll back by removing the bridge environment variables and restarting;
   no data migration or uninstall is required.
