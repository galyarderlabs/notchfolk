# Task List: Per-provider thinking levels

Approved spec: `docs/thinking-levels.md`
Plan: `tasks/plan.md`
Branch: `vibe/thinking-level-289acc`

## Task 1: Add daemon capability types and legacy-aware thinking resolution

**Description:** Add additive per-model capability data and optional per-provider thinking fields to the daemon contract. Define one resolver that distinguishes absent legacy input, explicit Provider default, advertised levels, known unsupported levels, and unknown capabilities.

**Acceptance criteria:**
- [x] Model/catalog JSON accepts optional thinking capabilities without breaking existing saved catalogs.
- [x] Optional context fields distinguish absent from empty and nonempty values.
- [x] Resolution tests cover legacy behavior, Medium default, Provider default, known unsupported levels, and unknown capabilities.
- [x] Tests are written and fail before the implementation.

**Verification:**
- [x] `cargo test -p notchfolk-daemon` passes: 460 passed, 0 failed, 9 ignored.
- [x] `cargo fmt --all -- --check` passes with the isolated Rust toolchain.

**Dependencies:** None

**Files likely touched:**
- `crates/notchfolk-daemon/src/assistant/models.rs`
- `crates/notchfolk-daemon/src/assistant/mod.rs`
- `crates/notchfolk-daemon/src/assistant/brain.rs`

**Estimated scope:** Medium (3 files)

## Task 2: Add extension settings/context fields and provider metadata

**Description:** Add independent thinking settings and include them in `aiSettings`, with provider metadata that lets the generic UI discover each provider's setting key.

**Acceptance criteria:**
- [x] Schema defaults are `medium`; empty string represents Provider default.
- [x] `aiSettings` emits additive `<provider>_thinking` fields.
- [x] Existing model/provider behavior is unchanged when the new UI is not yet present.
- [x] Extension contract tests fail before implementation and pass afterward.

**Verification:**
- [x] `node --test tests/extension/*.test.js` passes: 360 passed, 0 failed.
- [x] `glib-compile-schemas --strict --dry-run gnome-extension/schemas` passes with the isolated GLib tool.
- [x] `npx eslint` passes.

**Dependencies:** Task 1

**Files likely touched:**
- `gnome-extension/schemas/org.gnome.shell.extensions.notchfolk.gschema.xml`
- `gnome-extension/src/voice.js`
- `gnome-extension/src/controller.js`
- `gnome-extension/prefs.js`
- `tests/extension/vibeProvider.test.js`

**Estimated scope:** Medium (5 files)

## Task 3: Parse and apply Vibe ACP thinking capabilities session-only

**Description:** Parse Vibe model `_meta.thinking_levels` and the `thinking`/`thought_level` config option, then apply the resolved level with `session/set_config_option` after model selection.

**Acceptance criteria:**
- [x] Fake-ACP tests cover advertised levels, default/current value, model switching, unsupported values, and malformed options.
- [x] The selected level is verified in the ACP response before a prompt.
- [x] Vibe's saved configuration and other sessions are not modified.
- [x] Older Vibe responses without the option preserve legacy behavior.

**Verification:**
- [x] `cargo test -p notchfolk-daemon assistant::vibe` passes: 24 passed, 0 failed.
- [x] `cargo clippy -p notchfolk-daemon --all-targets -- -D warnings` passes.
- [x] `cargo test -p notchfolk-daemon` passes: 466 passed, 0 failed, 9 ignored.
- [x] `cargo fmt --all -- --check` passes; a mutation disabling the new-session call was caught by the fake-ACP test.

**Dependencies:** Tasks 1-2

**Files likely touched:**
- `crates/notchfolk-daemon/src/assistant/vibe.rs`
- `crates/notchfolk-daemon/src/assistant/brain.rs`
- `crates/notchfolk-daemon/src/assistant/models.rs`

**Estimated scope:** Medium (3 files)

## Task 4: Add the generic Settings row and prove the Vibe end-to-end path

**Description:** Add one reusable Thinking level row below Model, driven by provider metadata and catalog capabilities, and verify the complete Vibe Settings → context → daemon path.

**Acceptance criteria:**
- [x] The row is hidden for unknown capabilities and shows only advertised levels otherwise.
- [x] Medium is selected initially when advertised; Provider default is explicit.
- [x] Provider/model changes do not accidentally write settings or apply stale catalog answers.
- [x] The UI states that changes apply to new conversations.
- [x] Vibe context includes the chosen level and existing Vibe tests still pass.

