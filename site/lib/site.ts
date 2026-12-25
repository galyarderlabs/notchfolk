// Where Notchfolk lives, and the release the page talks about. Plain values, safe for server and client alike.

import latest from './release.json';

export const REPO = 'https://github.com/galyarderlabs/notchfolk';
/** Installs or updates Notchfolk on Linux, in one line. */
export const INSTALL = 'curl -fsSL https://raw.githubusercontent.com/galyarderlabs/notchfolk/main/get.sh | bash';
/** Where people can buy Notchfolk's maker a coffee. */
export const SUPPORT = 'https://github.com/sponsors/galyarderlabs';
/** The page's own address, for link previews and search engines. */
export const SITE = 'https://galyarderlabs.github.io/notchfolk/';

/** One system's newest release and its files' download links (only those the release has). */
export type SystemRelease = {version: string; date: string; tag: string; tarball?: string; deb?: string; rpm?: string; setup?: string};

const release = latest as {stars: number; version: string; date: string; tag: string; linux: SystemRelease | null};

/** How many stars Notchfolk had on GitHub when the site was built. */
export const STARS = release.stars;

/** The newest release, as on GitHub: lib/release.json is written by scripts/release.mjs before every build. The
 * page's version is the newer of the two systems'; each system's download is its own newest (none yet: null). */
export const RELEASE = {
  version: release.version,
  date: release.date,
  href: `${REPO}/releases/tag/${release.tag}`,
  /** The release's page, with every file. */
  download: `${REPO}/releases/tag/${release.tag}`,
  linux: release.linux,
  /** The Changelog page here: every version's changes, the repository's CHANGELOG.md whole. */
  changelog: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/changelog/`,
};
