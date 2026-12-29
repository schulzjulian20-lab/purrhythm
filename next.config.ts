import type { NextConfig } from "next";

const staticExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  // AGENTS.md pflegen wir selbst, `next dev` soll nichts hineinschreiben
  agentRules: false,
  experimental: { agentUpgrade: false },
  basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? "",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  ...(staticExport
    ? { output: "export", images: { unoptimized: true } }
    : {
        async headers() {
          return [
            {
              // Service Worker darf nie lange gecacht werden, sonst kommen Updates nicht an
              source: "/sw.js",
              headers: [
                { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
                { key: "Content-Type", value: "application/javascript; charset=utf-8" },
              ],
            },
          ];
        },
      }),
};

export default nextConfig;
