# Site Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and verify the isolated Next.js static-export foundation, canonical asset manifest, and safe export pipeline for the Notchfolk site.

**Architecture:** Create an isolated `site/` package with App Router and static export. Reuse repository files through an explicit asset manifest and copy generated output only into the approved `docs/` paths. Prove export in a disposable worktree so the current production landing page is not replaced by the minimal scaffold.

**Tech Stack:** Node.js 22.24.0, npm 10.9.9, Next.js 16.5.3, React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.5, PostCSS 8.5.35, ESLint 10.17.0, `eslint-config-next` 16.5.3.

---

## Status

In progress — Tasks 1–5 are complete. Task 5 is ready for its checkpoint; later module plans await operator approval.

## Official sources

- Static export: https://nextjs.org/docs/app/guides/static-exports
- `basePath`: https://nextjs.org/docs/app/api-reference/config/next-config-js/basePath
- `trailingSlash`: https://nextjs.org/docs/app/api-reference/config/next-config-js/trailingSlash
- TypeScript and `next typegen`: https://nextjs.org/docs/app/api-reference/config/typescript
- ESLint flat config: https://nextjs.org/docs/app/api-reference/config/eslint
- Unoptimized images for static export and SVG: https://nextjs.org/docs/app/api-reference/components/image#unoptimized
- Tailwind with Next.js: https://tailwindcss.com/docs/installation/framework-guides/nextjs
- Playwright installation: https://playwright.dev/docs/intro#installing-playwright
- Hermetic browser binaries: https://playwright.dev/docs/browsers#managing-browser-binaries
- Chromium sandbox launch option: https://playwright.dev/docs/api/class-browsertype#browser-type-launch

## Task 1: Pin the package and tool configuration

**Files:**
- Create: `site/tests/config.test.mjs`
- Create: `site/package.json`
- Create: `site/.npmrc`
- Create: `site/.gitignore`
- Create: `site/next.config.mjs`
- Create: `site/postcss.config.mjs`
- Create: `site/tsconfig.json`
- Create: `site/eslint.config.mjs`

- [x] **Step 1: Write the failing configuration test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(path.join(siteRoot, name), 'utf8');

test('package pins the approved stack and commands', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.packageManager, 'npm@10.9.9');
  assert.equal(pkg.dependencies.next, '16.5.3');
  assert.equal(pkg.dependencies.react, '19.3.1');
  assert.equal(pkg.dependencies['react-dom'], '19.3.1');
  assert.equal(pkg.devDependencies.typescript, '5.9.3');
  assert.equal(pkg.devDependencies.tailwindcss, '4.3.5');
  assert.equal(pkg.devDependencies['@tailwindcss/postcss'], '4.3.5');
  assert.equal(pkg.devDependencies.postcss, '8.5.35');
  assert.equal(pkg.devDependencies.eslint, '10.17.0');
  assert.equal(pkg.devDependencies['eslint-config-next'], '16.5.3');
  assert.equal(pkg.devDependencies['@types/node'], '22.20.8');
  assert.equal(pkg.devDependencies['@types/react'], '19.3.4');
  assert.equal(pkg.devDependencies['@types/react-dom'], '19.3.0');
  assert.equal(pkg.scripts.lint, 'eslint .');
  assert.equal(pkg.scripts.typecheck, 'next typegen && tsc --noEmit');
  assert.equal(pkg.scripts.test, 'node --test tests/*.test.mjs');
  assert.equal(pkg.scripts.export, 'node scripts/export.mjs --clean && npm run build && node scripts/export.mjs --export');
});

test('Next config uses the documented static export settings', () => {
  const config = read('next.config.mjs');
  assert.match(config, /output:\s*'export'/);
  assert.match(config, /basePath:\s*'\/notchfolk'/);
  assert.match(config, /trailingSlash:\s*true/);
  assert.match(config, /unoptimized:\s*true/);
});

