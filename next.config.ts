import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["pg", "esbuild", "firebase-admin"],
  outputFileTracingIncludes: {
    "/api/**/*": ["./src/lib/db/migrations/**/*"],
  },
};

export default nextConfig;
