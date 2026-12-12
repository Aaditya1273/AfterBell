import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Workers has no built-in image optimizer (it needs a paid Images binding); logos are small, serve them as-is.
    unoptimized: true,
    remotePatterns: [{ protocol: "https", hostname: "coin-images.coingecko.com" }, { protocol: "https", hostname: "assets.coingecko.com" }],
  },
};

export default nextConfig;
