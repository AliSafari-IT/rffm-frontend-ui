/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiUrl = process.env.RFFM_API_URL ?? 'http://localhost:8000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // During development, API calls go to a local rffm-backend-api. It only accepts changes from
    // its own address, so the proxy names that address as the origin. Passkeys do not work here.
    proxy: { '/api': { target: apiUrl, headers: { origin: apiUrl } } },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
