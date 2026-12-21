import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 3600,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "mznackmicywttnghijfc.supabase.co",
        pathname: "/storage/v1/object/public/listing-images/**",
      },
    ],
  },
};

export default nextConfig;
