# Notchfolk Next.js site rebuild design

## Status

Accepted, revision 2 — the operator approved the canonical-asset and real-local-demo requirements on 2026-12-23. Implementation proceeds module-by-module after each implementation plan is reviewed.

## Date

2026-12-23

## Objective

Create a reproducible Next.js source project for the Notchfolk landing page and changelog. Preserve the current Notchfolk landing visual structure while making the island use canonical repository assets and source-backed local demo behavior. Replace the generated-only HTML workflow with a source-driven static export to `docs/` for GitHub Pages.

The visual target is the current **Notchfolk** site. The functional target is the actual extension behavior represented in `gnome-extension/src`, not the current web site's presentation-only limitations and not the latest upstream Isle site. Release content must describe Notchfolk 1.9.0 accurately for Linux/GNOME. Existing Notchfolk-only pages, providers, and interactions must not be dropped.

“Real demo behavior” means local fixture data and state transitions derived from extension source. It does not mean live GNOME data, D-Bus control, a backend, or simulated system changes.

## Evidence and constraints

- `https://galyarderlabs.github.io/notchfolk/` was opened in a real browser. It loads `island/island.js`, `island/desktop.js`, `island/wire.js`, and `island/shapes.js` directly.
- The interaction audit found that the current web site primarily switches pages. Timer and a few toggles have substantive local state, but many music, call, notification, calendar, and other controls only change presentation.
- `refs/isle/` contains 22 captured HTML files, 21 PNG files, and one CSS file. `refs/isle/PORT-NOTES.md` records their use as visual references and the canvas/DOM capture caveat.
- Canonical inputs include 140 files in `gnome-extension/icons`, 25 files in `gnome-extension/src/pages`, and local images, covers, screenshots, and fonts elsewhere in the repository.
- `docs/island/PLAN.md` records the existing web renderer's relationship to extension markup and styles.
- `https://zickrian.me/isle-site/` was inspected only as an interaction reference. Its island uses canvas and DOM overlays.
- The credits link to `zickrian/isle-site` could not be resolved through the authenticated GitHub API. No source was copied from that repository.
- The current export contains static Next/RSC payloads. Hand-editing only visible HTML would leave those payloads stale.
- GitHub Pages currently publishes the checked-in `docs/` directory without a build step.

## Alternatives considered

### Patch the generated HTML

Rejected as the primary approach. It is smaller initially but leaves generated RSC payloads and future release updates unreproducible.

### Rebuild for upstream 1.9.1 parity

Rejected for this task. It would change the approved visual target and risks dropping Notchfolk-only behavior and content.

### Rebuild a canvas island from scratch

Rejected. The existing Notchfolk renderer and styles can be reused; the interaction and state layer must be completed rather than replaced.

### Hybrid Notchfolk layout with a new upstream-style canvas island

Rejected. It has the highest implementation and visual-regression risk without improving the approved target.

### Presentation-only controls with real-looking assets

Rejected. Canonical assets alone do not satisfy the requirement for real local demo behavior. Every control must have a source-backed action or be rendered as non-interactive content.

### Live GNOME or D-Bus integration

Rejected for this static-site task. It requires a separate architecture, security review, and hosting decision and is incompatible with the approved static GitHub Pages export.

## Approved capability map

| Module id | Responsibility | Depends on |
|---|---|---|
| `site-shell` | Next.js project, static export, base path, asset manifest export, and reproducible build script | — |
| `island-runtime` | Canonical assets, React mounting, existing renderer reuse, and source-backed local demo state | `site-shell` |
| `landing-parity` | Notchfolk visual sections, content, responsive layout, and accessibility | `island-runtime` |
| `changelog-release` | Changelog generation from `CHANGELOG.md` and 1.9.0 release metadata | `site-shell` |

Build order: `site-shell` → `island-runtime` + `changelog-release` → `landing-parity` → integrated browser verification.

## Decisions