test('tool configuration keeps scripts blocked and uses official defaults', () => {
  assert.match(read('.npmrc'), /^ignore-scripts=true$/m);
  assert.match(read('.gitignore'), /^node_modules\/$/m);
  assert.match(read('.gitignore'), /^\.next\/$/m);
  assert.match(read('.gitignore'), /^out\/$/m);
  assert.match(read('postcss.config.mjs'), /@tailwindcss\/postcss/);
  assert.match(read('eslint.config.mjs'), /core-web-vitals/);
  assert.match(read('eslint.config.mjs'), /eslint-config-next\/typescript/);
  assert.match(read('tsconfig.json'), /"strict": true/);
});
```

- [x] **Step 2: Run the test and verify the expected failure**

```bash
node --test site/tests/config.test.mjs
```

Expected: FAIL because `site/package.json` does not exist.

- [x] **Step 3: Create the package and tool configuration**

`site/package.json`:

```json
{
  "name": "notchfolk-site",
  "version": "1.9.0",
  "private": true,
  "type": "module",
  "packageManager": "npm@10.9.9",
  "engines": {
    "node": ">=22.24.0 <23"
  },
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "export": "node scripts/export.mjs --clean && npm run build && node scripts/export.mjs --export",
    "lint": "eslint .",
    "typecheck": "next typegen && tsc --noEmit",
    "test": "node --test tests/*.test.mjs"
  },
  "dependencies": {
    "next": "16.5.3",
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "4.3.5",
    "@types/node": "22.20.8",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "eslint": "10.17.0",
    "eslint-config-next": "16.5.3",
    "postcss": "8.5.35",
    "tailwindcss": "4.3.5",
    "typescript": "5.9.3"
  }
}
```

`site/.npmrc`:

```ini
ignore-scripts=true
```

`site/.gitignore`:

```gitignore
node_modules/
.next/
out/
*.tsbuildinfo
```

`site/next.config.mjs`:

```js
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const siteRoot = path.dirname(fileURLToPath(import.meta.url));
const nextConfig = {
  output: 'export',
  basePath: '/notchfolk',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  turbopack: {
    root: path.resolve(siteRoot, '..'),
  },
};

export default nextConfig;
```

`site/postcss.config.mjs`:

```js
const config = {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};

export default config;
```

`site/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./*"]
    }
  },
  "include": [
    "next-env.d.ts",
    "**/*.ts",
    "**/*.tsx",
    ".next/types/**/*.ts",
    ".next/dev/types/**/*.ts"
  ],
  "exclude": ["node_modules"]
}
```

`site/eslint.config.mjs`:

```js
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
  ]),
]);
```

- [x] **Step 4: Run the configuration test and verify it passes**

```bash
node --test site/tests/config.test.mjs
```

Expected: PASS, 3 tests.

- [x] **Step 5: Commit the tested scaffold**

```bash
git add site/tests/config.test.mjs site/package.json site/.npmrc site/.gitignore site/next.config.mjs site/postcss.config.mjs site/tsconfig.json site/eslint.config.mjs
git commit -m "chore(site): scaffold Next.js static export"
```

## Task 2: Add real routes and the canonical asset manifest

**Files:**
- Create: `site/tests/routes.test.mjs`
- Create: `site/app/layout.tsx`
- Create: `site/app/page.tsx`
- Create: `site/app/changelog/page.tsx`
- Create: `site/app/globals.css`
- Create: `site/lib/paths.ts`
- Create: `site/asset-manifest.mjs`

- [x] **Step 1: Write the failing route and asset tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assetManifest } from '../asset-manifest.mjs';

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(siteRoot, '..');
const read = (name) => readFileSync(path.join(siteRoot, name), 'utf8');

test('routes use real release content and canonical assets', () => {
  const page = read('app/page.tsx');
  assert.match(page, /1\.9\.0/);
  assert.match(page, /Linux\/GNOME/);
  assert.match(page, /assetPath\('icon\.svg'\)/);
  const changelog = read('app/changelog/page.tsx');
  assert.match(changelog, /CHANGELOG\.md/);
  assert.match(changelog, /readFileSync/);
});

test('manifest sources exist and exclude reference captures', () => {
  assert.ok(assetManifest.length >= 3);
  for (const entry of assetManifest) {
    assert.ok(!entry.source.startsWith('refs/'));
    assert.ok(!entry.name.startsWith('/'));
    assert.ok(!entry.name.includes('..'));
    assert.ok(existsSync(path.join(repoRoot, entry.source)), entry.source);
  }
});

test('layout and styles use the canonical font', () => {
  const css = read('app/globals.css');
  assert.match(css, /@import "tailwindcss";/);
  assert.match(css, /\/notchfolk\/_next\/static\/media\/fonts\/InterVariable\.ttf/);
});
```

- [x] **Step 2: Run the tests and verify the expected failure**

