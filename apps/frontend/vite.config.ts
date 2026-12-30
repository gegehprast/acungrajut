import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const api = "http://localhost:3001"

// In production nginx does this routing, see nginx.conf.template
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": api,
      "/uploads": api,
      "/ws": { target: api, ws: true },
    },
  },
})
