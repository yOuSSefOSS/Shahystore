import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Chat apps read the link preview tags from <head> without running JavaScript, and
  // Next's built-in bot list misses some of them (Telegram, for one), so never stream tags.
  htmlLimitedBots: /.*/,
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.public.blob.vercel-storage.com",
      },
    ],
  },
};

export default nextConfig;
