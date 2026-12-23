# Notchfolk Next.js site rebuild design

## Status

Proposed — design direction and capability map approved; this written spec awaits operator review.

## Date

2026-12-23

## Objective

Create a reproducible Next.js source project for the Notchfolk landing page and changelog while preserving the current Notchfolk web experience, including its interactive island. Replace the current generated-only HTML workflow with a source-driven static export to `docs/` for GitHub Pages.

The target is parity with the current **Notchfolk** site, not parity with the latest upstream Isle site. Release content must describe Notchfolk 1.9.0 accurately for Linux/GNOME. Existing Notchfolk-only pages, providers, and interactions must not be dropped.

## Evidence and constraints

- `https://galyarderlabs.github.io/notchfolk/` was opened in a real browser. It renders interactive island roots and loads `island/island.js`, `island/desktop.js`, `island/wire.js`, and `island/shapes.js` directly.
- `docs/island/PLAN.md` and `refs/isle/PORT-NOTES.md` record the existing island architecture and reference-capture decisions.
- `https://zickrian.me/isle-site/` was inspected as an interaction reference. Its island uses canvas and DOM overlays.
- The credits link to `zickrian/isle-site` could not be resolved through the authenticated GitHub API. No source was copied from that repository.
- The current export contains static Next/RSC payloads. Hand-editing only visible HTML would leave those payloads stale.
- GitHub Pages currently publishes the checked-in `docs/` directory without a build step.

## Alternatives considered

### Patch the generated HTML

Rejected as the primary approach. It is smaller initially but leaves generated RSC payloads and future release updates unreproducible.

### Rebuild for upstream 1.9.1 parity

Rejected for this task. It would change the approved target and risks dropping Notchfolk-only behavior and content.

### Rebuild a canvas island from scratch

Rejected. The existing Notchfolk island modules already provide the required interaction and can be reused.

### Hybrid Notchfolk layout with a new upstream-style canvas island

Rejected. It has the highest implementation and visual-regression risk without improving the approved parity target.

## Approved capability map

| Module id | Responsibility | Depends on |
|---|---|---|
| `site-shell` | Next.js project, static export, base path, and reproducible build script | — |
| `island-runtime` | React mounting and reuse of the existing vanilla island modules | `site-shell` |
| `landing-parity` | Notchfolk landing sections, content, responsive layout, and accessibility | `island-runtime` |
| `changelog-release` | Changelog generation from `CHANGELOG.md` and 1.9.0 release metadata | `site-shell` |

Build order: `site-shell` → `island-runtime` + `changelog-release` → `landing-parity` → integrated browser verification.

## Decisions

1. Use an isolated `site/` package with Next.js App Router, React, TypeScript, and Tailwind CSS. Exact stable versions must be pinned in `site/package-lock.json`; root extension dependencies remain unchanged.
2. Use static export with the `/notchfolk` base path and trailing-slash URLs suitable for GitHub Pages.
3. Reuse the existing vanilla island JavaScript and CSS as versioned static inputs. React components mount the required DOM and load the scripts once, in the existing order. Do not rewrite the island renderer.
4. Reconstruct landing sections as React components using the current live DOM, computed styles, screenshots, and interaction inventory as references.
5. Generate the changelog from the repository root `CHANGELOG.md` and release metadata. Next.js must generate fresh HTML and RSC payloads.
6. Correct stale release content to Notchfolk 1.9.0 for Linux/GNOME. Do not present Windows as shipped or link to Windows downloads.
7. Limit generated replacement to `docs/index.html`, `docs/changelog/`, and `docs/_next/`. Preserve other documents and static assets.
8. Use ordinary full-page links between the landing page and changelog unless client navigation is proven not to duplicate global island listeners.

## Required commands

These commands are acceptance criteria for the implementation, not claims about the current repository.

```bash
npm --prefix site ci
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
    static-export synchronization and validation
  tests/
    release, changelog, and export tests
  next.config.mjs
  package.json
  package-lock.json
  tsconfig.json
docs/
  island/
    existing canonical vanilla island runtime and styles
  icons/, covers/, shots/, fonts/, images/
    existing static inputs preserved by export
  index.html
  changelog/
  _next/
    generated outputs replaced by export
```

## Code style

Use TypeScript for React components, explicit props, semantic HTML, and the existing Notchfolk class names where the vanilla island CSS depends on them. Keep components focused on one section or interaction. Use server components for static content and client components only for browser mounting and interaction.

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

