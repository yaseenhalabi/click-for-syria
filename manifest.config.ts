import { defineManifest } from '@crxjs/vite-plugin';
import packageJson from './package.json';
import { campaigns } from './src/shared/campaigns';

const sitePatterns = [...new Set(campaigns.flatMap(campaign => campaign.domains.map(domain => `https://*.${domain}/*`)))];

export function createManifest(analyticsHost?: string) {
  const permittedHosts = ['https://us.i.posthog.com', 'https://eu.i.posthog.com'];
  if (analyticsHost && !permittedHosts.includes(analyticsHost)) throw new Error('Unsupported PostHog host.');
  return defineManifest({
    manifest_version: 3,
    name: 'Click for Syria BETA',
    description: 'THIS EXTENSION IS FOR BETA TESTING. Review reported access issues in Syria and draft an email to a supported service.',
    version: packageJson.version,
    version_name: `${packageJson.version} pilot`,
    icons: { '128': 'icon.png' },
    action: { default_popup: 'index.html', default_title: 'Click for Syria', default_icon: 'icon.png' },
    background: { service_worker: 'src/background.ts', type: 'module' },
    content_scripts: [{ js: ['src/content.tsx'], matches: sitePatterns }],
    host_permissions: analyticsHost ? [...sitePatterns, `${analyticsHost}/*`] : sitePatterns,
    permissions: ['storage', 'alarms'],
  });
}