**Verification:**
- [x] `node --test tests/extension/*.test.js` passes: 368 passed, 0 failed.
- [x] `npx eslint`, JavaScript syntax checks, and schema compilation pass.
- [x] Manual UI check is explicitly left for CI/human review: this sandbox has no `gjs`, GNOME Shell, or display.
- [x] Regression tests cover model switching, rebuilds without settings writes, and an empty GTK model.

**Dependencies:** Tasks 1-3

**Files likely touched:**
- `gnome-extension/prefs.js`
- `tests/extension/vibeProvider.test.js`
- `tests/extension/thinkingLevels.test.js`

**Estimated scope:** Medium (3 files)

## Checkpoint 1: After Tasks 1-4

- [x] Focused Rust and extension tests pass; schema compiles.
- [x] Fake ACP proves session-only thinking selection.
- [x] Vibe works end-to-end through Settings and D-Bus context in the automated contract path.
- [x] Human approved provider expansion after the vertical slice review; the actual GNOME UI check is still pending.

## Task 5: Group agy model variants into per-model thinking capabilities

**Description:** Preserve agy's published effort variants, group them by base model, and apply the resolved effort without confusing model identity or refusal caching.

**Acceptance criteria:**
- [x] Only variants published by `agy models` are offered for the selected base model.
- [x] Medium remains the initial choice when present, distinct from the first variant's Provider default.
- [x] Catalog signatures include relevant capability changes.
- [x] Unsupported saved efforts fall back without rewriting the setting.

**Verification:**
- [x] `cargo test -p notchfolk-daemon assistant::models assistant::agy` passes: 18 focused tests, plus the signature regression test.
- [x] Existing agy catalog and refusal tests pass; full daemon suite: 469 passed, 0 failed, 9 ignored.
- [x] Extension suite: 369 passed, 0 failed; clippy, rustfmt, ESLint, and schema checks pass.
- [x] Resume and `xhigh` regression tests fail before their fixes and pass afterward.

**Dependencies:** Checkpoint 1 approval

**Files likely touched:**
- `crates/notchfolk-daemon/src/assistant/models.rs`
- `crates/notchfolk-daemon/src/assistant/agy.rs`
- `crates/notchfolk-daemon/src/assistant/brain.rs`
- `crates/notchfolk-daemon/src/assistant/mod.rs`

**Estimated scope:** Medium (4 files)

## Task 6: Read opencode variants and apply the selected variant

**Description:** Generalize opencode's medium-only variant handling into per-model variant capabilities and apply the resolved `#variant`/`--variant` selection.

**Acceptance criteria:**
- [x] Variants come from the existing model API and belong to the selected model.
- [x] Models without variants preserve legacy behavior.
- [x] Unsupported saved variants fall back safely without rewriting the setting.
- [x] Existing opencode 1.x/2.x behavior remains covered.

**Verification:**
- [x] `cargo test -p notchfolk-daemon assistant::opencode`: 21 passed, 0 failed, 3 ignored; `cargo test -p notchfolk-daemon assistant::models`: 19 passed, 0 failed, 1 ignored.
- [x] Existing opencode sign-in/model tests and the saved-choice no-rewrite regression pass.
- [x] Full daemon suite: 472 passed, 0 failed, 9 ignored; extension suite: 369 passed, 0 failed; clippy, rustfmt, ESLint, and schema checks pass.
- [x] Inverting the advertised-capability guard makes the focused launch test fail; the original file was restored afterward.

**Dependencies:** Checkpoint 1 approval

**Files likely touched:**
- `crates/notchfolk-daemon/src/assistant/opencode.rs`
- `crates/notchfolk-daemon/src/assistant/models.rs`
- `crates/notchfolk-daemon/src/assistant/brain.rs`

**Estimated scope:** Medium (3 files)

## Task 7: Apply verified Oh My Pi `--thinking` levels

**Description:** Add OMP thinking capabilities and pass verified levels through `omp --thinking`, without relying on nearest-level snapping for unknown support.

**Acceptance criteria:**
- [x] Only verified/advertised OMP levels are offered.
- [x] Provider default omits the flag and preserves OMP's own default.
- [x] Unsupported or unknown levels do not get passed to OMP.
- [x] Existing OMP launch and model tests pass.

**Verification:**
- [x] `cargo test -p notchfolk-daemon assistant::omp`: 6 passed, 0 failed; current-default, manual-id, and saved-choice regressions pass.
- [x] `cargo clippy -p notchfolk-daemon --all-targets -- -D warnings`, rustfmt, ESLint, and schema checks pass.
- [x] Full daemon suite: 479 passed, 0 failed, 9 ignored; extension suite: 371 passed, 0 failed.
- [x] Official v18.12.5 RPC/thinking fields and the current effort enum were verified; arbitrary and `unverified` levels are rejected.
- [x] Inverting the resume guard makes the focused launch test fail; the original file was restored afterward.

