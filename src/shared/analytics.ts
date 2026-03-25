// src/shared/analytics.ts

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type AnalyticsAction = 'email_draft_opened' | 'post_generated';

/**
 * Tracks a user action locally (chrome.storage.local counts) and remotely
 * (via background.ts → POST /api/track). Fire-and-forget — never blocks UI.
 */
export const trackAction = (action: AnalyticsAction, site: string): void => {
  void (async () => {
    // Get or validate installId — regenerate if missing or corrupt
    const stored = await chrome.storage.local.get('analytics:installId');
    let installId: string = stored['analytics:installId'] as string | undefined ?? '';
    if (!installId || !UUID_REGEX.test(installId)) {
      installId = crypto.randomUUID();
      await chrome.storage.local.set({ 'analytics:installId': installId });
    }

    // Update local counts
    const countKey = action === 'email_draft_opened'
      ? 'analytics:emailsSent'
      : 'analytics:postsGenerated';

    const countsStored = await chrome.storage.local.get([countKey, 'analytics:byCompany']);
    const currentCount = (countsStored[countKey] as number) ?? 0;
    const byCompany = (countsStored['analytics:byCompany'] as Record<string, number>) ?? {};

    await chrome.storage.local.set({
      [countKey]: currentCount + 1,
      'analytics:byCompany': {
        ...byCompany,
        [site]: (byCompany[site] ?? 0) + 1,
      },
    });

    // Delegate HTTP request to background.ts (avoids MV3 host_permissions restriction)
    chrome.runtime.sendMessage({
      type: 'TRACK_ACTION',
      action,
      site,
      installId,
    });
  })();
};
