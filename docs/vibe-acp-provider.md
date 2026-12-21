# Mistral Vibe ACP provider

## Objective

Add Mistral Vibe CLI as a NotchFolk assistant provider through its official `vibe-acp` Agent Client Protocol (ACP) server. The user keeps Vibe's own authentication, model configuration, and sessions. NotchFolk supplies its desktop instructions, shows streamed answers and tool activity, and routes native-tool permission requests through its existing approval UI.

This is a separate provider, not a change to the existing providers or a release.

## Assumptions and trade-offs

- NotchFolk is an ACP client over stdio, like other ACP editors; it does not wrap Vibe's one-shot CLI.
- Vibe 3.2.1 or newer is required. This version has the safety settings used here and `session/delete`, so temporary model-listing sessions and ended NotchFolk chats can be removed. Older versions are not silently treated as safe.
- Vibe's defaults are not NotchFolk's defaults. NotchFolk forces the default agent, `ask` approval, and `outside_workdir=deny`; it also disables telemetry, OpenTelemetry, and update checks for its child process. Model selection and authentication still come from the user's Vibe configuration. The child enables the current model-catalog setting, `VIBE_ENABLE_MODEL_CATALOG=true`; Vibe 3.1.5 renamed the older experimental variable, so NotchFolk follows the current official name rather than copying older clients.
- ACP is not a sandbox. Permission requests are advisory, and shell commands cannot be confined reliably by parsing their text. The workspace rule is a Vibe policy boundary, not an OS security boundary. A malicious Vibe binary is outside this threat model.
- Native Vibe tools are allowed only after the user's approval. NotchFolk never auto-approves a tool and never chooses a permanent approval on the user's behalf. “Always” maps to the first session-scoped `allow_always` option; option ids containing `permanent` are excluded even if offered first, because Vibe uses the same kind for session and permanent choices.
- NotchFolk's answer/action protocol remains in force. Vibe's native tools and NotchFolk's desktop actions are separate capabilities.
- The first user turn carries NotchFolk's instructions because the supported Vibe ACP versions do not advertise ACP `systemPrompt` support.
- Remote resources supplied by the agent are not fetched or opened automatically.

## Capability map

| Module | Responsibility | Depends on |
|---|---|---|
| `vibe-transport` | Newline-delimited JSON-RPC over stdio, request ids, errors, process group, cancellation | — |
| `vibe-session` | Initialize, new/load/list/delete session, model catalog, workspace checks, PNG content | `vibe-transport` |
| `vibe-approval` | Tool activity, permission display, allow-once/session/deny mapping, fail-closed unsupported requests | `vibe-session` |
| `provider-integration` | Provider discovery and version gate, `Brain`, context/model settings, automatic selection | `vibe-session`, `vibe-approval` |
| `extension-settings` | Provider picker, model picker, sign-in command, picture capability | `provider-integration` |
| `docs-verification` | Product spec, D-Bus and security documentation, fake-agent and real-Vibe verification | all above |

Build order: `vibe-transport` → `vibe-session` → `vibe-approval` → `provider-integration` → `extension-settings` → `docs-verification`.

## Commands

```sh
cargo test -p notchfolk-daemon assistant::vibe
cargo test -p notchfolk-daemon
cargo test --workspace
cargo fmt --all
cargo clippy --workspace --all-targets -- -D warnings
node --test tests/extension/*.test.js
npx eslint
glib-compile-schemas --strict --dry-run gnome-extension/schemas
```

## Verified protocol evidence

- An isolated temporary Python 3.12 venv ran official `vibe-acp` 3.2.7; `--version` and `--setup` help passed without changing global packages.
- With an invalid dummy key, an isolated home, and every proxy pinned to loopback, real ACP initialize negotiated version 1 and advertised image input plus session list/delete. `session/new` confirmed `ask` mode, returned model config options, and honored an explicit `VIBE_ACTIVE_MODEL` selection; direct `session/delete` succeeded. A second run with `VIBE_ENABLE_MODEL_CATALOG=true` passed the same checks. No real credentials, prompt, tool execution, or external network was used.
- That run showed a newly created session can be absent from `session/list` even though direct deletion succeeds. The adapter therefore permits direct deletion only for a session the same connection newly created in NotchFolk's workspace; resumed and arbitrary ids still require a workspace-matched list entry. A fake-agent regression covers this.
- Authenticated answer streaming and native-tool execution still require a manual pre-merge smoke with the user's own Vibe sign-in. The fake-agent suite covers those paths without spending quota.

## Project structure