**Dependencies:** Checkpoint 1 approval

**Files likely touched:**
- `crates/notchfolk-daemon/src/assistant/omp.rs`
- `crates/notchfolk-daemon/src/assistant/brain.rs`
- `crates/notchfolk-daemon/src/assistant/models.rs`

**Estimated scope:** Medium (3 files)

## Checkpoint 2: After Tasks 5-7

- [x] agy, opencode, and OMP mappings have red-green regression tests.
- [x] Unsupported levels fall back without rewriting saved choices.
- [x] Human approved the dynamic-catalog slice before static/API mappings; the actual GNOME UI check is still pending.

## Task 8: Implement verified Claude Code effort mapping

**Description:** Replace Claude's fixed effort only with levels verified for the selected model; preserve `medium` and hide the row when the mapping is unknown, and record the plan-cap limitation.

**Acceptance criteria:**
- [x] Every offered level traces to official documentation or an advertised catalog.
- [x] `--effort` receives only a verified level; Provider default follows the approved legacy rule.
- [x] Unknown model capabilities preserve current `medium` behavior and hide the row.
- [x] Existing Claude launch and model-refusal tests pass.
- [x] Plan/organization caps are documented as CLI-enforced and not mirrored by Settings.

**Verification:**
- [x] Focused Claude tests: 5 passed; model tests: 21 passed, 1 ignored; model-refusal tests: 3 passed.
- [x] Full daemon suite: 481 passed, 0 failed, 9 ignored; extension suite: 371 passed, 0 failed.
- [x] Clippy, rustfmt, ESLint, and schema validation pass.
- [x] Inverting the advertised-capability guard makes the focused launch-policy test fail; the original file was restored and the full suite rerun.
- [x] Source citations and the cap limitation are recorded in `docs/thinking-levels.md`.

**Dependencies:** Checkpoint 2 approval

**Files likely touched:**
- `crates/notchfolk-daemon/src/assistant/claude.rs`
- `crates/notchfolk-daemon/src/assistant/models.rs`
- `crates/notchfolk-daemon/src/assistant/brain.rs`
- `docs/thinking-levels.md`

**Estimated scope:** Medium (4 files)

## Task 9: Implement verified Codex effort mapping

**Description:** Pass only model/client-supported effort values through Codex `turn/start`, preserving `medium` when capabilities are unknown.

**Acceptance criteria:**
- [x] Offered levels are verified for the selected model/client.
- [x] `turn/start` receives the resolved effort and existing thread/resume behavior remains intact.
- [x] Unknown capabilities preserve `medium` and hide the row.
- [x] Existing Codex protocol tests pass.
- [x] Empty model IDs and resume-failure/new-thread fallbacks resolve against the correct conversation and catalog default.

**Verification:**
- [x] Focused Codex tests: 8 passed; model tests: 22 passed, 1 ignored; the default-model regression failed before and passed after its fix.
- [x] Full daemon suite: 485 passed, 0 failed, 9 ignored; extension suite: 371 passed, 0 failed.
- [x] Clippy, rustfmt, ESLint, and schema validation pass.
- [x] Inverting either the advertised-capability guard or the resume guard makes the focused policy test fail; the original file was restored and the focused suite rerun.
- [x] Official schema/client citations for the mapping are recorded in `docs/thinking-levels.md`.

**Dependencies:** Checkpoint 2 approval

**Files likely touched:**
- `crates/notchfolk-daemon/src/assistant/codex.rs`
- `crates/notchfolk-daemon/src/assistant/models.rs`
- `crates/notchfolk-daemon/src/assistant/brain.rs`
- `crates/notchfolk-daemon/src/assistant/mod.rs`
- `docs/thinking-levels.md`

**Estimated scope:** Medium (5 files)

## Task 10: Implement verified Grok effort mapping and flag compatibility

**Description:** Add model-dependent Grok reasoning levels and verify the official `--effort` name against Notchfolk's existing `--reasoning-effort` before changing anything.

**Acceptance criteria:**
- [x] `none`, `xhigh`, and custom menu IDs are offered only when the installed model menu advertises them; the multi-agent model is excluded.
- [x] Flag compatibility is verified; the existing `--reasoning-effort` name remains unchanged.
- [x] Unknown model capabilities preserve `medium` and hide the row.
- [x] Existing Grok launch/model tests pass.
- [x] Catalog-default models and missing-session/new-conversation retries resolve the correct capabilities.

