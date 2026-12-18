import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// Set VITE_BASE_PATH in the GitHub Actions workflow to
// "/<repository-name>/" for a project site.
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",

      manifest: {
        id: "/family-stock-portfolio/",
        name: "Family Stock Portfolio",
        short_name: "Stocks",
        description: "Stock Portfolio Tracker",

        theme_color: "#0f172a",
        background_color: "#0f172a",

        display: "standalone",
        start_url: "/family-stock-portfolio/",
        scope: "/family-stock-portfolio/",

        icons: [
          {
            src: "pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
        ],

        screenshots: [
          {
            src: "pwa-desktop.png",
            sizes: "1280x720",
            type: "image/png",
            form_factor: "wide",
          },
          {
            src: "pwa-mobile.png",
            sizes: "390x844",
            type: "image/png",
            form_factor: "narrow",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webp}"],
      },
    }),
  ],
  base: process.env.VITE_BASE_PATH || "/family-stock-portfolio/",
});
