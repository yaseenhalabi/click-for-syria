import { campaigns } from './campaigns.ts';
export function findCampaignForHostname(hostname: string) {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return campaigns.find(campaign => campaign.domains.some(domain => host === domain || host.endsWith(`.${domain}`)));
}
