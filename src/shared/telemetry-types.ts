export type TelemetrySource = 'popup' | 'campaign' | 'dismiss' | 'usefulness' | 'website';
export type FeedbackContext = 'natural' | 'guided' | 'internal-qa' | 'unknown';
export interface FeedbackInput { submissionId: string; campaignId?: string; answers: Record<string, string>; source?: TelemetrySource; context?: FeedbackContext }
export interface FeedbackResult { submissionId: string; status: 'accepted' | 'queued' | 'error'; reason?: string }
export interface TelemetryStatus {
  configured: boolean; consent: boolean; firstRunComplete: boolean;
  pendingEvents: number; pendingFeedback: number;
  lastDelivery: 'never' | 'accepted' | 'retrying' | 'error';
  lastDeliveryAt?: string; errorCode?: string;
}
export const errorCodes = ['clipboard_unavailable', 'draft_blocked', 'settings_failed', 'notice_failed', 'feedback_failed'] as const;
export type ProductErrorCode = typeof errorCodes[number];
