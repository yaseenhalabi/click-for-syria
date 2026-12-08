import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { crx } from '@crxjs/vite-plugin'
import { createManifest } from './manifest.config'

export default defineConfig(({ mode }) => ({
  publicDir: 'pilot-public',
  plugins: [
    react(),
    crx({ manifest: createManifest(loadEnv(mode, process.cwd()).VITE_POSTHOG_HOST) }),
  ],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    cors: true,
    headers: {
      'Access-Control-Allow-Origin': '*',
    },
  },
}))
