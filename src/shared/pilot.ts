import { useEffect, useState } from 'react';
import { campaigns } from './campaigns';
import { dismissNotice, getPilotSnapshot, updatePilotSettings, updateServiceSettings } from './engine';
import { engineStorageKey } from './policy';

export const pilotSiteUrl = (import.meta.env.VITE_PILOT_SITE_URL as string | undefined)?.replace(/\/$/, '') || 'https://www.clickforsyria.com';
export const feedbackUrl = `${pilotSiteUrl}/#feedback`;
export interface Preferences { enabled: boolean; name: string; hidden: boolean; minimized: boolean; measurementEnabled: boolean }
export const defaultPreferences: Preferences = { enabled: true, name: '', hidden: false, minimized: false, measurementEnabled: false };

export async function readPreferences(campaignId: string = campaigns[0].id): Promise<Preferences> {
  const state = await getPilotSnapshot();
  return { ...state.settings, ...(state.services[campaignId] || { hidden: false, minimized: false }) };
}

export function usePreferences(initial: Preferences = defaultPreferences, campaignId: string = campaigns[0].id) {
  const [preferences, setPreferences] = useState(initial);
  const [error, setError] = useState('');
  useEffect(() => {
    let mounted = true;
    const refresh = () => {
      readPreferences(campaignId).then(value => {
        if (mounted) setPreferences(value);
      }).catch(() => {
        if (mounted) setError('Settings could not be loaded. Reload this page and try again.');
      });
    };
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes[engineStorageKey]) refresh();
    };
    chrome.storage.onChanged.addListener(onChanged);
    refresh();
    return () => { mounted = false; chrome.storage.onChanged.removeListener(onChanged); };
  }, [campaignId]);

  async function updatePreferences(update: Partial<Preferences>) {
    setError('');
    try {
      if (update.enabled !== undefined || update.name !== undefined || update.measurementEnabled !== undefined) {
        await updatePilotSettings({ enabled: update.enabled, name: update.name, measurementEnabled: update.measurementEnabled });
      }
      if (update.minimized === true) await dismissNotice(campaignId);
      else if (update.minimized !== undefined || update.hidden !== undefined) await updateServiceSettings(campaignId, { minimized: update.minimized, hidden: update.hidden });
      setPreferences(await readPreferences(campaignId));
      return true;
    } catch {
      setError('This setting could not be saved. Reload the page and try again.');
      return false;
    }
  }
  return { preferences, updatePreferences, error };
}
