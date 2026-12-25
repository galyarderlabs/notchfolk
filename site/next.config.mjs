import path from 'node:path';
import { fileURLToPath } from 'node:url';

const siteRoot = path.dirname(fileURLToPath(import.meta.url));
const nextConfig = {
  output: 'export',
  basePath: '/notchfolk',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  turbopack: {
    root: path.resolve(siteRoot, '..'),
  },
};

export default nextConfig;
