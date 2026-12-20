import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/visits{,/**}": [
      "./scripts/print-ticket.mjs",
      "./scripts/ticket-layout.mjs",
      "./scripts/windows-printer.mjs",
      "./node_modules/koffi/**/*",
      "./node_modules/@koromix/koffi-*/**/*",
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
