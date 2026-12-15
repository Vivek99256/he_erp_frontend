/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Lets a second build (tests) use its own output folder without touching a running dev server's .next.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  experimental: { optimizePackageImports: ['lucide-react', 'recharts', 'framer-motion'] },
};
export default nextConfig;
