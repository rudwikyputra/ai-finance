import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
  // In production, Nginx will proxy API calls
  // For dev, we use NEXT_PUBLIC_API_URL env var
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:3001/api/:path*',
      },
    ];
  },
};

export default nextConfig;
