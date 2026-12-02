import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = dirname(fileURLToPath(import.meta.url))

/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: {
    root: projectRoot,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    localPatterns: [
      { pathname: '/_next/static/media/**' },
      { pathname: '/brand/**', search: '' },
      { pathname: '/products/**', search: '' },
      { pathname: '/training/**', search: '' },
      { pathname: '/anhsancaulongicon.png', search: '' },
    ],
  },
}

export default nextConfig
