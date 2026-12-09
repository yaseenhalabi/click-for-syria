import type { EventName, PilotSettings, PilotSnapshot, ServiceSettings, NoticeDecision } from './engine-types';
export type { EventName, PilotSettings, PilotSnapshot, ServiceSettings, MeasurementExport, EventCounts, CountsByRelease } from './engine-types';

async function request<T>(operation: string, values: Record<string, unknown> = {}): Promise<T> {
  const response = await chrome.runtime.sendMessage({ type: 'PILOT_ENGINE', operation, ...values });
  if (!response?.ok) throw new Error(response?.error || 'Click for Syria could not save this change. Try again.');
  return response.result as T;
}

export const openPrivacyNotice = () => request<void>('openPrivacy');
export const getPilotSnapshot = () => request<PilotSnapshot>('snapshot');
export const updatePilotSettings = (update: Partial<PilotSettings>) => request<PilotSnapshot>('settings', { update });
export const updateServiceSettings = (campaignId: string, update: Partial<ServiceSettings>) => request<PilotSnapshot>('service', { campaignId, update });
export const restoreService = (campaignId: string) => request<PilotSnapshot>('restore', { campaignId });
export const snoozeService = (campaignId: string) => request<PilotSnapshot>('snooze', { campaignId });
export const openCampaign = (campaignId: string) => request<void>('open', { campaignId });
export const exportMeasurement = async () => JSON.stringify((await getPilotSnapshot()).measurement, null, 2);
export const resetMeasurement = () => request<PilotSnapshot>('reset');
export const trackLocalEvent = (campaignId: string, event: EventName, errorCode?: import('./telemetry-types').ProductErrorCode, taskId?: string) => request<void>('event', { campaignId, event, errorCode, taskId });
export const registerVisit = (campaignId: string) => request<PilotSnapshot>('visit', { campaignId });
export const requestNotice = (campaignId: string) => request<NoticeDecision>('notice', { campaignId });
export const dismissNotice = (campaignId: string) => request<PilotSnapshot>('dismiss', { campaignId });

export { getTelemetryStatus, setTelemetryConsent, completeFirstRun, submitFeedback, claimFeedbackPrompt } from './telemetry';
export type { TelemetryStatus, FeedbackInput, FeedbackResult } from './telemetry-types';
