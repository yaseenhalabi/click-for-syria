import { useEffect, useState } from 'react';
import { preferenceKeys } from './preferences';
import type { Preferences } from './preferences';
export type { Preferences } from './preferences';

export const pilotSiteUrl = (import.meta.env.VITE_PILOT_SITE_URL as string | undefined)?.replace(/\/$/, '') || 'https://www.clickforsyria.com';
export const feedbackUrl = `${pilotSiteUrl}/#feedback`;
export const defaultPreferences: Preferences = { enabled: true, name: '', hidden: false, minimized: false };

export async function readPreferences(): Promise<Preferences> {
  const stored = await chrome.storage.local.get(Object.values(preferenceKeys));
  const name = stored[preferenceKeys.name];
  return {
    enabled: stored[preferenceKeys.enabled] !== false,
    name: typeof name === 'string' ? name : '',
    hidden: stored[preferenceKeys.hidden] === true,
    minimized: stored[preferenceKeys.minimized] === true,
  };
}

export function usePreferences(initial: Preferences = defaultPreferences) {
  const [preferences, setPreferences] = useState(initial);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    const refresh = () => {
      readPreferences().then(value => {
        if (mounted) setPreferences(value);
      }).catch(() => {
        if (mounted) setError('Settings could not be loaded. Reload this page and try again.');
      });
    };
    const onChanged = (_changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local') refresh();
    };
    chrome.storage.onChanged.addListener(onChanged);
    refresh();
    return () => { mounted = false; chrome.storage.onChanged.removeListener(onChanged); };
  }, []);

  async function updatePreferences(update: Partial<Preferences>) {
    setError('');
    const entries = Object.entries(update).map(([key, value]) => [preferenceKeys[key as keyof Preferences], value]);
    try {
      await chrome.storage.local.set(Object.fromEntries(entries));
      setPreferences(current => ({ ...current, ...update }));
      return true;
    } catch {
      setError('This setting could not be saved. Reload the page and try again.');
      return false;
    }
  }

  return { preferences, updatePreferences, error };
}
