// The visitor's system, from the browser, to offer Notchfolk's download for it. Imported by client components only.

import {useEffect, useState} from 'react';

/** Linux (and whether it says it is Fedora, which takes the .rpm), Windows, or another system Notchfolk has no build for. */
export type Platform = {os: 'linux' | 'windows' | 'other'; fedora: boolean};

const UNKNOWN: Platform = {os: 'other', fedora: false};

function detect(): Platform {
  const agent = navigator.userAgent;
  const hint = (navigator as Navigator & {userAgentData?: {platform?: string}}).userAgentData?.platform ?? '';
  if (/Windows/i.test(hint) || /Windows NT/.test(agent))
    return {os: 'windows', fedora: false};
  // Android and ChromeOS say Linux too, and Notchfolk runs on neither.
  if (/Android|CrOS/i.test(agent) || /Android|Chrome OS/i.test(hint))
    return UNKNOWN;
  if (/Linux/i.test(hint) || /Linux|X11/.test(agent))
    return {os: 'linux', fedora: /Fedora/i.test(agent)};
  return UNKNOWN;
}

/** The visitor's system: unknown on the server and in the first paint, then the browser's. */
export function usePlatform(): Platform {
  const [platform, setPlatform] = useState(UNKNOWN);
  useEffect(() => setPlatform(detect()), []);
  return platform;
}
