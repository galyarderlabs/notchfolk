import type {MetadataRoute} from 'next';
import {SITE} from '@/lib/site';

// Written once at build time into out/sitemap.xml: the page, and its changelog.
export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {url: SITE, lastModified: new Date(), changeFrequency: 'monthly', priority: 1},
    {url: `${SITE}changelog/`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6},
  ];
}
