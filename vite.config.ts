import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

const apiTarget = process.env.VITE_API_TARGET || "http://localhost:8080";

export default defineConfig(({ command }) => ({
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: false,
  base: command === "build" ? "/spa/" : "/",
  plugins: [react(), tailwindcss()],
  build: {
    outDir: path.resolve(import.meta.dirname, "public/spa"),
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      "/api": { target: apiTarget, changeOrigin: false },
      "/assets": { target: apiTarget, changeOrigin: false },
    },
  },
}));