**Verification:**
- [x] Focused Grok tests: 4 passed; model tests: 23 passed, 1 ignored; parser, multi-agent, and default-model regressions failed before their fixes and pass afterward.
- [x] Full daemon suite: 488 passed, 0 failed, 9 ignored; extension suite: 371 passed, 0 failed.
- [x] Clippy, rustfmt, ESLint, and schema validation pass.
- [x] Inverting either the advertised-capability guard or the resume guard makes the focused launch test fail; the original file was restored and the focused suite rerun.
- [x] Official flag, menu, enum, and resume-preservation sources are recorded in `docs/thinking-levels.md`.

**Dependencies:** Checkpoint 2 approval

**Files likely touched:**
- `crates/notchfolk-daemon/src/assistant/grok.rs`
- `crates/notchfolk-daemon/src/assistant/models.rs`
- `crates/notchfolk-daemon/src/assistant/brain.rs`
- `crates/notchfolk-daemon/src/assistant/mod.rs`
- `docs/thinking-levels.md`

**Estimated scope:** Medium (5 files)

## Checkpoint 3: After Tasks 8-10

- [x] Every offered CLI-provider level traces to official documentation or an advertised catalog.
- [x] Unknown mappings remain hidden with legacy behavior and a recorded limitation.
- [x] Claude plan/organization caps and older or malformed Grok menus are documented; actual GNOME and authenticated provider-runtime checks remain pending.
- [x] Human approved API-provider work; actual GNOME and authenticated provider-runtime checks remain pending.

## Task 11: Add a verified Hermes gateway capability gate

**Description:** Use the human-approved Hermes `/api/model/options?include_unconfigured=false` catalog on the same authenticated gateway to discover exact provider/model routes and explicit reasoning efforts; only then add the documented nested request field. Legacy `ListModels` remains on `/v1/models`.

**Acceptance criteria:**
- [x] No reasoning field is added without verified gateway/model capability.
- [x] Unknown capabilities preserve the current request and hide the row.
- [x] Verified capabilities have request-body and fallback tests.
- [x] The approved catalog replacement and unverified transport limitation are documented explicitly.
- [x] Duplicate model IDs stay on their exact advertised provider route; manual IDs retain legacy behavior.

**Verification:**
- [x] Focused OpenAI tests: 9 passed; full daemon suite: 494 passed, 0 failed, 9 ignored with `https_proxy`, `HTTPS_PROXY`, `all_proxy`, and `ALL_PROXY` unset for the test process. The proxy variables otherwise make only the unrelated EDS reachability test fail because `reachable()` intentionally returns true through a proxy.
- [x] Extension suite: 376 passed, 0 failed; full ESLint, strict schema validation, rustfmt, clippy, and `git diff --check` pass after the workspace recovery.
- [x] Gateway capability evidence and sources are recorded in `docs/thinking-levels.md`; actual GNOME and authenticated gateway verification remain pending.

**Dependencies:** Checkpoint 3 approval

**Files likely touched:**
- `crates/notchfolk-daemon/src/assistant/openai.rs`
- `crates/notchfolk-daemon/src/assistant/brain.rs`
- `crates/notchfolk-daemon/src/assistant/models.rs`
- `docs/thinking-levels.md`

**Estimated scope:** Medium (4 files)

## Task 12: Add an OpenAI-compatible capability gate without guessed request fields

**Description:** Keep generic OpenAI-compatible/BYOK endpoints at legacy Provider default because `ListModels` exposes no capability metadata and no uniform reasoning-effort contract exists. Explicitly gate both daemon and Settings against unverified catalog claims.

**Acceptance criteria:**
- [x] No guessed `reasoning_effort` or provider-specific field is injected.
- [x] Unknown capabilities preserve the existing request and hide the row, even if an unverified catalog claims levels.
- [x] No capability is verified, so no parsing or request mapping is added; the blocker and enablement requirements are recorded instead.
- [x] The limitation is visible in the feature documentation and the saved choice is not rewritten.

**Verification:**
- [x] New daemon and extension tests failed before the gates and pass afterward; the request test injects unverified thinking/capability/route data and proves every reasoning/route field is omitted.
- [x] Full daemon suite: 496 passed, 0 failed, 9 ignored with the sandbox proxy variables unset for the test process.
- [x] Extension suite: 377 passed, 0 failed; full ESLint, strict schema validation, rustfmt, clippy, and `git diff --check` pass after the workspace recovery.
- [x] Actual GNOME and authenticated endpoint verification remain pending; no BYOK thinking support is claimed.

**Dependencies:** Checkpoint 3 approval

