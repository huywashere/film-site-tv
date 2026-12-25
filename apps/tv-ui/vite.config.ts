import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Oldest TV browser the build supports: Chromium 84 (Samsung 2022 has 85,
 * LG 2022 has 87). index.html shows a "TV too old" screen below it.
 */
export const MIN_TV_CHROME = 84;

/**
 * Chromium before 86 does not know `:focus-visible` and drops every rule that
 * mentions it, focus rings included. On a TV every focus comes from the
 * remote, so `:focus` means the same thing and works everywhere.
 */
export function focusVisibleToFocus(css: string): string {
  return css.replace(/:focus-visible\b/g, ":focus");
}

const tvFocusCompat = (): Plugin => ({
  name: "tv-focus-visible-compat",
  enforce: "pre",
  transform(code, id) {
    if (!/\.css(?:$|\?)/.test(id) || !code.includes(":focus-visible")) return null;
    return { code: focusVisibleToFocus(code), map: null };
  },
});

export default defineConfig({
  base: './',
  plugins: [react(), tvFocusCompat()],
  build: {
    target: "es2019",
    // Lowers newer CSS (e.g. `inset`) for the oldest supported TV browser.
    cssTarget: [`chrome${MIN_TV_CHROME}`],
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
