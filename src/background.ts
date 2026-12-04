import { campaign } from './shared/campaign';
import { preferenceKeys } from './shared/preferences';

// Carry existing choices into local-only pilot storage when updating from the beta.
chrome.runtime.onInstalled.addListener(async () => {
  const [previous, local] = await Promise.all([
    chrome.storage.sync.get(['userName', 'globalEnabled']),
    chrome.storage.local.get(null),
  ]);
  const update: Record<string, unknown> = {};
  if (local[preferenceKeys.enabled] === undefined) update[preferenceKeys.enabled] = previous.globalEnabled !== false;
  if (local[preferenceKeys.name] === undefined) update[preferenceKeys.name] = typeof previous.userName === 'string' ? previous.userName : '';
  const storedSite = local[`site:${campaign.domains[0]}`];
  const oldSite = storedSite && typeof storedSite === 'object' ? storedSite as Record<string, unknown> : {};
  if (local[preferenceKeys.hidden] === undefined && oldSite?.permanentlyDisabled) update[preferenceKeys.hidden] = true;
  if (local[preferenceKeys.minimized] === undefined && oldSite?.dismissed) update[preferenceKeys.minimized] = true;
  await chrome.storage.local.set(update);
});
