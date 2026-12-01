
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ["192.168.56.1"],

  experimental: {
    agentFeedback: true,
    // Los paneles (MainAdmin, MainSeller, MainClient) se muestran hasta que
    // RoleGuard lee la sesión del navegador, así que en el servidor ninguna de
    // sus páginas se renderiza y Next las reporta como "dropped from rendering".
    // Con 'manual-warning' solo se validan las páginas que exportan `instant`.
    instantInsights: {
      validationLevel: "manual-warning",
    },
  },
  cacheComponents: true,
  partialPrefetching: true,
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