Do not add comments that restate the code. Document only non-obvious mounting, cleanup, export, or compatibility constraints.

## Module acceptance criteria

### `site-shell`

- A clean checkout can install from the lockfile, lint, typecheck, test, build, and export without relying on unrecorded global packages.
- The production export works at `/notchfolk/` and `/notchfolk/changelog/`.
- Export replaces only the approved generated paths and fails rather than leaving a partial update when an input or asset is missing.
- No root extension dependency or Rust source changes are introduced.

### `island-runtime`

- Existing island scripts and styles load once, in the required order, without duplicate global listeners after navigation.
- Hover, click-to-open, close, demo chips, page tabs, transport controls, FAQ controls, shape selection, and Try it live retain their current behavior.
- Existing Notchfolk-only island pages and provider choices remain available.
- Script or mount failure produces a visible fallback and a diagnosable error instead of an unexplained blank region.

### `landing-parity`

- Header, hero/demo, Look, Features, Assistant, Pages, Install, FAQ, closing call-to-action, and footer preserve the current Notchfolk structure and visual language.
- Release content is updated to 1.9.0 and actual Linux/GNOME availability; intentional content differences are limited to factual release and platform corrections.
- Layout remains usable at 320, 768, 1024, and 1440 px without clipped controls or unintended horizontal scrolling.
- Interactive elements are keyboard accessible, have accessible names and visible focus, and respect reduced-motion preferences.

### `changelog-release`

- The 1.9.0 entry is generated from the root `CHANGELOG.md`, with its actual release date and Notchfolk release links.
- Existing historical entries and upstream-Isle attribution are preserved where present in the current page.
- Generated HTML and RSC payloads both reflect the new content; no visible 1.8.0 release remains advertised as current.
- Missing or malformed release input fails the build with a useful file-specific error.

## Testing strategy

1. Use Node's built-in test runner for release parsing, changelog parsing, export-path safety, and generated-output assertions. Additional test frameworks require separate approval.
2. Run lint, typecheck, production build, and static export from the lockfile.
3. Capture baseline screenshots and interaction state from the current live Notchfolk site before replacing it.
4. Verify the loopback production export in a real browser against that baseline:
   - hover/open/close and every demo chip;
   - island page tabs and transport controls;
   - FAQ, shape pickers, Try it live, and install choices;
   - changelog navigation and release links;
   - keyboard focus, accessible names, and reduced motion;
   - 320, 768, 1024, and 1440 px layouts;
   - console errors and failed asset requests.
5. Compare screenshots and DOM state. Only approved release/platform content and generated asset hashes may differ; unintended visual or interaction differences block completion.
6. Run `git diff --check` and inspect the final diff for unrelated files, stale content, and generated-output consistency.

## Boundaries

### Always do

- Preserve the existing island behavior and Notchfolk-only functionality.
- Test each implementation slice before committing it.
- Keep development servers on authenticated loopback interfaces only.
- Keep generated HTML/RSC reproducible from source.

### Ask first

- Dependencies beyond the approved Next.js, React, TypeScript, and Tailwind stack.
- CI workflow changes, moving or deleting existing assets, and any deployment.
- Any departure from the approved parity target or generated-path set.

### Never do

- Hand-edit generated HTML or RSC payloads as the source of truth.
- Expose the development server through a public URL, tunnel, relay, or broad listener.
- Push to `zickrian/isle-site` or another upstream repository.
- Copy Windows-only claims or drop Notchfolk-only pages and providers.
- Publish GitHub Pages or the external AUR package without separate explicit approval.

## Consequences

- The repository gains an isolated Node project and lockfile, plus a large but reviewable generated-site diff.
- The existing global vanilla scripts require careful mount ordering and cleanup; this is the main technical risk.
- Visual parity must be proven against the current site rather than inferred from class names alone.
- Future release updates should change root release metadata and `CHANGELOG.md`, then regenerate the site instead of editing HTML.

## Out of scope

- Windows implementation or Windows parity.
- Manual GNOME extension acceptance matrices.
- External AUR publication.
- Upstream Isle branding, content, or feature parity.
- A new island renderer or canvas implementation.

## Open questions

None for this spec. Exact dependency versions will be selected from official current documentation during implementation planning and pinned in the lockfile. Deployment remains a separate decision.
