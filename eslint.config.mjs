import eslint from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  // platforms/*/build and out: Samsung / LG packages made from the built app.
  { ignores: ["**/dist/**", "**/coverage/**", "platforms/*/build/**", "platforms/*/out/**"] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{js,mjs}"],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.node },
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
    },
  },
  {
    files: ["scripts/scrape-cno.mjs"],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    // These adapters parse untyped third-party movie API payloads.
    files: ["apps/tv-ui/src/data/direct-movie-provider.ts", "apps/tv-ui/src/data/tmdb-service.ts"],
    rules: { "@typescript-eslint/no-explicit-any": "off" },
  },
);
