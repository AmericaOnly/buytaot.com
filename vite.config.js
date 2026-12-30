import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    rollupOptions: {
      input: {
        index: resolve(__dirname, "index.html"),
        wallets: resolve(__dirname, "wallets.html"),
        available: resolve(__dirname, "available.html"),
        giveaways: resolve(__dirname, "giveaways.html"),
        podcast: resolve(__dirname, "podcast.html"),
        tokenization: resolve(__dirname, "tokenization.html"),
        tokenomics: resolve(__dirname, "tokenomics.html"),
        university: resolve(__dirname, "university.html"),
        affiliate: resolve(__dirname, "affiliate.html"),
        referral: resolve(__dirname, "referral.html"),
        ezway: resolve(__dirname, "ezway.html"),
        privacy: resolve(__dirname, "privacy/index.html"),
        terms: resolve(__dirname, "terms/index.html"),
      },
    },
  },
});
