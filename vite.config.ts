/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // A fixed port: the backend must list this address in CORS_ORIGINS.
  server: { port: 5180, strictPort: true },
  preview: { port: 5180, strictPort: true },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
