# Implementation Plan: Per-provider thinking levels

## Overview

Implement the approved `docs/thinking-levels.md` specification on `vibe/thinking-level-289acc`: a Settings → Assistant thinking-level choice per provider/model, additive D-Bus/catalog contracts, safe fallback, and new-conversation behavior. The first user-visible vertical slice is Mistral Vibe over ACP; later providers reuse the same generic Settings row and request contract.

## Architecture Decisions

- **Additive compatibility:** new context and catalog fields are optional. Absent fields preserve legacy behavior; an explicitly empty thinking value means Provider default.
- **Advertised capabilities only:** level IDs remain opaque provider values. The UI offers only levels attached to the selected model; unknown capabilities stay hidden rather than guessed.
- **Independent saved choices:** each provider has its own string setting, defaulting to `medium`. Unsupported saved choices are not rewritten.
- **New conversations only:** active conversations keep their current model and thinking level.
- **One generic UI:** provider metadata and catalog capabilities drive a single Thinking level row below Model.
- **Risk-first delivery:** contract → Vibe ACP vertical slice → dynamic catalogs (agy/opencode) → other CLI providers → API providers → docs/full verification.
- **Scope discipline:** no Windows work, no upstream Isle 1.9.0 port, no new host or user-data flow, and no provider global-config writes. The human-approved Hermes catalog replacement uses the same authenticated gateway and is documented explicitly.

## Task List

### Phase 1: Contract and Vibe vertical slice
- [x] Task 1: Add daemon capability types and legacy-aware thinking resolution.
- [x] Task 2: Add extension settings/context fields and provider metadata.
- [x] Task 3: Parse and apply Vibe ACP thinking capabilities session-only.
- [x] Task 4: Add the generic Settings row and prove the Vibe end-to-end path.

### Checkpoint 1: After Tasks 1-4
- [x] Focused Rust and extension tests pass; schema compiles.
- [x] A fake ACP session advertises and changes thinking without writing Vibe config.
- [x] Settings shows only Vibe's advertised levels and sends the additive context.
- [x] Human approved provider expansion after the vertical slice review; the actual GNOME UI check is still pending.

### Phase 2: Dynamic model catalogs
- [x] Task 5: Group agy model variants into per-model thinking capabilities.
- [x] Task 6: Read opencode variants and apply the selected variant.
- [x] Task 7: Apply verified Oh My Pi `--thinking` levels.

### Checkpoint 2: After Tasks 5-7
- [x] agy, opencode, and OMP mappings have red-green regression tests.
- [x] Unsupported levels fall back without rewriting saved choices.
- [x] Human approved the dynamic-catalog slice before static/API provider mappings; the actual GNOME UI check is still pending.

### Phase 3: CLI provider mappings
- [x] Task 8: Implement verified Claude Code effort mapping.
- [x] Task 9: Implement verified Codex effort mapping.
- [x] Task 10: Implement verified Grok effort mapping and flag compatibility.

### Checkpoint 3: After Tasks 8-10
- [x] Each offered level traces to official documentation or an advertised catalog.
- [x] Unknown mappings remain hidden with legacy behavior and a recorded limitation.
- [x] Claude plan/organization caps and older or malformed Grok menus are documented; actual GNOME and authenticated provider-runtime checks remain pending.
- [x] Human approved API-provider work; actual GNOME and authenticated provider-runtime checks remain pending.

### Phase 4: API providers
- [x] Task 11: Add a verified Hermes gateway capability gate.
- [x] Task 12: Add an OpenAI-compatible capability gate without guessed request fields.

### Checkpoint 4: After Tasks 11-12
- [x] No unverified `reasoning_effort` field is injected.
- [x] Hidden/legacy behavior is tested and documented for unverified endpoints.
- [x] Human approved the API-provider behavior and BYOK blocker before final documentation and delivery.

### Phase 5: Documentation and delivery
- [x] Task 13: Update product spec, D-Bus/assistant docs, feature spec, and changelog.
- [ ] Task 14: Run full verification, review the complete diff, and deliver the branch/draft PR. Local verification and cumulative review are complete; exact environment blockers and delivery/CI status are recorded in `tasks/todo.md`.

### Checkpoint 5: Complete
- [ ] All approved acceptance criteria are met or have an explicit verified blocker.
- [ ] Full workspace and extension CI pass.
- [ ] No unrelated changes, secrets, or claimed manual tests are present.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Provider levels differ by model and change over time | High | Use advertised capabilities; hide unknown mappings and preserve legacy behavior |
| Additive fields are misread as explicit Provider default | High | Distinguish absent optional fields from empty strings in contract tests |
| Vibe older than the thinking option | Medium | Capability-detect instead of raising the existing version gate; hide the row when absent |
| agy effort suffixes contaminate model identity/refusal cache | High | Group variants explicitly and include capability data in catalog signatures |
| Grok documentation and existing flag differ | Medium | Verify alias compatibility before changing the flag; otherwise retain the working form |
| Async Settings catalog answers race provider/model changes | Medium | Reuse the existing wanted-provider/model guards and add regression tests |
| Local CLIs and credentials are unavailable | Medium | Use fake CLIs/ACP and CI; do not claim authenticated manual verification |
| Large cross-provider diff hides regressions | High | Small tested commits, checkpoints, focused review, and no unrelated refactoring |

## Parallelization Opportunities

Provider research and documentation can run in parallel. Shared contract files (`models.rs`, `mod.rs`, `brain.rs`, `prefs.js`, `voice.js`, and the schema) must remain sequential. Independent provider implementations may parallelize only after the additive contract is committed and their file sets do not overlap.

## Open Questions

None. The approved spec resolves the UX and new-conversation behavior. Any provider capability that remains unverified is recorded as an explicit blocker at its checkpoint rather than filled with an assumption.
