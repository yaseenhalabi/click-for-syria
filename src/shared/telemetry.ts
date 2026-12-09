import { analyticsNoticeVersion } from './telemetry-types';
import type { FeedbackInput, FeedbackResult, TelemetryStatus } from './telemetry-types';
export type { FeedbackInput, FeedbackResult, TelemetryStatus } from './telemetry-types';
async function request<T>(operation: string, values: Record<string, unknown> = {}): Promise<T> {
  const response = await chrome.runtime.sendMessage({ type: 'PILOT_TELEMETRY', operation, ...values });
  if (!response?.ok) throw new Error(response?.error || 'This change could not be saved. Try again.');
  return response.result as T;
}
export const getTelemetryStatus = () => request<TelemetryStatus>('status');
export const setTelemetryConsent = (enabled: boolean) => request<TelemetryStatus>('consent', { enabled, noticeVersion: analyticsNoticeVersion });
export const completeFirstRun = (options: { telemetryConsent: boolean }) => request<TelemetryStatus>('firstRun', { ...options, noticeVersion: analyticsNoticeVersion });
export const submitFeedback = (input: FeedbackInput) => request<FeedbackResult>('feedback', { input });
export const claimFeedbackPrompt = () => request<boolean>('feedbackPrompt');

export const startPilotTask = (mode: 'independent' | 'guided', qa: boolean) => request<TelemetryStatus>('taskStart', { mode, qa });
export const finishPilotTask = (taskId: string, reviewed: boolean, help: 'unknown' | 'none' | 'some' | 'unsure', incomplete: boolean) => request<TelemetryStatus>('taskFinish', { taskId, reviewed, help, incomplete });

export const submitOnboardingSurvey = (input: import('./onboarding-survey').OnboardingSurveyInput) => request<FeedbackResult>('onboardingSurvey', { input });
