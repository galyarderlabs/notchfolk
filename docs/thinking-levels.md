# Spec: Per-provider thinking levels

## Objective

Let the user choose how hard each assistant provider/model thinks in **Settings → Assistant**, instead of the current shared, fixed `medium` effort.

The choice is per provider and follows the capabilities advertised for the selected model. **Medium** is the initial choice when the model advertises it. A level the model does not support falls back to that provider/model's default without rewriting the user's saved choice. If capabilities cannot be verified, Notchfolk does not guess: the row stays hidden and the provider keeps its legacy behavior.

Success is a user being able to choose, for example, Low for a quick answer or High for a difficult task, without Notchfolk sending a level the selected model cannot accept.

## Assumptions and trade-offs

- The selected design is **per provider/model**, not one global Low/Medium/High setting.
- Thinking-level IDs are opaque provider values, not a new global enum. Known IDs get friendly labels; a provider-specific ID remains usable when the provider advertises it.
- Changing the setting applies to **new conversations**. An active conversation keeps its current model and thinking level until reopened, avoiding a mid-conversation behavior change.
- “Provider default” is an explicit choice. It is distinct from an unknown capability: unknown capabilities preserve the current legacy behavior until they can be verified.
- Existing D-Bus model-catalog requests are reused. Hermes' richer `Models` catalog uses the gateway's existing `/api/model/options` instead of the minimal `/v1/models`; the legacy `ListModels` path stays on `/v1/models`. This adds no new host or user-data flow.
- Windows work and the upstream Isle 1.9.0 port are outside this specification.

## Capability matrix

| Provider | Verified control and capability source | Required behavior |
|---|---|---|
| Claude Code | `claude --effort <level>`; official model/settings documentation makes effort model- and plan-dependent | Pass the selected level only when its model mapping is verified; otherwise preserve the current `medium` behavior and hide the row |
| Codex | `turn/start` already accepts `effort`; official configuration documentation says available levels depend on model and client | Read/verify the selected model's advertised levels before offering them; unknown capabilities preserve `medium` |
| Grok | `--reasoning-effort` (officially aliased by `--effort`); the installed CLI's `models_cache.json` publishes each model's `info.reasoning_efforts` menu | Pass only advertised menu IDs on new conversations; hide missing/malformed menus and preserve legacy `medium` |
| Antigravity (`agy`) | `agy models` publishes model variants; official headless documentation also accepts `--effort low/medium/high/xhigh/max`, depending on model | Group the catalog's variants by base model and offer only its published levels |
| opencode | Models publish variants, commonly reasoning efforts; selection uses `model#variant` or `--variant` | Read variants from the existing model API and offer only those belonging to the selected model |
| Mistral Vibe | ACP model options advertise `_meta.thinking_levels`; the `thinking` option has category `thought_level`; `session/set_config_option` changes it session-only | Parse the advertised levels and set `thinking` through ACP after opening/selecting the model; never write Vibe's saved configuration |
| Oh My Pi (`omp`) | `get_available_models` publishes `Model.thinking.efforts/defaultLevel`; `get_state` identifies the current model; official documentation supports `omp --thinking <level>` | Offer only verified enum levels, ignoring `thinking.unverified`; pass `--thinking` only for an advertised level on a new conversation, never relying on nearest-level snapping |
| Hermes | `GET /api/model/options` publishes provider routes and explicit per-model `capabilities.<model>.reasoning_efforts`; per-request selection accepts `provider`, `model`, and `model_options.reasoning_effort` | Offer only an exact advertised provider/model route and its explicit levels; otherwise preserve the current request and hide the row |
| OpenAI-compatible API | Generic `ListModels` returns only model IDs; there is no uniform capability metadata or reasoning-effort contract across compatible endpoints | Explicitly keep the row hidden and the request legacy; a specific endpoint needs its own verified capability and request schema before enablement |

## Verified mapping details

### Claude Code

