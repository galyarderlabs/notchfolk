export const BASE_PATH = '/notchfolk';
export const MEDIA_PATH = `${BASE_PATH}/_next/static/media`;

export function assetPath(name: string) {
  return `${MEDIA_PATH}/${name}`;
}
