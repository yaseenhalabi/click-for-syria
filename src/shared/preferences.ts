import { campaign } from './campaign';

export const preferenceKeys = {
  enabled: 'pilot:enabled',
  name: 'pilot:name',
  hidden: `pilot:${campaign.id}:hidden`,
  minimized: `pilot:${campaign.id}:minimized`,
};

export interface Preferences {
  enabled: boolean;
  name: string;
  hidden: boolean;
  minimized: boolean;
}

