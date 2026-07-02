/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: { ignoreDuringBuilds: true },
  // Produces a self-contained .next/standalone output (server + only the
  // node_modules it actually needs) so the Docker runner stage can ship a
  // much smaller image instead of the whole node_modules tree.
  output: 'standalone',
  images: {
    // Serve resized WebP/AVIF thumbnails (via next/image) instead of shipping
    // the full-size originals — keeps image-heavy grids (admin Media) smooth.
    formats: ['image/avif', 'image/webp'],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
  },
};

module.exports = nextConfig;
