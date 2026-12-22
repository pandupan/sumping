import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/visits/print-data": [
      "./public/media/bps-tasikmalaya.webp",
      "./public/media/berakhlak.webp",
      "./public/media/bangga-melayani-bangsa.webp",
    ],
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
