/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "recharts",
      "framer-motion",
      "date-fns",
    ],
  },
  async rewrites() {
    return [
      {
        source: "/backend-proxy/:path*",
        destination: `${process.env.BACKEND_INTERNAL_URL || "http://localhost:5000"}/:path*`,
      },
    ];
  },
};

export default nextConfig;
