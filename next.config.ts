import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Include 2x and 3x versions of the 88px project thumbnails.
    imageSizes: [32, 48, 64, 96, 128, 176, 256, 264, 384],
  },
  experimental: {
    typedEnv: true,
  },
};

export default nextConfig;
