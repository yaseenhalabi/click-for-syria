import type { CountsByRelease, EventCounts, EventName, MeasurementExport, NoticeDecision, PilotSettings, PilotSnapshot, ServiceSettings } from './engine-types.ts';

import { readNoticeSettings, noticeOptions, defaultNotices } from './notice-settings.ts';

const dayMs = 24 * 60 * 60 * 1000;
export const noticePolicy = { serviceCooldownMs: defaultNotices.repeatHours * 3600000, globalGapMs: defaultNotices.gapMinutes * 60000, globalDailyLimit: defaultNotices.dailyLimit };
export const engineStorageKey = 'pilot:v2:state';
export interface EngineState {
  schemaVersion: 2;
  settings: PilotSettings;
  services: Record<string, ServiceSettings>;
  frequency: { reservations: number[]; lastByCampaign: Record<string, number>; dismissedUntil: Record<string, number> };
  measurement: { enabledSince: string | null; startedAt: string; updatedAt: string; days: Record<string, CountsByRelease> };
  pendingOpen: Record<string, number>;
  documents: Record<string, { at: number; campaignId: string; visit?: boolean; impression?: boolean; funnel?: number; direct?: boolean; decision?: NoticeDecision }>;
}

export function calendarDay(now: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function emptyMeasurement(now: number, enabled: boolean): EngineState['measurement'] {
  const day = calendarDay(now);
  return { enabledSince: enabled ? day : null, startedAt: day, updatedAt: day, days: enabled ? { [day]: {} } : {} };
}
export function createState(now: number): EngineState {
  return { schemaVersion: 2, settings: { enabled: true, name: '', measurementEnabled: false }, services: {}, frequency: { reservations: [], lastByCampaign: {}, dismissedUntil: {} }, measurement: emptyMeasurement(now, false), pendingOpen: {}, documents: {} };
}
export function serviceSettings(state: EngineState, id: string): ServiceSettings {
  return state.services[id] || { hidden: false, minimized: false };
}
export function isServiceHidden(service: ServiceSettings | undefined, now: number): boolean {
  return service?.hidden === true || (service?.hiddenUntil || 0) > now;
}
export function snoozeCampaign(state: EngineState, id: string, now: number): void {
  state.services[id] = { ...serviceSettings(state, id), hidden: false, hiddenUntil: now + dayMs };
}
export function pruneState(state: EngineState, now: number): void {
  state.documents ||= {};
  for (const service of Object.values(state.services)) if (service.hiddenUntil !== undefined && service.hiddenUntil <= now) delete service.hiddenUntil;
  for (const [key, document] of Object.entries(state.documents)) if (document.at < now - dayMs) delete state.documents[key];
  state.frequency.reservations = state.frequency.reservations.filter(time => time > now - dayMs && time <= now);
  for (const [id, last] of Object.entries(state.frequency.lastByCampaign)) if (now - last >= Math.max(...noticeOptions.repeatHours) * 3600000) delete state.frequency.lastByCampaign[id];
  for (const [id, expires] of Object.entries(state.frequency.dismissedUntil)) if (expires <= now) delete state.frequency.dismissedUntil[id];
  const oldestDay = calendarDay(now - 29 * dayMs);
  for (const day of Object.keys(state.measurement.days)) if (day < oldestDay) delete state.measurement.days[day];
  for (const [id, expires] of Object.entries(state.pendingOpen)) if (expires < now) delete state.pendingOpen[id];
}
function aggregate(days: EngineState['measurement']['days']): CountsByRelease {
  const result: CountsByRelease = {};
  for (const releases of Object.values(days)) {
    for (const [release, campaigns] of Object.entries(releases)) {
      const byCampaign = result[release] ||= {};
      for (const [id, counts] of Object.entries(campaigns)) {
        const accumulated = byCampaign[id] ||= {};
        for (const [event, count] of Object.entries(counts)) accumulated[event as EventName] = (accumulated[event as EventName] || 0) + (count || 0);
      }
    }
  }
  return result;
}
export function measurementExport(state: EngineState, now: number): MeasurementExport {
  pruneState(state, now);
  return { schemaVersion: 1, timeZone: 'America/Chicago', ...state.measurement, measuredDays: Object.keys(state.measurement.days).sort(), counts: aggregate(state.measurement.days) };
}
export function snapshot(state: EngineState, now: number): PilotSnapshot {
  return { settings: { ...state.settings }, services: structuredClone(state.services), measurement: measurementExport(state, now) };
}
export function recordEvent(state: EngineState, campaignId: string, event: EventName, release: string, now: number): void {
  if (!state.settings.measurementEnabled) return;
  if (['page_closed', 'company_hidden', 'company_snoozed'].includes(event) && state.settings.measurementContract !== 2) return;
  pruneState(state, now);
  const repeats: Partial<Record<EventName, EventName>> = { eligible_visit: 'repeat_visits', notice_impression: 'repeat_impressions', campaign_opened: 'repeat_engagements' };
  const repeat = repeats[event];
  const previous = repeat && Object.values(aggregate(state.measurement.days)).some(campaigns => (campaigns[campaignId]?.[event] || 0) > 0);
  const day = calendarDay(now);
  const byRelease = state.measurement.days[day] ||= {};
  const byCampaign = byRelease[release] ||= {};
  const counts: EventCounts = byCampaign[campaignId] ||= {};
  counts[event] = (counts[event] || 0) + 1;
  if (repeat && previous) counts[repeat] = (counts[repeat] || 0) + 1;
  state.measurement.updatedAt = day;
}
export function decideNotice(state: EngineState, campaignId: string, now: number): NoticeDecision {
  pruneState(state, now);
  if (!state.settings.enabled) return { show: false, explicit: false, reason: 'disabled' };
  if (isServiceHidden(serviceSettings(state, campaignId), now)) return { show: false, explicit: false, reason: 'hidden' };
  if ((state.pendingOpen[campaignId] || 0) > now) {
    delete state.pendingOpen[campaignId];
    return { show: true, explicit: true };
  }
  const settings = readNoticeSettings(state.settings.notices);
  if ((state.frequency.dismissedUntil[campaignId] || 0) > now || (state.frequency.lastByCampaign[campaignId] !== undefined && now - state.frequency.lastByCampaign[campaignId] < settings.repeatHours * 3600000)) {
    return { show: false, explicit: false, reason: 'cooldown' };
  }
  const recent = state.frequency.reservations;
  if ((settings.dailyLimit > 0 && recent.length >= settings.dailyLimit) || (recent.length && now - Math.max(...recent) < settings.gapMinutes * 60000)) {
    return { show: false, explicit: false, reason: 'global_limit' };
  }
  // Reserve before replying so concurrent tabs cannot all claim the same attention slot.
  // The client records an impression separately, only after visible DOM is rendered.
  state.frequency.reservations.push(now);
  state.frequency.lastByCampaign[campaignId] = now;
  return { show: true, explicit: false };
}
export function dismissCampaign(state: EngineState, id: string, now: number): void {
  state.services[id] = { ...serviceSettings(state, id), minimized: true };
  state.frequency.dismissedUntil[id] = now + readNoticeSettings(state.settings.notices).repeatHours * 3600000;
}

// Document keys and attribution stay local. A toolbar action never advances this funnel.
export function recordEncounter(state: EngineState, key: string, id: string, event: EventName, release: string, now: number, toolbar: boolean) {
  if (!state.settings.measurementEnabled || state.settings.measurementContract !== 2) return;
  const stage = event === 'campaign_opened' ? 2 : event === 'email_previewed' ? 3 :
    ['draft_launch_requested', 'message_copied', 'report_opened', 'report_link_copied'].includes(event) ? 4 : 0;
  if (toolbar) {
    const name = stage === 2 ? 'toolbar_details' : stage === 3 ? 'toolbar_preview' : stage === 4 ? 'toolbar_action' : undefined;
    if (name) recordEvent(state, id, name, release, now);
    return;
  }
  const document = state.documents[key];
  if (!document) return;
  if (event === 'notice_impression') document.funnel = 1;
  else if (['report_opened', 'report_link_copied'].includes(event) && document.funnel === 2) {
    document.funnel = 4;
    recordEvent(state, id, 'notice_funnel_report_action', release, now);
  }
  else if (stage && document.funnel === stage - 1) {
    document.funnel = stage;
    recordEvent(state, id, stage === 2 ? 'notice_funnel_details' : stage === 3 ? 'notice_funnel_preview' : 'notice_funnel_action', release, now);
  }
}
