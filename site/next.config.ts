import type {NextConfig} from 'next';

// The path the site is served under: the root of galyarderlabs.github.io/notchfolk, unless a build sets another.
const basePath = process.env.BASE_PATH ?? '';

const nextConfig: NextConfig = {
  output: 'export',
  // Each page a folder with its index.html (out/changelog/index.html), which every static host serves at /changelog/.
  trailingSlash: true,
  basePath,
  env: {NEXT_PUBLIC_BASE_PATH: basePath},
  images: {unoptimized: true},
  reactStrictMode: true,
};

export default nextConfig;
