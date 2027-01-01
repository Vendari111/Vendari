/** @type {import('next').NextConfig} */
const nextConfig = {
  compress: true,
  poweredByHeader: false,
  turbopack: {
    root: process.cwd(),
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '6mb',
    },
    optimizePackageImports: ['lucide-react', 'recharts', 'date-fns', 'framer-motion'],
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: '**.onrender.com' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
    ],
  },
  async headers() {
    const staticAssetHeader = [
      {
        key: 'Cache-Control',
        value: 'public, max-age=86400, stale-while-revalidate=604800',
      },
    ]
    return [
      {
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      { source: '/:path*.png', headers: staticAssetHeader },
      { source: '/:path*.jpg', headers: staticAssetHeader },
      { source: '/:path*.jpeg', headers: staticAssetHeader },
      { source: '/:path*.webp', headers: staticAssetHeader },
      { source: '/:path*.svg', headers: staticAssetHeader },
      { source: '/:path*.ico', headers: staticAssetHeader },
      { source: '/:path*.woff2', headers: staticAssetHeader },
    ]
  },
}

export default nextConfig
