import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Kelime Avı listeleri (data/hunt/*.txt) sunucuda dosyadan okunur: Vercel paketine dahil et
  outputFileTracingIncludes: {
    "/**/*": ["./data/hunt/**/*"],
  },
};

export default nextConfig;
