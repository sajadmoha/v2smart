import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    host: true,
    allowedHosts: ['watching-nails-locations-reel.trycloudflare.com'],
    proxy: {
      '/api': {
        target: 'http://localhost:3009',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:3009',
        ws: true,
      },
    }
  }
})