1. Use an isolated `site/` package with Next.js App Router, React, TypeScript, and Tailwind CSS. Exact stable versions must be pinned in `site/package-lock.json`; root extension dependencies remain unchanged.
2. Use static export with the `/notchfolk` base path and trailing-slash URLs suitable for GitHub Pages.
3. Reuse the existing vanilla island renderer and styles. Extend their interaction and state layer from `gnome-extension/src` where the current web site only changes presentation. Do not rewrite the renderer as a new canvas implementation.
4. Reconstruct landing visual sections as React components using the current live DOM, computed styles, screenshots, and the captured references in `refs/isle/`.
5. Generate the changelog from the repository root `CHANGELOG.md` and release metadata. Next.js must generate fresh HTML and RSC payloads.
6. Correct stale release content to Notchfolk 1.9.0 for Linux/GNOME. Do not present Windows as shipped or link to Windows downloads.
7. Limit generated replacement to `docs/index.html`, `docs/changelog/`, and `docs/_next/`, including a generated canonical-asset mirror at `docs/_next/static/media/`. Preserve other documents and static inputs.
8. Use ordinary full-page links between the landing page and changelog unless client navigation is proven not to duplicate global island listeners.
9. Maintain an asset manifest mapping every runtime asset to a canonical repository file. Export copies required files into `docs/_next/static/media/`; runtime code uses that manifest instead of unrelated external or placeholder assets.
10. Use `refs/isle/` only as visual and interaction reference. Do not ship its Isle branding, HTML, CSS, or captures as the Notchfolk runtime.
11. Implement demo behavior with local fixtures and pure, testable state transitions derived from extension source. Do not add D-Bus, a backend, live user data, or simulated system changes.
12. Maintain an interaction inventory for every landing control. Each control must map to an extension-backed local action or be removed or rendered as non-interactive content.

## Locked implementation stack

| Package | Exact version |
|---|---|
| Node.js / npm | 22.24.0 / 10.9.9 |
| `next` | 16.5.3 |
| `react` and `react-dom` | 19.3.1 |
| `typescript` | 5.9.3 |
| `tailwindcss` and `@tailwindcss/postcss` | 4.3.5 |
| `postcss` | 8.5.35 |
| `eslint` | 10.17.0 |
| `eslint-config-next` | 16.5.3 |
| `@types/node` | 22.20.8 |
| `@types/react` | 19.3.4 |
| `@types/react-dom` | 19.3.0 |

TypeScript 5.9.3 satisfies the `eslint-config-next` peer range `>=4.8.4 <6.1.0`. ESLint 9.39.5 reached end-of-support during installation, so the operator explicitly approved ESLint 10.17.0. The ESLint 10 install, lint, typecheck, tests, and build pass, but `npm ls` exits 1 because `eslint-plugin-import`, `eslint-plugin-jsx-a11y`, and `eslint-plugin-react` still declare peer ranges only through ESLint 9. No override or forced peer resolution is used; this diagnostic remains visible for the Task 4 checkpoint. Dependency scripts remain disabled unless a specific script is inspected and separately approved.

Official sources:

- Static export: https://nextjs.org/docs/app/guides/static-exports
- Unoptimized images for static export and SVG: https://nextjs.org/docs/app/api-reference/components/image#unoptimized
- `basePath`: https://nextjs.org/docs/app/api-reference/config/next-config-js/basePath
- `trailingSlash`: https://nextjs.org/docs/app/api-reference/config/next-config-js/trailingSlash
- TypeScript: https://nextjs.org/docs/app/api-reference/config/typescript
- ESLint flat config and the Next 16 `next lint` removal: https://nextjs.org/docs/app/api-reference/config/eslint
- Tailwind with Next.js: https://tailwindcss.com/docs/installation/framework-guides/nextjs
- Explicit Turbopack root for the repository-level canonical inputs: https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopack#root-directory

## Required commands

These commands are acceptance criteria for the implementation, not claims about the current repository.

```bash
npm --prefix site ci --ignore-scripts
npm --prefix site run dev -- --hostname 127.0.0.1
npm --prefix site run lint
npm --prefix site run typecheck
npm --prefix site test
npm --prefix site run build
npm --prefix site run export
```

`run export` must produce the static site and synchronize only the approved generated paths into `docs/`. Development servers used for verification must bind to loopback only.

## Project structure

