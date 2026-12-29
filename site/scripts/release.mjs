// Writes Notchfolk's newest Linux release to lib/release.json (read by lib/site.ts) and public/release.json
// (served with the site, so its workflow can tell when a newer release is out). Notchfolk is Linux/GNOME only.
// With it goes the star count, for the page to show until the visitor's
// browser has asked GitHub itself. Run before every build. Offline, or with GitHub not answering, what is already in
// lib/release.json stays. NOTCHFOLK_RELEASE_STRICT=1 fails instead of publishing stale or incomplete data.
import {readFile, writeFile} from 'node:fs/promises';

const strict = process.env.NOTCHFOLK_RELEASE_STRICT === '1';
const REPO = 'galyarderlabs/notchfolk';
const API = `https://api.github.com/repos/${REPO}`;
const LIB = new URL('../lib/release.json', import.meta.url);
const PUBLIC = new URL('../public/release.json', import.meta.url);

/** "2026-11-18T10:00:00Z" → "18 Nov 2026", as the page shows dates. */
const day = iso => new Date(iso).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});

/** Each system's files, by the names Notchfolk's release workflow gives them; the first is the one that must be there. */
const FILES = {
  linux: v => ({tarball: `notchfolk-${v}-x86_64-linux.tar.gz`, deb: `notchfolk_${v}_amd64.deb`, rpm: `notchfolk-${v}-1.x86_64.rpm`}),
};

/** `system`'s files of the release `tag` as download links: those among `names` (every one, for a preview). */
function files(system, version, tag, names) {
  const out = {};
  for (const [key, name] of Object.entries(FILES[system](version))) {
    if (!names || names.includes(name))
      out[key] = `https://github.com/${REPO}/releases/download/${tag}/${name}`;
  }
  return out;
}

const headers = {Accept: 'application/vnd.github+json', 'User-Agent': 'notchfolk-site-build'};
if (process.env.GITHUB_TOKEN)
  headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function ask(url) {
  const response = await fetch(url, {headers, signal: AbortSignal.timeout(15000)});
  if (!response.ok)
    throw new Error(`GitHub answered ${response.status}`);
  return response.json();
}

const kept = JSON.parse(await readFile(LIB, 'utf8'));
let release;
try {
  // NOTCHFOLK_RELEASE=<version> shows that version, dated today: to preview a release not out yet.
  if (process.env.NOTCHFOLK_RELEASE) {
    if (strict)
      throw new Error('cannot preview an unpublished release in strict mode');
    const version = process.env.NOTCHFOLK_RELEASE.replace(/^v/, '');
    const tag = `v${version}`;
    const date = day(new Date().toISOString());
    release = {version, date, tag,
      linux: {version, date, tag, ...files('linux', version, tag)}};
    throw null;
  }
  const releases = await ask(`${API}/releases?per_page=30`);
  // Out, with a version tag, as Notchfolk's own update check takes them; GitHub lists the newest first.
  const out = (Array.isArray(releases) ? releases : []).filter(r =>
    !r.draft && !r.prerelease && /^v\d+\.\d+\.\d+$/.test(r.tag_name ?? ''));
  const newest = system => {
    for (const r of out) {
      const version = r.tag_name.replace(/^v/, '');
      const names = (r.assets ?? []).map(a => a.name);
      if (names.includes(Object.values(FILES[system](version))[0]))
        return {version, date: day(r.published_at), tag: r.tag_name, ...files(system, version, r.tag_name, names)};
    }
    return null;
  };
  const linux = newest('linux');
  if (!linux)
    throw new Error('no release with Notchfolk\'s files among the newest');
  if (strict && (linux.tag !== out[0]?.tag_name ||
      !Object.keys(FILES.linux(linux.version)).every(key => linux[key])))
    throw new Error('newest stable release does not have all three Linux packages');
  release = {version: linux.version, date: linux.date, tag: linux.tag, linux};
} catch (e) {
  if (!release) {
    if (strict)
      throw e;
    release = kept;
    console.warn(`release: kept ${release.version} (${e.message})`);
  }
}
release.stars = await ask(API).then(repo => repo.stargazers_count, () => kept.stars);

const text = `${JSON.stringify(release, null, 2)}\n`;
await writeFile(LIB, text);
await writeFile(PUBLIC, text);
console.log(`release: Notchfolk ${release.version}, ${release.date} (Linux ${release.linux?.version ?? 'none'})`);