- `crates/notchfolk-daemon/src/assistant/vibe.rs`: ACP transport, Vibe session and approval adapter, fake-agent tests.
- `crates/notchfolk-daemon/src/assistant/{brain,mod,models}.rs`: provider and conversation integration.
- `crates/notchfolk-daemon/src/assistant/agent.rs`: approval-aware turn timeout.
- `crates/notchfolk-daemon/src/login_env.rs`: preserves `MISTRAL_API_KEY` and `VIBE_*` from the login shell; NotchFolk's child overrides still win for safety settings.
- `gnome-extension/{prefs.js,src/voice.js,src/actionRules.js,schemas/…}`: settings and user-facing capability wiring.
- `docs/{product-spec.md,dbus-api.md,vibe-acp-provider.md}` and `SECURITY.md`: behavior and trust boundaries.

## Code style

Rust 2024, Rust 1.88 minimum, existing Tokio/Serde/Anyhow dependencies, GPL/SPDX headers, rustfmt and clippy clean. JavaScript follows the surrounding GNOME Shell style. No new package dependency is needed; the existing base64 formatter is reused.

## Testing strategy

1. Unit-test version parsing, model-option parsing, permission-option selection, and untrusted input handling.
2. Use an in-memory fake ACP agent for initialize, new/load session, streamed text, tool activity, images, allow/deny, cancellation, list/delete, and malformed responses.
3. Test the real process spawn and environment separately; process-group cleanup remains covered by `child.rs`.
4. Run the adapter against official `vibe-acp` 3.2.7 or newer in an isolated temporary installation. Do not change the sandbox's global Vibe packages.
5. Run the full Rust, extension, schema, shell, and dependency checks before opening the draft PR; monitor CI.

## Boundaries

- Always: fail closed on an unconfirmed `ask` mode, unsupported version, malformed message, or permission that cannot be shown whole; bind every delete to NotchFolk's workspace (by a list check unless the same connection created the session there); run tests before commits.
- Ask first: global dependency updates, production deployment, release/tag/merge, permanent approval defaults, or expanding workspace access.
- Never: commit credentials, read secret values into logs, auto-approve tools, advertise filesystem/terminal client capabilities, fetch agent-supplied URIs, or delete sessions outside NotchFolk's workspace.

## Success criteria

- `vibe-acp` 3.2.1+ is discoverable; older or broken installations produce an upgrade/install explanation.
- Initialize negotiates ACP version 1 without filesystem, terminal, or elicitation capabilities.
- New and resumed sessions use NotchFolk's absolute internal workspace and confirm `ask` mode before a prompt.
- Model choices come from Vibe's session config options; the selected model is verified before use.
- Text streams into the existing draft/answer path; tool titles become activity; PNG input uses ACP image blocks only when advertised.
- Permission allow-once, session-scoped always, and deny map to ACP option kinds. Missing UI answers, hidden/truncated input, and unsupported client requests fail closed.
- Cancellation sends `session/cancel`, cancels pending permission requests, and leaves no child process running.
- Delete and daily prune touch only sessions whose verified `cwd` is NotchFolk's internal workspace. A session the same connection newly created there may be deleted before it appears in `session/list`; resumed and arbitrary ids still require the list check.
- Settings, D-Bus context, product spec, and security documentation name Vibe and its network/safety behavior.
- Fake-agent tests, real-Vibe smoke tests, full local checks, and CI pass.

## Official sources

- Vibe ACP setup: https://github.com/mistralai/mistral-vibe/blob/main/docs/acp-setup.md
- Vibe approvals: https://docs.mistral.ai/vibe/code/safety-approvals-permissions
- Vibe configuration: https://docs.mistral.ai/vibe/code/cli/configuration-reference
- Vibe model-catalog rename in 3.1.5: https://github.com/mistralai/mistral-vibe/releases/tag/v3.1.5
- OpenBot ACP client reference: https://github.com/nightly-labs/openbot/blob/main/src/backend/acp-client.ts and https://github.com/nightly-labs/openbot/blob/main/src/backend/provider-drivers.ts
- ACP overview: https://agentclientprotocol.com/protocol/v1/overview.md
- ACP initialization: https://agentclientprotocol.com/protocol/v1/initialization.md
- ACP sessions: https://agentclientprotocol.com/protocol/v1/session-setup.md
- ACP prompt turns: https://agentclientprotocol.com/protocol/v1/prompt-turn.md
- ACP tool calls and permission: https://agentclientprotocol.com/protocol/v1/tool-calls.md
- ACP content blocks: https://agentclientprotocol.com/protocol/v1/content.md
- ACP session list/delete: https://agentclientprotocol.com/protocol/v1/session-list.md and https://agentclientprotocol.com/protocol/v1/session-delete.md
- ACP security: https://agentclientprotocol.com/protocol/v1/security.md
- ACP stdio transport: https://agentclientprotocol.com/protocol/v1/transports.md
