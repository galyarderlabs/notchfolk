// Check the actual staged or served files rather than trusting a green deploy.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

const [root, version] = process.argv.slice(2);
if (!root || !/^\d+\.\d+\.\d+$/.test(version ?? ''))
  throw new Error('usage: verify-pages.mjs <directory-or-site-url> <version>');

const remote = root.startsWith('https://');
const tag = `v${version}`;
const repo = 'https://github.com/galyarderlabs/notchfolk';
const download = `${repo}/releases/download/${tag}/`;
const expected = {
  deb: `${download}notchfolk_${version}_amd64.deb`,
  rpm: `${download}notchfolk-${version}-1.x86_64.rpm`,
  tarball: `${download}notchfolk-${version}-x86_64-linux.tar.gz`,
};

async function read(path) {
  if (!remote) return readFile(join(root, path), 'utf8');
  const url = new URL(path, root.endsWith('/') ? root : root + '/');
  url.searchParams.set('verify-release', `${version}-${Date.now()}`);
  const res = await fetch(url, {
    cache: 'no-store', headers: {'Cache-Control': 'no-cache'}, signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.text();
}

function requireMatch(condition, message) {
  if (!condition) throw new Error(message);
}

async function verify() {
  const [json, home, changelog] = await Promise.all([
    read('release.json'), read(remote ? '' : 'index.html'),
    read(remote ? 'changelog/' : 'changelog/index.html'),
  ]);
  const release = JSON.parse(json);
  requireMatch(release.version === version && release.tag === tag &&
    release.linux?.version === version && release.linux?.tag === tag,
    `release.json: expected ${tag}, got ${release.tag}`);
  for (const [format, url] of Object.entries(expected))
    requireMatch(release.linux[format] === url, `release.json: wrong ${format} URL`);
  requireMatch(home.includes(`href="${expected.deb}"`) &&
    home.includes(`href="${repo}/releases/tag/${tag}"`) &&
    home.includes(`"softwareVersion":"${version}"`), 'homepage: stale download/release link');
  requireMatch(changelog.includes(`id="${tag}"`), 'changelog: missing published release');
  console.log(`Pages verified: ${tag}, all three package URLs, homepage and changelog`);
}

for (let attempt = 1; ; attempt++) {
  try {
    await verify();
    break;
  } catch (error) {
    if (!remote || attempt === 12) throw error;
    console.warn(`Pages is not current yet (${attempt}/12): ${error.message}`);
    await sleep(10000);
  }
}
