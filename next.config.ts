import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  // Cache Components désactivé : presque toutes les pages dépendent de l'utilisateur connecté,
  // le rendu dynamique classique est plus simple et plus sûr ici (voir docs/DECISIONS.md).
  cacheComponents: false,
  // Le PDF du guide n'est pas dans « public » : la route de téléchargement doit l'emporter avec elle.
  outputFileTracingIncludes: {
    "/guide/telecharger/[token]": ["./content/guide-premiere-ligne.pdf"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
