import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["pg", "esbuild", "firebase-admin"],
};

export default nextConfig;
