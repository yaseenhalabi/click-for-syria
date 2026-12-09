import type { NoticeSettings } from "./notice-settings.ts";
export interface PilotSettings { notices?: NoticeSettings; enabled: boolean; name: string; measurementContract?: 2; measurementEnabled: boolean }
export interface ServiceSettings { hidden: boolean; minimized: boolean; hiddenUntil?: number }
export const eventNames = [
  'eligible_visit', 'notice_impression', 'campaign_opened', 'email_previewed',
  'draft_launch_requested', 'message_copy_requested', 'message_copied', 'report_opened', 'report_link_copy_requested', 'report_link_copied',
  'installation_recorded', 'first_run_completed', 'evidence_opened', 'notice_minimized', 'service_muted', 'service_restored', 'notices_enabled', 'notices_disabled', 'product_error',
  'page_closed', 'company_hidden', 'company_snoozed', 'notice_funnel_details', 'notice_funnel_preview', 'notice_funnel_action', 'notice_funnel_report_action', 'toolbar_details', 'toolbar_preview', 'toolbar_action',
  'dismissed', 'feedback_opened', 'repeat_visits', 'repeat_impressions', 'repeat_engagements',
  'suppressed_disabled', 'suppressed_hidden', 'suppressed_cooldown', 'suppressed_global_limit', 'suppressed_inactive',
] as const;
export type EventName = typeof eventNames[number];
export type EventCounts = Partial<Record<EventName, number>>;
export type CountsByRelease = Record<string, Record<string, EventCounts>>;
export interface MeasurementExport {
  schemaVersion: 1;
  timeZone: 'America/Chicago';
  enabledSince: string | null;
  startedAt: string;
  updatedAt: string;
  measuredDays: string[];
  counts: CountsByRelease;
  days: Record<string, CountsByRelease>;
}
export interface PilotSnapshot {
  settings: PilotSettings;
  services: Record<string, ServiceSettings>;
  measurement: MeasurementExport;
}
export interface NoticeDecision { show: boolean; explicit: boolean; reason?: 'disabled' | 'hidden' | 'cooldown' | 'global_limit' | 'inactive' }
