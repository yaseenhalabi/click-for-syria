import { defineManifest } from '@crxjs/vite-plugin';
import packageJson from './package.json';
import { campaign } from './src/shared/campaign';

const sitePatterns = campaign.domains.map(domain => `https://*.${domain}/*`);

export default defineManifest({
  manifest_version: 3,
  name: 'Click for Syria',
  description: 'Understand one access campaign for Syria, review the evidence, and prepare an email you choose to send.',
  version: packageJson.version,
  version_name: `${packageJson.version} pilot`,
  icons: { '128': 'icon.png' },
  action: { default_popup: 'index.html', default_title: 'Click for Syria settings', default_icon: 'icon.png' },
  background: { service_worker: 'src/background.ts', type: 'module' },
  content_scripts: [{ js: ['src/content.tsx'], matches: sitePatterns }],
  host_permissions: sitePatterns,
  permissions: ['storage'],
});
