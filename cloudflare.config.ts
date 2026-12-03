import { defineConfig } from "cf/config";

// Deploy the site's files with: cf deploy ./dist
export default defineConfig({
  worker: {
    name: "lottopick",
    compatibilityDate: "2026-12-03",
    domains: ["lottopick.dayrvia.com"],
  },
});
