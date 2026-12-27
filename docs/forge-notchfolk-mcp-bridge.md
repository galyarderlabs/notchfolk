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
release, version, site, or deployment work. It uses each server's existing
streamable HTTP JSON-RPC endpoint and bearer authentication. Calls have a
deadline of at most 30 seconds.

## Architecture

### Forge tools in Notchfolk

`mcp/tools/forge.py` registers exactly one tool:

`forge_call({tool: string, arguments?: object = {}})`

`tool` is the exact name of an existing Forge Anything MCP tool and
`arguments` is its existing MCP argument object, forwarded unchanged to
Forge's `POST /mcp` endpoint through FastMCP's streamable HTTP client
support. For example, `forge_call("list_skills")` and
`forge_call("read_skill", {"name": "…"})` call Forge's own tools under their
real names; write and destructive Forge tools are forwarded the same way.

Because a forwarded call can do anything the configured Forge credential
allows — reads and writes alike — `forge_call` is gated locally as a write:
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
or logs. These four variables are the entire bridge configuration:

| Server | Environment variable | Meaning |
| --- | --- | --- |
| Notchfolk | `FORGE_MCP_URL` | Exact Forge streamable HTTP endpoint, normally `http://127.0.0.1:8931/mcp` |
| Notchfolk | `FORGE_MCP_KEY` | Forge HTTP bearer key |
| Forge | `NOTCHFOLK_MCP_URL` | Exact Notchfolk streamable HTTP endpoint, normally `http://127.0.0.1:8765/mcp` |
| Forge | `NOTCHFOLK_MCP_TOKEN` | Notchfolk bearer token |

Both URL and credential are required on their respective bridge side.
Missing values return an actionable not-configured error. URLs and peer
error bodies may appear in returned diagnostics; bearer values never do.

## Security and loop prevention

- **The peer credential is the authority.** The bridge forwards any tool
  name; what may actually run is decided by the peer server from the
  configured credential and its scopes. To limit the bridge, issue a
  least-privilege credential on the peer side — a read-only Forge key makes
  `forge_call` read-only in effect, and a Notchfolk token carrying only
  `:read` scopes makes `notchfolk-call` read-only in effect. Notchfolk
  remains the final authority for its per-domain read/write scopes, and
  Forge for its own tool permissions.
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
  as-is. Calls do not forward arbitrary headers or credentials beyond the
  configured peer bearer. Errors are reduced to plain messages with no
  traceback.

## Failure modes

| Failure | Tool result |
| --- | --- |
| URL or bearer variable missing | Names the missing variables and says how to configure them |
| Peer refuses authentication or authorization | Plain peer/HTTP error; other local tools remain available |
| DNS, connection, TLS, or timeout failure | Plain `unreachable` error with the endpoint and bounded timeout; no stack trace |
| Unknown upstream tool name | Plain peer error naming the tool; nothing is filtered locally |
| Loop target requested | Plain loop-guard rejection |
| Malformed JSON-RPC, SSE, missing session id, or upstream tool error | Plain protocol/tool error; server process continues |

## Test plan

### Notchfolk

- Unit-test the Forge proxy with a mocked FastMCP client transport:
  successful text/data responses, generic forwarding of a non-read tool
  name (for example `shell`) unchanged, missing configuration,
  connection/timeout failure, and `notchfolk-call` / `notchfolk` loop
  rejection.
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

After mocked tests pass, start local Forge HTTP and Notchfolk FastMCP
processes on loopback and make at least one protocol-level call in each
direction where the local environment permits it. GNOME/D-Bus-backed
results may remain unproved on the VPS; record that distinction in the
handoff report.

## Rollout

1. Merge and deploy either repository independently; with no bridge
   environment variables, existing behavior is unchanged.
2. Start the peer on loopback HTTP and create a least-privilege bearer
   credential for the bridge — its scopes are the bridge's real limit.
3. Configure only the URL and credential in the service environment, then
   restart that one service.
4. Verify a read call through the generic tool before relying on writes;
   widening access means widening the peer credential's scopes, never
   editing an allowlist.
5. Roll back by removing the bridge environment variables and restarting;
   no data migration or uninstall is required.