**Files likely touched:**
- `crates/notchfolk-daemon/src/assistant/openai.rs`
- `crates/notchfolk-daemon/src/assistant/models.rs`
- `docs/thinking-levels.md`

**Estimated scope:** Medium (3 files)

## Checkpoint 4: After Tasks 11-12

- [x] No unverified `reasoning_effort` field is injected.
- [x] Hidden/legacy behavior is tested and documented for unverified endpoints.
- [x] Human approved the API-provider behavior and BYOK blocker before final documentation and delivery.

## Task 13: Update product spec, public docs, feature spec, and changelog

**Description:** Record the final verified behavior and any provider limitations in the repository's leading spec and public contracts.

**Acceptance criteria:**
- [x] `docs/product-spec.md` describes the row, defaults, fallback, and new-conversation behavior.
- [x] `docs/dbus-api.md` documents additive optional context/catalog fields and absent-versus-empty semantics.
- [x] `docs/assistant.md` and `docs/thinking-levels.md` list verified provider support and blockers with sources.
- [x] `CHANGELOG.md` has a curated Unreleased entry; no release version is changed.

**Verification:**
- [x] Links added by this task resolve and the cited official sources are reviewed; actual GNOME and authenticated provider-runtime checks remain explicitly pending.
- [x] `git diff --check` passes. Two pre-existing root-relative migration links in `CHANGELOG.md` were left unchanged as out of scope.

**Dependencies:** Checkpoint 4

**Files likely touched:**
- `docs/product-spec.md`
- `docs/dbus-api.md`
- `docs/assistant.md`
- `docs/thinking-levels.md`
- `CHANGELOG.md`

**Estimated scope:** Medium (5 files)

## Task 14: Run full verification, review the complete diff, and deliver

**Description:** Run the repository gates, review every changed file for scope/security/compatibility, commit atomic slices, push the task branch, and open a draft PR.

**Acceptance criteria:**
- [x] Formatting, scoped clippy/Rust tests, eslint, extension tests, schema, shellcheck, and cargo-deny pass; the full-workspace environment blocker is reported exactly below.
- [ ] Full workspace CI is monitored after pushing.
- [x] The diff contains no secrets, unrelated changes, skipped tests, or unsupported manual-verification claims.
- [ ] The draft PR links the approved spec and lists verified versus hidden provider capabilities.

**Verification:**
- [x] `cargo fmt --all -- --check` and `cargo clippy -p notchfolk-core -p notchfolk-daemon --all-targets -- -D warnings` pass after the final Agy fix.
- [x] With sandbox proxy variables unset only for the test process, `cargo test -p notchfolk-core -p notchfolk-daemon` passes: 90 core tests and 497 daemon tests, 0 failed, 9 ignored. The proxy variables otherwise make the unrelated EDS reachability test fail because `reachable()` intentionally returns true through a proxy.
- [x] Extension tests pass 377/377; full `npx eslint`, GJS `format: all passed`, strict schema validation, shellcheck, and `cargo-deny check` (`advisories ok, bans ok, licenses ok, sources ok`) pass.
- [x] Full `cargo clippy --workspace --all-targets -- -D warnings` and `cargo test --workspace` were attempted but could not build `glib-sys`/`gobject-sys`: the sandbox pkg-config path lacks `glib-2.0.pc` and `gobject-2.0.pc`. No full-workspace pass is claimed; scoped core/daemon checks pass.
- [x] The cumulative diff was reviewed. Commit `42ca0dc` fixes listed Agy variants keeping their catalog IDs/capabilities, with a regression test; commit `c721119` adds Hermes' same-gateway catalog request to `SECURITY.md`. The final secret/suppression scan found only the dummy test API key and normal Authorization code.
- [x] `git status --short` and the staged diff were reviewed before each commit; `git diff --check main...HEAD` passes.
- [ ] CI passes on the pushed branch.
- [ ] Actual GNOME Settings screenshots, GNOME 46/newest Shell checks, and authenticated provider-runtime verification remain pending; no manual pass is claimed.

**Dependencies:** Task 13

**Files likely touched:**
- `crates/notchfolk-daemon/src/assistant/mod.rs` (the demonstrated Agy review fix)
- `SECURITY.md` (the Hermes catalog network flow)
- `tasks/plan.md` and `tasks/todo.md` (delivery evidence)

**Estimated scope:** Medium (verification/delivery)

## Checkpoint 5: Complete

- [ ] All approved acceptance criteria are met or have an explicit verified blocker.
- [ ] Full workspace and extension CI pass.
- [ ] No unrelated changes, secrets, or claimed manual tests are present.
- [ ] Draft PR URL is reported to the user.
