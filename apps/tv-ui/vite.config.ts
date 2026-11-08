import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: "es2019",
    cssCodeSplit: true,
    sourcemap: false,
    reportCompressedSize: true,
  },
  server: {
    strictPort: true,
    proxy: { '/api': { target: process.env.TV_API_PROXY_TARGET || 'https://flexphim.top', changeOrigin: true } },
  },
  preview: { proxy: { '/api': { target: process.env.TV_API_PROXY_TARGET || 'https://flexphim.top', changeOrigin: true } } },
});