```text
site/
  app/
    layout.tsx
    page.tsx
    globals.css
    changelog/
      page.tsx
  components/
    island/
    landing/
  lib/
    release.server.ts
    changelog.mjs
    paths.ts
  public/
    new site-owned static assets
  scripts/
    static-export synchronization, asset manifest, and validation
  tests/
    release, changelog, asset, state, and export tests
  next.config.mjs
  package.json
  package-lock.json
  tsconfig.json
gnome-extension/
  icons/
    canonical icon inputs
  src/
    canonical behavior, markup, and interaction reference
data/
  fonts/
    canonical font inputs
docs/
  island/
    existing canonical vanilla renderer and styles
    demo/
      local fixtures, pure state transitions, and runtime asset manifest
  icons/, covers/, shots/, fonts/, images/
    existing static inputs preserved by export
  index.html
  changelog/
  _next/
    static/media/
      generated canonical-asset mirror
    generated Next.js output
refs/
  isle/
    visual and interaction reference only; not exported as runtime assets
```

## Code style

Use TypeScript for React components, explicit props, semantic HTML, and the existing Notchfolk class names where the vanilla island CSS depends on them. Keep components focused on one section or interaction. Use server components for static content and client components only for browser mounting and interaction.

Keep demo state transitions pure and independent from DOM rendering. Browser adapters dispatch actions to those transitions; rendering reads the resulting state. This allows the same rules to be tested without a browser.

```tsx
type SectionHeadingProps = {
  eyebrow: string;
  title: string;
};

export function SectionHeading({ eyebrow, title }: SectionHeadingProps) {
  return (
    <header>
      <p>{eyebrow}</p>
      <h2>{title}</h2>
    </header>
  );
}
```

Do not add comments that restate the code. Document only non-obvious mounting, cleanup, state, asset, export, or compatibility constraints.

## Module acceptance criteria

### `site-shell`

- A clean checkout can install from the lockfile, lint, typecheck, test, build, and export without relying on unrecorded global packages.
- The production export works at `/notchfolk/` and `/notchfolk/changelog/`.
- Export replaces only the approved generated paths and fails rather than leaving a partial update when an input, manifest entry, or asset is missing.
- Every exported runtime asset traces to a canonical repository file. Missing files and unresolved manifest entries fail the build.
- No root extension dependency or Rust source changes are introduced.

### `island-runtime`

- Existing island scripts and styles load once, in the required order, without duplicate global listeners after navigation.
- Hover, click-to-open, close, demo chips, page tabs, transport controls, FAQ controls, shape selection, and Try it live retain their intended behavior.
- Music, timer, call, notifications, and calendar have source-backed local demo state, not presentation-only clicks. Other landing controls follow the same rule through the interaction inventory.
- Demo actions implement only behavior represented in extension source. They must not claim to install software, place a real call, change a real device, modify a real calendar, or perform another system action.
- State is isolated per island instance, follows the extension's applicable boundary rules, and resets predictably on reload. One demo must not leak state into another.
- Every runtime icon, image, cover, screenshot, and font resolves through the canonical asset manifest. `refs/isle/` is absent from the runtime manifest.
- Existing Notchfolk-only island pages and provider choices remain available.
- Script or mount failure produces a visible fallback and a diagnosable error instead of an unexplained blank region.

### `landing-parity`

- Header, hero/demo, Look, Features, Assistant, Pages, Install, FAQ, closing call-to-action, and footer preserve the current Notchfolk visual structure and language.
- Captured `refs/isle/` page, tab, and chip states are used as additional visual references where they match Notchfolk behavior; Isle branding is not copied.
- Every button has a source-backed local action or is removed or rendered as non-interactive content. No decorative or dead buttons remain.
- Release content is updated to 1.9.0 and actual Linux/GNOME availability; intentional content differences are limited to factual release, platform, asset, and interaction corrections.
- Layout remains usable at 320, 768, 1024, and 1440 px without clipped controls or unintended horizontal scrolling.
- Interactive elements are keyboard accessible, have accessible names and visible focus, and respect reduced-motion preferences.

### `changelog-release`

- The 1.9.0 entry is generated from the root `CHANGELOG.md`, with its actual release date and Notchfolk release links.
- Existing historical entries and upstream-Isle attribution are preserved where present in the current page.
- Generated HTML and RSC payloads both reflect the new content; no visible 1.8.0 release remains advertised as current.
- Missing or malformed release input fails the build with a useful file-specific error.

