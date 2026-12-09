import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { crx } from '@crxjs/vite-plugin'
import { telemetryEnvironment } from './src/shared/telemetry-environment'
import { campaigns } from './src/shared/campaigns'
import { createManifest } from './manifest.config'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const environment = telemetryEnvironment(mode, env.VITE_TELEMETRY_ENVIRONMENT);
  if (mode === 'pilot' && environment !== 'pilot') throw new Error('Pilot distribution requires explicit VITE_TELEMETRY_ENVIRONMENT=pilot.');
  return {
    publicDir: 'pilot-public',
    plugins: [
      react(),
      { name: 'release-metadata', generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'campaigns.json', source: JSON.stringify(campaigns, null, 2) + '\n' });
        this.emitFile({ type: 'asset', fileName: 'telemetry-build.json', source: JSON.stringify({ mode, environment: environment || null }) + '\n' });
      } },
      crx({ manifest: createManifest(env.VITE_POSTHOG_HOST) }),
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
  };
})
