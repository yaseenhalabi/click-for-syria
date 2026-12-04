import { defineManifest } from '@crxjs/vite-plugin';
import packageJson from './package.json';
import { campaigns } from './src/shared/campaigns';

const sitePatterns = [...new Set(campaigns.flatMap(campaign => campaign.domains.map(domain => `https://*.${domain}/*`)))];

export default defineManifest({
  manifest_version: 3,
  name: 'Click for Syria',
  description: 'Review current service-specific access reports for Syria and choose an informed action.',
  version: packageJson.version,
  version_name: `${packageJson.version} pilot`,
  icons: { '128': 'icon.png' },
  action: { default_popup: 'index.html', default_title: 'Click for Syria settings', default_icon: 'icon.png' },
  background: { service_worker: 'src/background.ts', type: 'module' },
  content_scripts: [{ js: ['src/content.tsx'], matches: sitePatterns }],
  host_permissions: [...sitePatterns, 'https://us.i.posthog.com/*', 'https://eu.i.posthog.com/*'],
  permissions: ['storage', 'alarms'],
});
