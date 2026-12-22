import type { NextConfig } from "next";

/**
 * KINDVA is almost entirely personalised, authenticated content, so we render
 * dynamically per request instead of using Cache Components / PPR.
 * See docs/ARCHITECTURE.md → "Rendering model".
 */
const nextConfig: NextConfig = {
  cacheComponents: false,
  poweredByHeader: false,
  devIndicators: false,
  // Database drivers load native/WASM files at runtime; keep them out of the bundle.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
