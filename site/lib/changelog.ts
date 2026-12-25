// Notchfolk's changelog, from lib/changelog.md (a copy of the repository's CHANGELOG.md, see scripts/changelog.mjs), as
// HTML for the Changelog page. Read at build time only.

import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {marked} from 'marked';
import {REPO} from './site';

export type Release = {version: string; date: string; html: string};

/** A sign before each kind of change, as a diff would have it. */
const KINDS: Record<string, string> = {Added: '+', Changed: '~', Fixed: '*', Performance: '^', Removed: '-', Security: '#'};

/** Every release, newest first: its text as it is. */
export function releases(): Release[] {
  const text = readFileSync(join(process.cwd(), 'lib', 'changelog.md'), 'utf8')
    // Its link definitions ([1.8.0]: …) are for the headings on GitHub.
    .replace(/^\[[^\]\n]+\]: \S+$/gm, '')
    // Its pictures and links by their place in the repository: from there.
    .replace(/(src|srcset)="docs\/images\//g, `$1="${REPO}/raw/main/docs/images/`)
    .replace(/\]\(docs\//g, `](${REPO}/blob/main/docs/`);
  // What comes before the first release says what the file is; the page has its own words for that.
  return text.split(/^(?=## \[\d+\.\d+\.\d+\])/m).slice(1).map(part => {
    const [, version, date] = part.match(/^## \[(\d+\.\d+\.\d+)\] - (\S+)/)!;
    const html = marked.parse(part.slice(part.indexOf('\n')), {async: false, gfm: true})
      .replace(/<h([34])>(\w+)<\/h\1>/g, (whole, level, kind) => (KINDS[kind] ? `<h${level} class="kind"><span aria-hidden="true">${KINDS[kind]}</span>${kind}</h${level}>` : whole));
    return {version, date, html};
  });
}
