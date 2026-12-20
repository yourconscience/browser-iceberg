import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { fileURLToPath } from "node:url";

export default defineConfig({
  base: "./",
  plugins: [svelte()],
  resolve: {
    alias: {
      $lib: fileURLToPath(new URL("./src/lib", import.meta.url)),
      $sim: fileURLToPath(new URL("./src/sim", import.meta.url)),
      $berg: fileURLToPath(new URL("./src/berg", import.meta.url)),
    },
  },
  server: { host: "127.0.0.1" },
  build: { target: "es2022", assetsInlineLimit: 0 },
});
