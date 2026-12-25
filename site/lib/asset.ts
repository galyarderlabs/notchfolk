// A file in public/, under the path the site is served from (the root, unless BASE_PATH says otherwise).

export function asset(path: string) {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${path}`;
}