The [official effort table](https://code.claude.com/docs/en/model-config.md#adjust-effort-level) is the source for these canonical model-ID mappings:

| Model | Advertised levels | Model default |
|---|---|---|
| Fable 5.2 | `low`, `medium`, `high`, `xhigh`, `max` | `medium` |
| Other Fable models | `low`, `medium`, `high`, `xhigh`, `max` | `high` |
| Opus 4.7 and later | `low`, `medium`, `high`, `xhigh`, `max` | `xhigh` on 4.7; `medium` on 5.5 and later; `high` otherwise |
| Opus 4.6 | `low`, `medium`, `high`, `max` | `high` |
| Sonnet 5 and later | `low`, `medium`, `high`, `xhigh`, `max` | `medium` on 5.5 and later; `high` otherwise |
| Sonnet 4.6 | `low`, `medium`, `high`, `max` | `high` |
| Haiku 5.5 | `low`, `medium`, `high`, `xhigh`, `max` | `medium` |

Aliases inherit capabilities from the actual target model ID in Claude Code's cached catalog, never from the alias name. A custom default model is added to the capability catalog only when its canonical ID has a verified mapping. Without a usable catalog target, or for an unknown/provider-specific ID, the row stays hidden and new conversations keep the legacy `--effort medium` behavior.

Provider default omits `--effort`; a resumed conversation also omits it so the existing session keeps its level. A verified level is passed only for a new conversation. Unknown capabilities retain the legacy flag, while a known-but-unadvertised saved level falls back to Provider default without rewriting Settings.

**Limit for Checkpoint 3 review:** Settings lists model-supported levels, not plan/organization-capped levels. Notchfolk does not read `maxEffortLevel` or organization effort limits into its catalog. Claude Code applies caps visible to the CLI, so the actual effort can be lower than the selected row; Notchfolk does not claim to verify those caps. The [CLI reference](https://code.claude.com/docs/en/cli-reference.md) also documents that environment/session policy can take precedence over `--effort`.

### Codex

The official app-server [Model schema](https://github.com/openai/codex/blob/main/codex-rs/app-server-protocol/schema/typescript/v2/Model.ts) advertises `supportedReasoningEfforts[].reasoningEffort` and `defaultReasoningEffort` through `model/list`. Notchfolk offers only well-formed, unique advertised IDs. As in Codex's own [model command](https://github.com/openai/codex/blob/main/codex-rs/tui/src/chatwidget/model_command.rs), an empty options list means the advertised default is the sole supported level. Missing or malformed capability data leaves the row hidden and preserves legacy `medium` behavior.

The official [TurnStartParams schema](https://github.com/openai/codex/blob/main/codex-rs/app-server-protocol/schema/typescript/v2/TurnStartParams.ts) accepts `effort` and defines it as an override for the turn and subsequent turns. A new thread receives the stored, verified selection; Provider default and known-but-unadvertised choices omit it, while unknown capabilities retain legacy `medium`. A successful `thread/resume` omits the override so the existing thread keeps its effort. If resume fails and Notchfolk falls back to `thread/start`, the current selection applies because that fallback is a new thread. An empty model ID resolves capabilities through the catalog default, matching Settings.

### Grok

Notchfolk keeps the existing `--reasoning-effort` flag. Grok Build's [CLI definition](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-pager/src/app/cli.rs) declares `--effort` as its visible alias and tests that both names parse into the same field, so no rename is needed.

Capabilities come from the installed CLI's existing `models_cache.json`, not a static API-level list. The official [ModelInfo](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-shell/src/agent/config.rs) calls `info.reasoning_efforts` the per-model source of truth, and [ReasoningEffortOption](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-sampling-types/src/types.rs) distinguishes the menu `id` accepted as input from the canonical `value` sent on the wire. Notchfolk offers well-formed, unique menu IDs and passes the selected ID back unchanged. Canonical values are limited to the official `none`/`minimal`/`low`/`medium`/`high`/`xhigh`/`max` enum; invalid entries are skipped. The default is the menu ID matching `info.reasoning_effort` when present; otherwise it is a marked default, then the first option. `reasoning_effort_server_default` leaves it unset. Missing, empty, or malformed menus hide the row and preserve legacy `medium`, rather than guessing support for an older CLI. `grok-4.20-multi-agent` is excluded because the [official reasoning documentation](https://docs.grok.com/developers/model-capabilities/text/reasoning) says its effort controls agent count, not reasoning depth.

A new conversation receives the verified flag. A resumed conversation omits it: Grok Build's [set-model gate](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-shell/src/agent/mvp_agent/acp_agent.rs) selects `SwitchEffort::Preserve` when effort metadata is absent, and the [model-switch handler](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-shell/src/agent/handlers/model_switch.rs) retains and revalidates the current effort. If a missing session is retried as a new conversation, the current selection applies. Empty model IDs resolve capabilities through the catalog default, matching Settings and launch.

### Hermes

The official [API server reference](https://hermesagent.com/docs/user-guide/features/api-server) documents per-request `model`, `provider`, and `model_options.reasoning_effort` on Chat Completions. Its `/v1/models` surface intentionally has no capability enrichment, so Notchfolk's richer `Models` catalog uses the same authenticated gateway's `/api/model/options?include_unconfigured=false`; the [programmatic integration guide](https://hermesagent.com/docs/developer-guide/programmatic-integration) identifies this as the provider-aware picker surface. The legacy `ListModels` D-Bus path remains on `/v1/models` for older callers.

The catalog keeps the payload's top-level `model`/`provider` as `default`/`default_provider`, its provider names as `providers`, and each model's route slug as `provider`. Settings adds a **Hermes provider** row above **Model**, so identical model IDs on different routes remain distinct. Empty provider and model values together resolve through the gateway's advertised defaults; a specific provider requires an explicit model from that route. A manual model ID remains usable as before, but without an exact catalog route it has no verified thinking capability.

Only a capability with `reasoning: true` and a nonempty explicit `reasoning_efforts` array produces choices. Entries are trimmed, lowercased, deduplicated, and restricted to Hermes' official OpenAI-compatible wire vocabulary `none`/`minimal`/`low`/`medium`/`high`/`xhigh`/`max`, matching the official [`agent/reasoning_effort.py`](https://github.com/NousResearch/hermes-agent/blob/main/agent/reasoning_effort.py). The separate aggregator `supported_efforts` detail is deliberately not used: the official [`inventory.py`](https://github.com/NousResearch/hermes-agent/blob/main/hermes_cli/inventory.py) says it under-reports working levels and is not forwarded by the picker. MoA presets are excluded because the same official source marks them as taking effort from their own slots, not the session dial.

A verified new-conversation request sends the exact route's `provider` and `model`. An advertised level adds `model_options.reasoning_effort`; Notchfolk never adds a top-level `reasoning_effort`. Provider default and a known-but-unadvertised saved level omit `model_options` without rewriting Settings. An absent optional route/thinking field, an unknown or malformed capability, or a route mismatch preserves the legacy request body and hides the row. Older gateways without the richer catalog or explicit level metadata therefore remain on legacy behavior.

**Limit:** Hermes publishes explicit `reasoning_efforts` only for routes that declare them; many otherwise capable models intentionally have no level row rather than a guessed one. Actual GNOME and authenticated gateway verification remain pending.

### OpenAI-compatible API

**Verified blocker:** the generic BYOK integration has no thinking-level capability to consume. Its legacy `ListModels` path returns only model IDs, and the richer `Models` catalog deliberately produces no OpenAI-compatible entry. A model name or an endpoint's claim to be OpenAI-compatible is not evidence of reasoning support or of a shared request field.

Settings therefore explicitly refuses a thinking model for this provider even if an unverified catalog claims levels, so the row stays hidden. The daemon likewise returns no capability and resolves the saved choice to legacy Provider default without rewriting it. `Client::byok` keeps the legacy request; a regression test injects unverified thinking, capability, and route data and proves that `provider`, `model_options`, and top-level `reasoning_effort` are all omitted.

Enablement requires a specific endpoint's advertised per-model capability and documented request schema, followed by additive parsing, request, and fallback tests. Until then, no field is guessed.

## Interface contract

### Saved settings

Add independent string settings named `voice-<provider>-thinking` for providers as their mappings land. The schema default is `medium`; an empty string means **Provider default**. Existing installations therefore keep Medium where it is supported. Hermes also has `voice-hermes-provider`, whose empty value selects the gateway's default route.

A saved choice is not rewritten when a model lacks that level. This lets the choice become effective again if the user returns to a model that supports it.

### D-Bus request context

Add optional `<provider>_thinking` fields to the existing `Listen` context. They are additive and optional:

- Field absent (older extension): preserve the daemon's legacy behavior.
- Empty string: explicitly use Provider default.
- Nonempty string: use that level only if the selected provider/model advertises it; otherwise use Provider default.
- Hermes additionally accepts optional `hermes_provider`: absent preserves legacy routing, empty selects the gateway default route, and a nonempty value must exactly match the selected model's advertised route before any thinking field is sent.

### Model catalog

Extend the existing model JSON additively with optional per-model capability data, conceptually:

```rust
pub struct Model {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub thinking_levels: Vec<String>,
    #[serde(default)]
    pub thinking_default: String,
}
```

An empty capability list means “not advertised/unknown”, not proof that thinking is unsupported. Older daemons simply omit the new fields; older Settings code can ignore them. Hermes catalogs additively include `default_provider`, a `providers` name map, and per-model `provider` route IDs so duplicate model IDs remain unambiguous.

### Validation and fallback

- Validate the requested level against the selected model's advertised capabilities at the daemon boundary.
- Known unsupported level → Provider default, without changing the saved setting.
- Unknown capabilities → preserve that provider's legacy behavior and hide the Settings row.
- Malformed catalog data is ignored rather than trusted or executed.
- Model and thinking selection remain session-scoped where the provider supports it; no provider's saved global configuration is edited.

## Settings behavior

Add a **Thinking level** row directly below **Model** in Settings → Assistant. Hermes has a **Hermes provider** route row above **Model** so the model and thinking capabilities always refer to one exact gateway route.

- Show it only when the selected provider/model advertises at least one selectable level.
- Include **Provider default** plus the advertised levels, with friendly labels for known IDs.
- Select **Medium** initially when advertised; otherwise select **Provider default**.
- Explain when a saved level is unavailable and Provider default is being used.
- Changing provider or model rebuilds the choices without accidentally writing a new setting.
- Use the existing `Adw.ComboRow` keyboard-accessible pattern and text labels; state is never communicated by colour alone.
- State that the choice applies to new conversations.

## Commands

```sh
cargo fmt --all
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
npx eslint
node --test tests/extension/*.test.js
gjs -m tests/extension/format.gjs.js
glib-compile-schemas --strict --dry-run gnome-extension/schemas
shellcheck get.sh install.sh uninstall.sh scripts/*.sh scripts/notchfolk-charge-limit scripts/ci/*.sh packaging/aur/update.sh
cargo deny check
```

If optional GTK/whisper development packages are unavailable, use the repository-documented exclusions for local scoped checks and rely on full workspace CI.

## Project structure

- `crates/notchfolk-daemon/src/assistant/brain.rs` → provider-independent request contract and legacy fallback.
- `crates/notchfolk-daemon/src/assistant/{models,mod}.rs` → additive catalog capabilities and optional D-Bus context fields.
- `crates/notchfolk-daemon/src/assistant/{claude,codex,grok,agy,opencode,vibe,omp,openai}.rs` → verified provider mappings.
- `gnome-extension/{prefs.js,src/controller.js}` → Settings row and additive request fields.
- `gnome-extension/schemas/org.gnome.shell.extensions.notchfolk.gschema.xml` → independent saved choices.
- `tests/extension/` and provider-local Rust tests → contract, parsing, fallback, and regression coverage.
- `docs/{product-spec.md,dbus-api.md,assistant.md,thinking-levels.md}` and `CHANGELOG.md` → behavior and public contract documentation.

## Code style

Follow `CONTRIBUTING.md`: Rust 2024/rustfmt/clippy with doc comments on public items; JavaScript uses four spaces, single quotes, ES modules, and surrounding GNOME Shell patterns. Logic belongs in Rust; the extension presents it. Comments explain why, not what. Every source file keeps its SPDX header.

Additive contract example:

```rust
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Model {
    pub id: String,
    pub name: String,
    pub thinking_levels: Vec<String>,
    pub thinking_default: String,
}
```

## Testing strategy

Use the existing Rust and `node:test` suites, with a red-green-refactor test for every new behavior.

1. **Contract tests:** absent/empty/nonempty D-Bus fields, additive catalog JSON, unknown capabilities, and legacy fallback.
2. **Provider tests:** each verified mapping, unsupported-level fallback, malformed catalog data, and model switching.
3. **Vibe fake-ACP tests:** parse `_meta.thinking_levels`, select `thinking`, verify `session/set_config_option`, confirm session-only behavior, and reject unsupported values without writing configuration.
4. **Extension tests:** row visibility, advertised-only choices, Medium default, Provider default, provider/model switching, and no accidental settings writes.
5. **Regression checks:** existing provider tests, schema compilation, eslint, formatting, clippy, and full workspace CI.
6. **Manual verification:** a signed-in Vibe session and at least one other provider, checking both a lower and higher level where available. No authenticated manual result may be claimed unless actually run.

## Boundaries

- **Always:** update `docs/product-spec.md` and public D-Bus documentation with behavior changes; run focused tests before each commit and full checks before delivery; preserve unrelated work.
- **Ask first:** new dependencies, CI changes, global CLI configuration changes, authenticated quota-spending tests, merge, release, tag, or deployment.
- **Never:** commit credentials, guess unsupported levels, edit a provider's global config, mix in Windows or upstream 1.9.0 work, skip failing tests, or claim manual verification that did not run.

## Success criteria

- Each supported provider/model shows only its advertised thinking levels.
- Medium is the initial selection when advertised; Provider default is explicit and available.
- Known unsupported levels fall back safely without rewriting the saved choice.
- Unknown capabilities preserve legacy behavior and do not produce a misleading row.
- Vibe thinking selection works through ACP session config and leaves Vibe's saved configuration unchanged.
- Older extension/daemon combinations remain compatible through additive optional fields.
- No new host or user-data flow is introduced; Hermes' documented catalog replacement and preserved legacy `ListModels` path are recorded above.
- All new behavior has regression tests; full workspace and extension CI pass.

## Open questions

1. Confirm that changes apply to **new conversations only**. Applying them to the next turn of an active conversation would require a separate per-provider session-update design.
2. For providers without machine-readable per-model capabilities, the mapping must be verified before their row appears. No unverified static level list is approved by this spec.

## Official sources

- Claude Code model configuration: https://code.claude.com/docs/en/model-config
- Claude Code CLI reference: https://code.claude.com/docs/en/cli-reference
- Claude Code settings reference: https://code.claude.com/docs/en/settings-reference
- Codex configuration reference: https://developers.openai.com/codex/config-reference
- Codex models and effort guidance: https://developers.openai.com/codex/models
- Grok CLI reference: https://docs.grok.com/build/cli/reference
- Grok reasoning levels: https://docs.grok.com/developers/model-capabilities/text/reasoning
- Antigravity effort command: https://antigravity.google/docs/cli/commands/effort/
- Antigravity headless mode: https://antigravity.google/docs/cli/headless/
- opencode models and variants: https://opencode.ai/docs/models/
- Mistral Vibe configuration: https://docs.mistral.ai/vibe/code/cli/configuration-reference
- Mistral Vibe ACP model-option tests (including v3.2.7): https://github.com/mistralai/mistral-vibe/blob/main/tests/acp/test_model_option.py
- Mistral Vibe ACP agent implementation: https://github.com/mistralai/mistral-vibe/blob/main/vibe/acp/agent.py
- Oh My Pi models and roles: https://omp.sh/docs/roles
- Oh My Pi model transport capabilities: https://github.com/can1357/oh-my-pi/blob/main/docs/models.md
- Oh My Pi RPC model/state contracts: https://github.com/can1357/oh-my-pi/blob/main/docs/rpc.md
- Oh My Pi per-model thinking configuration: https://github.com/can1357/oh-my-pi/blob/main/packages/catalog/src/types.ts
- Oh My Pi effort enum: https://github.com/can1357/oh-my-pi/blob/main/packages/catalog/src/effort.ts
- Hermes configuration: https://hermesagent.com/docs/user-guide/configuration
- Hermes providers: https://hermesagent.com/docs/integrations/providers
- Hermes API server and per-request model options: https://hermesagent.com/docs/user-guide/features/api-server
- Hermes programmatic model catalog surfaces: https://hermesagent.com/docs/developer-guide/programmatic-integration
- Hermes picker capability payload: https://github.com/NousResearch/hermes-agent/blob/main/hermes_cli/inventory.py
- Hermes reasoning wire vocabulary: https://github.com/NousResearch/hermes-agent/blob/main/agent/reasoning_effort.py
