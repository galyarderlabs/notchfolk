// Writes Notchfolk's own CHANGELOG.md, as it is on GitHub's main branch, to lib/changelog.md, which the Changelog
// page shows whole. Run before every build. Offline, or with GitHub not answering, the copy already there stays.
// NOTCHFOLK_CHANGELOG=<path> takes that file instead, to preview a version not released yet.
import {readFile, writeFile} from 'node:fs/promises';

const RAW = 'https://raw.githubusercontent.com/galyarderlabs/notchfolk/main/CHANGELOG.md';
const OUT = new URL('../lib/changelog.md', import.meta.url);

try {
  if (process.env.NOTCHFOLK_CHANGELOG) {
    await writeFile(OUT, await readFile(process.env.NOTCHFOLK_CHANGELOG, 'utf8'));
    console.log(`changelog: from ${process.env.NOTCHFOLK_CHANGELOG}`);
    process.exit(0);
  }
  const response = await fetch(RAW, {headers: {'User-Agent': 'notchfolk-site-build'}, signal: AbortSignal.timeout(15000)});
  if (!response.ok)
    throw new Error(`GitHub answered ${response.status}`);
  const text = await response.text();
  if (!/^## \[\d+\.\d+\.\d+\]/m.test(text))
    throw new Error('no release in what came back');
  await writeFile(OUT, text);
  console.log(`changelog: ${text.match(/^## \[\d+\.\d+\.\d+\]/gm).length} releases`);
} catch (e) {
  console.warn(`changelog: kept the copy in lib/changelog.md (${e.message})`);
}