## Testing strategy

1. Use Node's built-in test runner for pure demo state transitions, release and changelog parsing, asset-manifest resolution, interaction-inventory coverage, and export-path safety. Additional test frameworks require separate approval.
2. Prove state rules with boundary cases derived from extension source, including music transport, timer start/pause/reset/countdown and phase transitions, call demo actions, notification dismissal and Do Not Disturb, and calendar demo actions. Use virtual time for timer tests.
3. Assert that every runtime asset resolves to an existing canonical repository file and that no runtime manifest entry points to `refs/isle/`, an unrelated external placeholder, or a missing file.
4. Assert that every interactive landing control has an extension-source mapping and a local demo action, or an explicit reviewed non-interactive disposal. Fail the test for dead buttons and unmapped controls.
5. Run lint, typecheck, production build, and static export from the lockfile.
6. Capture baseline screenshots and interaction state from the current live Notchfolk site and the matching `refs/isle/` page, tab, and chip captures before replacing it.
7. Verify the loopback production export in a real browser against those baselines:
   - hover/open/close and every demo chip;
   - island page tabs and actual local state changes for music, timer, call, notifications, and calendar;
   - FAQ, shape pickers, Try it live, and install choices;
   - state isolation between island instances and predictable reset after reload;
   - changelog navigation and release links;
   - keyboard focus, accessible names, and reduced motion;
   - 320, 768, 1024, and 1440 px layouts;
   - console errors and failed asset requests.
8. Compare screenshots and DOM state. Only approved release, platform, asset, and interaction corrections plus generated asset hashes may differ; unintended visual or state differences block completion.
9. Run `git diff --check` and inspect the final diff for unrelated files, stale content, missing assets, and generated-output consistency.

## Boundaries

### Always do

- Use canonical repository assets and extension-backed local state rules.
- Preserve existing Notchfolk-only pages, providers, and functionality.
- Test state transitions and asset/interaction manifests before committing each slice.
- Keep development servers on loopback interfaces only.
- Keep generated HTML, RSC, and asset mirrors reproducible from source.

### Ask first

- Dependencies beyond the approved stack recorded in “Locked implementation stack”.
- CI workflow changes, moving or deleting existing assets, expanding the generated-path set, and any deployment.
- Live data, backend, D-Bus, or other system integration.
- Any departure from the approved visual target or real-local-demo requirement.

### Never do

- Hand-edit generated HTML or RSC payloads as the source of truth.
- Expose the development server through a public URL, tunnel, relay, or broad listener.
- Push to `zickrian/isle-site` or another upstream repository.
- Ship `refs/isle/` branding or captures as Notchfolk runtime assets.
- Simulate successful system changes or claim live GNOME data in the demo.
- Copy Windows-only claims or drop Notchfolk-only pages and providers.
- Publish GitHub Pages or the external AUR package without separate explicit approval.

## Consequences

- The repository gains an isolated Node project and lockfile, plus a large but reviewable generated-site and asset-mirror diff.
- Demo state machines must remain traceable to extension source; source-mapping and interaction-inventory tests are required to prevent drift.
- The generated asset mirror duplicates canonical files in deployment output so GitHub Pages can serve them without exposing the whole repository.
- The existing global vanilla scripts require careful mount ordering and cleanup; this remains a technical risk.
- Visual parity must be proven against both the current Notchfolk site and applicable `refs/isle/` captures rather than inferred from class names alone.
- Future release updates should change root release metadata and `CHANGELOG.md`, then regenerate the site instead of editing HTML.

## Out of scope

- Live GNOME, D-Bus, backend, or real user-data integration.
- Simulated successful system actions.
- Windows implementation or Windows parity.
- Manual GNOME extension acceptance matrices.
- External AUR publication.
- Upstream Isle branding, content, or feature parity.
- A new island renderer or canvas implementation.

## Open questions

None blocking the next planning checkpoint. At the Task 4 checkpoint, the operator explicitly accepted the verified-but-invalid ESLint plugin-peer diagnostics as a visible known issue. Task 5 disposable export and real-browser verification are complete. No override or forced peer resolution is permitted. Later module implementation and deployment remain separate decisions.