```bash
node --test site/tests/routes.test.mjs
```

Expected: FAIL because `site/asset-manifest.mjs` does not exist.

- [x] **Step 3: Create the routes, styles, path helper, and manifest**

`site/lib/paths.ts`:

```ts
export const BASE_PATH = '/notchfolk';
export const MEDIA_PATH = `${BASE_PATH}/_next/static/media`;

export function assetPath(name: string) {
  return `${MEDIA_PATH}/${name}`;
}
```

`site/asset-manifest.mjs`:

```js
export const assetManifest = [
  { name: 'icon.svg', source: 'docs/icon.svg' },
  { name: 'fonts/InterVariable.ttf', source: 'data/fonts/InterVariable.ttf' },
  { name: 'fonts/Inter-LICENSE.txt', source: 'data/fonts/Inter-LICENSE.txt' },
];
```

`site/app/layout.tsx`:

```tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Notchfolk: a dynamic island for GNOME',
  description: 'Notchfolk 1.9.0 for Linux with GNOME. Free and open source.',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
```

`site/app/page.tsx`:

```tsx
import Image from 'next/image';
import { assetPath } from '../lib/paths';

export default function Home() {
  return (
    <main>
      <Image src={assetPath('icon.svg')} alt="" width={64} height={64} />
      <h1>The notch your desktop never had.</h1>
      <p>Notchfolk 1.9.0 for Linux/GNOME.</p>
      <a href="/notchfolk/changelog/">Read the changelog</a>
    </main>
  );
}
```

`site/app/changelog/page.tsx`:

```tsx
import { readFileSync } from 'node:fs';
import path from 'node:path';

export default function ChangelogPage() {
  const changelog = readFileSync(path.join(process.cwd(), '..', 'CHANGELOG.md'), 'utf8');
  return (
    <main>
      <h1>Notchfolk changelog</h1>
      <pre>{changelog}</pre>
    </main>
  );
}
```

`site/app/globals.css`:

```css
@import "tailwindcss";

@font-face {
  font-family: Inter;
  src: url('/notchfolk/_next/static/media/fonts/InterVariable.ttf') format('truetype');
  font-weight: 100 900;
  font-display: swap;
}

:root {
  color-scheme: dark;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: #08090b;
  color: #f5f5f7;
  font-family: Inter, sans-serif;
}

main {
  max-width: 72rem;
  margin: 0 auto;
  padding: 4rem 1.5rem;
}

img {
  max-width: 100%;
  height: auto;
}

a {
  color: inherit;
}

pre {
  white-space: pre-wrap;
}
```

- [x] **Step 4: Run all current tests and verify they pass**

```bash
node --test site/tests/config.test.mjs site/tests/routes.test.mjs
```

Expected: PASS, 6 tests total.

- [x] **Step 5: Commit the tested routes and manifest**

```bash
git add site/tests/routes.test.mjs site/app site/lib/paths.ts site/asset-manifest.mjs
git commit -m "feat(site): add release routes and asset manifest"
```

## Task 3: Add the safe static-export pipeline

**Files:**
- Create: `site/tests/export.test.mjs`
- Create: `site/scripts/export.mjs`

- [x] **Step 1: Write the failing export-safety tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assetManifest } from '../asset-manifest.mjs';
import { mediaDestination, validateRelativeTarget } from '../scripts/export.mjs';

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(siteRoot, '..');

test('generated targets are limited to the approved paths', () => {
  for (const target of ['docs/index.html', 'docs/changelog', 'docs/_next']) {
    assert.equal(validateRelativeTarget(target), target);
  }
  for (const target of ['../outside', '/tmp', 'docs/other', 'docs/changelog/extra', '']) {
    assert.throws(() => validateRelativeTarget(target), /Refusing generated target/);
  }
});

test('media destinations cannot escape the generated media root', () => {
  const outDir = path.join(repoRoot, 'site', 'out');
  assert.equal(
    mediaDestination(outDir, 'icon.svg'),
    path.join(outDir, '_next', 'static', 'media', 'icon.svg'),
  );
  assert.throws(() => mediaDestination(outDir, '../secret'), /Refusing media path/);
  assert.throws(() => mediaDestination(outDir, '/etc/passwd'), /Refusing media path/);
});

