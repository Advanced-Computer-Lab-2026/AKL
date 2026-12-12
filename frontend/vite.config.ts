import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    allowedHosts: [".trycloudflare.com"], // lets friends open the dev server through a tunnel
    proxy: {
      "/api": "http://localhost:5050",
      "/socket.io": { target: "http://localhost:5050", ws: true },
    },
  },
})
