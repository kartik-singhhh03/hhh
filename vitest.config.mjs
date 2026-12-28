import { defineConfig } from "vitest/config";

// Separate from vite.config.js, so tests never load the dev API middleware.
export default defineConfig({
  esbuild: { jsx: "automatic" },
  test: {
    environment: "node", // browser tests opt in to jsdom at the top of the file
    include: ["tests/**/*.test.{mjs,jsx}"],
    setupFiles: ["tests/setup.mjs"],
    restoreMocks: true,
  },
});