test('manifest names are unique and every source is canonical', () => {
  const names = new Set();
  for (const entry of assetManifest) {
    assert.ok(!names.has(entry.name), entry.name);
    names.add(entry.name);
    assert.ok(!entry.source.startsWith('refs/'));
    assert.ok(existsSync(path.join(repoRoot, entry.source)), entry.source);
  }
});
```

- [x] **Step 2: Run the tests and verify the expected failure**

```bash
node --test site/tests/export.test.mjs
```

Expected: FAIL because `site/scripts/export.mjs` does not exist.

- [x] **Step 3: Implement output cleaning, path validation, ownership checks, asset copying, and synchronization**

```js
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assetManifest } from '../asset-manifest.mjs';

const GENERATED_TARGETS = new Set(['docs/index.html', 'docs/changelog', 'docs/_next']);
const scriptPath = fileURLToPath(import.meta.url);
const siteRoot = path.resolve(path.dirname(scriptPath), '..');
const repoRoot = path.resolve(siteRoot, '..');

export function validateRelativeTarget(relative) {
  if (!GENERATED_TARGETS.has(relative)) {
    throw new Error(`Refusing generated target: ${relative}`);
  }
  return relative;
}

export function mediaDestination(outDir, name) {
  const mediaRoot = path.join(outDir, '_next', 'static', 'media');
  const destination = path.resolve(mediaRoot, name);
  const relative = path.relative(mediaRoot, destination);
  if (path.isAbsolute(name) || !relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Refusing media path: ${name}`);
  }
  return destination;
}

function isInside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative && !relative.startsWith('..') && !path.isAbsolute(relative);
}

function assertOwnedTarget(relative) {
  validateRelativeTarget(relative);
  const docsRoot = realpathSync(path.join(repoRoot, 'docs'));
  const target = path.resolve(repoRoot, relative);
  const resolved = existsSync(target) ? realpathSync(target) : realpathSync(path.dirname(target));
  if (!isInside(docsRoot, resolved)) {
    throw new Error(`Refusing target outside docs: ${relative}`);
  }
  const tracked = execFileSync('git', ['ls-files', '--', relative], {
    cwd: repoRoot,
    encoding: 'utf8',
  }).trim();
  if (!tracked) {
    throw new Error(`Refusing untracked generated target: ${relative}`);
  }
  return target;
}

function copyManifestAssets(outDir) {
  const manifest = assetManifest.map((entry) => {
    const candidate = path.resolve(repoRoot, entry.source);
    if (!isInside(repoRoot, candidate) || !existsSync(candidate)) {
      throw new Error(`Missing canonical asset: ${entry.source}`);
    }
    const source = realpathSync(candidate);
    if (!isInside(repoRoot, source)) {
      throw new Error(`Refusing asset outside repository: ${entry.source}`);
    }
    const destination = mediaDestination(outDir, entry.name);
    mkdirSync(path.dirname(destination), { recursive: true });
    copyFileSync(source, destination);
    return { name: entry.name, source: entry.source };
  });
  writeFileSync(
    mediaDestination(outDir, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
}

export function cleanOutput() {
  const pkg = JSON.parse(readFileSync(path.join(siteRoot, 'package.json'), 'utf8'));
  if (pkg.name !== 'notchfolk-site') {
    throw new Error('Refusing to clean an unowned output directory');
  }
  const outDir = path.join(siteRoot, 'out');
  const resolvedSite = realpathSync(siteRoot);
  const resolvedOut = existsSync(outDir) ? realpathSync(outDir) : path.join(resolvedSite, 'out');
  if (path.dirname(resolvedOut) !== resolvedSite || path.basename(resolvedOut) !== 'out') {
    throw new Error(`Refusing output path: ${resolvedOut}`);
  }
  if (existsSync(resolvedOut)) {
    rmSync(resolvedOut, { recursive: true, force: false });
  }
}

export function exportSite() {
  const outDir = path.join(siteRoot, 'out');
  for (const required of ['index.html', 'changelog/index.html', '_next']) {
    if (!existsSync(path.join(outDir, required))) {
      throw new Error(`Missing build output: ${required}`);
    }
  }

  copyManifestAssets(outDir);

  const targets = [
    { relative: 'docs/index.html', source: path.join(outDir, 'index.html'), directory: false },
    { relative: 'docs/changelog', source: path.join(outDir, 'changelog'), directory: true },
    { relative: 'docs/_next', source: path.join(outDir, '_next'), directory: true },
  ];

  for (const target of targets) {
    assertOwnedTarget(target.relative);
  }

  for (const target of targets) {
    const destination = assertOwnedTarget(target.relative);
    if (target.directory) {
      rmSync(destination, { recursive: true, force: false });
      cpSync(target.source, destination, { recursive: true });
    } else {
      copyFileSync(target.source, destination);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  const command = process.argv[2];
  if (command === '--clean') {
    cleanOutput();
  } else if (command === '--export') {
    exportSite();
  } else {
    throw new Error('Expected --clean or --export');
  }
}
```

- [x] **Step 4: Run all unit tests and verify they pass**

```bash
npm --prefix site test
```

Expected: PASS, 9 tests total. No export to the real `docs/` directory occurs in this step.

- [x] **Step 5: Commit the tested export pipeline**

```bash
git add site/tests/export.test.mjs site/scripts/export.mjs
git commit -m "feat(site): add safe static export pipeline"
```

## Task 4: Lock dependencies and verify the production build

**Files:**
- Create: `site/package-lock.json`
- Create: `site/next-env.d.ts` through `next typegen`, not by hand
- Modify: `site/package.json`, `site/next.config.mjs`, `site/tests/config.test.mjs`, `site/tsconfig.json`, and the two site planning documents

- [x] **Step 1: Generate the lockfile without executing dependency scripts**

```bash
npm --prefix site install --ignore-scripts --package-lock-only
```

Expected: `site/package-lock.json` is created and no dependency install script runs.

- [x] **Step 2: Inventory every install-script marker before installation**

```bash
node -e 'const lock=require("./site/package-lock.json"); console.log(JSON.stringify(Object.entries(lock.packages).filter(([,pkg])=>pkg.hasInstallScript).map(([name,pkg])=>({name,hasInstallScript:pkg.hasInstallScript})),null,2))'
```

Expected: the marker list is reviewed. `site/.npmrc` keeps every script blocked. If a later command fails because a script is required, stop and ask for approval after reading that package's script source; do not blanket-approve scripts.

- [x] **Step 3: Install from the lockfile with scripts blocked**

```bash
npm --prefix site ci --ignore-scripts
```

Expected: dependencies install successfully without running dependency scripts.

- [x] **Step 4: Audit the committed dependency graph**

```bash
npm --prefix site audit
```

Expected: no unmitigated reachable critical or high finding. If one exists, stop and triage reachability and fix availability. Do not run `npm audit fix --force`.

- [x] **Step 5: Run lint, type checking, unit tests, and the production build**

```bash
npm --prefix site run lint
npm --prefix site run typecheck
npm --prefix site test
npm --prefix site run build
```

Expected: every command passes. `site/out/index.html` and `site/out/changelog/index.html` exist.

- [x] **Step 6: Commit the lockfile and generated TypeScript declarations**

```bash
git add docs/plans/2026-12-23-nextjs-site-rebuild-design.md docs/plans/2026-12-23-nextjs-site-shell.md site/next.config.mjs site/package.json site/package-lock.json site/next-env.d.ts site/tests/config.test.mjs site/tsconfig.json
git commit -m "chore(site): lock and verify static build"
```

**Verification notes:** ESLint 9.39.5 reported end-of-support, and the operator approved ESLint 10.17.0. The lockfile contains no install-script markers; clean installation and audit succeed with scripts blocked. Install warns that `eslint-plugin-import`, `eslint-plugin-jsx-a11y`, and `eslint-plugin-react` do not declare ESLint 10 peers, and `npm ls` reports those peers as invalid. Lint, typecheck, all 9 tests, and the production build nevertheless pass. The diagnostic is not hidden with overrides or forced peer resolution. The operator explicitly accepted it as a known issue at the Task 4 checkpoint and approved Task 5. A separate RED–GREEN config test pinned `turbopack.root` to the repository root after Next.js warned about ambiguous lockfile root detection; the final build has no root warning.

## Task 5: Prove export and routes in a disposable worktree

**Files:**
- Modify only generated paths in the disposable worktree: `docs/index.html`, `docs/changelog/`, `docs/_next/`
- Keep the primary worktree's current landing page unchanged

- [x] **Step 1: Create a disposable worktree at the tested commit**

```bash
git worktree add --detach /tmp/notchfolk-site-shell-export HEAD
npm --prefix /tmp/notchfolk-site-shell-export/site ci --ignore-scripts
mkdir -p /tmp/notchfolk-site-shell-export/site/out
touch /tmp/notchfolk-site-shell-export/site/out/stale-marker
npm --prefix /tmp/notchfolk-site-shell-export/site run export
test ! -e /tmp/notchfolk-site-shell-export/site/out/stale-marker
```

Expected: build and export pass in the disposable worktree, and the stale marker is removed by the owned output cleanup.

- [x] **Step 2: Verify that export touched only approved paths**

```bash
unexpected=$(git -C /tmp/notchfolk-site-shell-export status --short | awk '{print $2}' | rg -v '^docs/(_next/|changelog/|index\.html$)' || true)
test -z "$unexpected" || { printf '%s\n' "$unexpected"; exit 1; }
```

Expected: no output and exit code 0. Any other path blocks completion.

- [x] **Step 3: Serve the export on loopback only**

```bash
mkdir -p /tmp/notchfolk-site-preview
ln -sfn /tmp/notchfolk-site-shell-export/site/out /tmp/notchfolk-site-preview/notchfolk
python3 -m http.server 8765 --bind 127.0.0.1 --directory /tmp/notchfolk-site-preview >/tmp/notchfolk-site-preview.log 2>&1 &
echo $! > /tmp/notchfolk-site-preview.pid
```

Expected: the server listens only on `127.0.0.1:8765`; no tunnel or public ingress is created.

- [x] **Step 4: Verify both routes and canonical assets in a real browser**

Open `http://127.0.0.1:8765/notchfolk/` and `http://127.0.0.1:8765/notchfolk/changelog/`.

Expected evidence:
- The landing route shows `Notchfolk 1.9.0 for Linux/GNOME.`
- The changelog route contains the root `CHANGELOG.md` content, including the 1.9.0 entry.
- `/notchfolk/_next/static/media/icon.svg` and `/notchfolk/_next/static/media/fonts/InterVariable.ttf` return HTTP 200.
- The browser console has no uncaught errors and the network log has no failed asset request.

- [x] **Step 5: Stop the server and remove only the disposable resources**

```bash
kill "$(cat /tmp/notchfolk-site-preview.pid)" 2>/dev/null || true
unlink /tmp/notchfolk-site-preview/notchfolk
rm -f /tmp/notchfolk-site-preview.pid
git worktree remove --force /tmp/notchfolk-site-shell-export
```

Expected: the loopback server stops and the disposable worktree is removed. The force flag applies only to the disposable worktree created in Step 1, after its generated changes were inspected. Do not remove any primary-worktree file.

- [x] **Step 6: Run final repository checks**

```bash
git status --short
git diff --check
```

Expected: only the intended spec, plan, and `site/` source files are changed in the primary worktree; current generated landing files are untouched.

**Verification notes:** The disposable worktree at `e7b80d4` completed clean install, build, and export. The stale marker was removed. Exactly 33 generated status entries were limited to `docs/index.html`, `docs/changelog/`, and `docs/_next/`; primary generated landing files remained untouched. `/proc` confirmed a single `127.0.0.1:8765` listener, and both routes plus both canonical assets returned HTTP 200. Remote Camofox could not reach the sandbox loopback, so the operator approved a temporary local Playwright 1.66.1 installation. Chromium 161.0.8219.4 ran with `chromiumSandbox: true`; missing shared libraries and fontconfig were resolved only under `/tmp`, without a global install. Both routes passed in Chromium with exact root changelog content, canonical icon/font responses, zero console warnings/errors, zero page errors, zero failed or bad requests, and zero external requests. Screenshots were inspected and were not blank or error pages. The server, failed Camofox tab, disposable worktree, and temporary browser tools were removed; JSON evidence and screenshots remain in `/tmp/notchfolk-site-preview/`.

## Spec coverage self-review

- Package versions, official config, and required commands: Tasks 1 and 4.
- Real routes and canonical release content: Task 2 and Task 5.
- Canonical asset manifest and missing-asset failure: Tasks 2, 3, and 5.
- Export-path allowlist, symlink containment, and Git ownership evidence: Task 3 and Task 5.
- Install-script lockdown and dependency audit: Task 4.
- Loopback-only browser verification and disposable export: Task 5.
- Island behavior, full landing parity, and semantic changelog rendering belong to their separate module plans and are not claimed complete by this plan.
