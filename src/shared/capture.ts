import { onboardingSurveyEvent, validOnboardingSurvey } from './onboarding-survey.ts';
import { validEnvironment } from './telemetry-environment.ts';
import { countAction, sealSummaries, validBehavior, dayMs } from './measurement.ts';
import type { DailyMeasurement, PilotTask, Environment } from './measurement.ts';
import { analyticsNoticeVersion } from './telemetry-types.ts';
import type { FeedbackResult, TelemetryStatus } from './telemetry-types.ts';
export const telemetryStorageKey = 'pilot:v3:telemetry';
export const queueLimit = 200;
export const queueTtl = 7 * 86400000;
export interface CaptureEvent {
  event: string; uuid: string; distinct_id: string; timestamp: string;
  options: { process_person_profile: false };
  properties: Record<string, unknown>;
}
export interface QueuedEvent {
  event: CaptureEvent; kind: 'behavior' | 'feedback'; submissionId?: string;
  queuedAt: number; requestId?: string; createdAt?: string; attempt: number; nextAttemptAt: number;
}
export interface FeedbackReceipt extends FeedbackResult {
  at: number; fingerprint?: string; eventId?: string; eventTimestamp?: string;
  requestId?: string; createdAt?: string; attempt?: number; environment?: Environment;
}
export interface TelemetryState {
  version: 1; consent: boolean; firstRunComplete: boolean; installId?: string;
  consentVersion?: string; consentAt?: string; lastAnalyticsReference?: string;
  queue: QueuedEvent[]; feedback: Record<string, FeedbackReceipt>;
  lastDelivery: TelemetryStatus['lastDelivery']; lastDeliveryAt?: string; errorCode?: string;
  promptLastAt?: number; onboardingSurveyId?: string;
  daily?: DailyMeasurement; task?: PilotTask; taskAttempts?: number; taskAttemptsQa?: number;
}
export function createTelemetry(): TelemetryState { return { version: 1, consent: false, firstRunComplete: false, queue: [], feedback: {}, lastDelivery: 'never' }; }
export function uuidV7(now = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let time = now;
  for (let i = 5; i >= 0; i--) { bytes[i] = time % 256; time = Math.floor(time / 256); }
  bytes[6] = (bytes[6] & 15) | 0x70;
  bytes[8] = (bytes[8] & 63) | 0x80;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function setAnalyticsConsent(state: TelemetryState, enabled: boolean, now: number) {
  if (enabled && state.consent && state.consentVersion === analyticsNoticeVersion && state.installId && state.consentAt) return;
  state.queue = state.queue.filter(item => item.kind === 'feedback');
  delete state.daily;
  delete state.taskAttempts;
  delete state.taskAttemptsQa;
  if (state.task) delete state.task.consentAt;
  state.consent = enabled;
  state.consentVersion = analyticsNoticeVersion;
  if (enabled) {
    delete state.lastAnalyticsReference;
    state.installId = crypto.randomUUID();
    state.consentAt = new Date(now).toISOString();
  } else {
    if (state.installId) state.lastAnalyticsReference = state.installId;
    delete state.installId;
    delete state.consentAt;
  }
}

export function queueAnalyticsAction(state: TelemetryState, event: string, release: string, now: number, environment: Environment = 'qa', errorCode?: unknown) {
  countAction(state, event, release, environment, now, errorCode);
}
export function closeDailySummaries(state: TelemetryState, now: number) {
  for (const event of sealSummaries(state, now)) {
    // Late offline delivery must not extend retention beyond the observation day.
    const observed = Math.min(now, Date.parse(event.timestamp) + dayMs);
    enqueue(state, event, 'behavior', now);
    const queued = state.queue.find(item => item.event.uuid === event.uuid);
    if (queued) queued.queuedAt = observed;
  }
}

// Older versions consented to different collection and may have site-attributed requests pending retry.
export function enforceAnalyticsPolicy(state: TelemetryState) {
  if (state.consentVersion !== analyticsNoticeVersion || (state.consent && (!state.installId || !state.consentAt))) {
    if (state.consent) state.firstRunComplete = false;
    setAnalyticsConsent(state, false, Date.now());
  }
  state.queue = state.queue.filter(item => {
    if (item.kind === 'feedback') {
      const valid = (item.event.event === 'survey sent' || (item.event.event === onboardingSurveyEvent && validOnboardingSurvey(item.event) && item.event.properties.submission_id === item.submissionId)) && Boolean(item.submissionId) &&
        validEnvironment(item.event.properties.environment) && item.event.properties.app === 'click-for-syria';
      if (item.submissionId && state.feedback[item.submissionId]) {
        const receipt = state.feedback[item.submissionId];
        if (valid) receipt.environment ??= item.event.properties.environment as Environment;
        else Object.assign(receipt, {status:'error', reason:'invalid_metadata'});
      }
      return valid;
    }
    return validBehavior(item.event, state);
  });
}

export function pruneTelemetry(state: TelemetryState, now: number) {
  if (state.task && now - state.task.startedAt >= dayMs) delete state.task;
  state.queue = state.queue.filter(item => {
    if (item.queuedAt > now - queueTtl) return true;
    if (item.submissionId) state.feedback[item.submissionId] = { ...state.feedback[item.submissionId], submissionId: item.submissionId, status: 'error', reason: 'expired', at: now };
    return false;
  });
  for (const [id, receipt] of Object.entries(state.feedback)) if (receipt.at < now - 30 * 86400000) delete state.feedback[id];
  if (state.onboardingSurveyId && !state.feedback[state.onboardingSurveyId]) delete state.onboardingSurveyId;
}
export function enqueue(state: TelemetryState, event: CaptureEvent, kind: QueuedEvent['kind'], now: number, submissionId?: string): boolean {
  pruneTelemetry(state, now);
  if (state.queue.length >= queueLimit) {
    const behavior = state.queue.findIndex(item => item.kind === 'behavior');
    if (behavior < 0) return false;
    state.queue.splice(behavior, 1);
  }
  state.queue.push({ event, kind, submissionId, queuedAt: now, attempt: 0, nextAttemptAt: now });
  return true;
}
// An explicit retry reuses the event identity; answer text remains only in the bounded queue.
export function queueFeedback(state: TelemetryState, event: CaptureEvent, submissionId: string, fingerprint: string, now: number): FeedbackResult {
  const prior = state.feedback[submissionId];
  if (prior?.fingerprint && prior.fingerprint !== fingerprint) return { submissionId, status: 'error', reason: 'changed_submission' };
  if (prior && prior.status !== 'error') return prior;
  if (prior && !prior.eventId && !['queue_full', 'unavailable'].includes(prior.reason || '')) return { submissionId, status: 'error', reason: 'retry_requires_new_submission' };
  // A retry is the same submission, including its original classification.
  if (prior?.eventId && !validEnvironment(prior.environment)) return { submissionId, status: 'error', reason: 'retry_requires_new_submission' };
  if (prior?.environment) event.properties.environment = prior.environment;
  if (!validEnvironment(event.properties.environment) || event.properties.app !== 'click-for-syria') return {submissionId, status:'error', reason:'invalid_metadata'};
  event.uuid = prior?.eventId || event.uuid;
  event.timestamp = prior?.eventTimestamp || event.timestamp;
  event.properties.event_id = event.uuid;
  const queued = enqueue(state, event, 'feedback', now, submissionId);
  if (queued && prior?.requestId) Object.assign(state.queue[state.queue.length - 1], { requestId: prior.requestId, createdAt: prior.createdAt, attempt: prior.attempt || 0 });
  const receipt: FeedbackReceipt = { ...prior, submissionId, status: queued ? 'queued' : 'error', reason: queued ? undefined : 'queue_full', at: now, fingerprint, environment: event.properties.environment as Environment, eventId: event.uuid, eventTimestamp: event.timestamp };
  state.feedback[submissionId] = receipt;
  return receipt;
}
export function prepareBatch(state: TelemetryState, now: number, environment?: Environment): QueuedEvent[] {
  enforceAnalyticsPolicy(state);
  closeDailySummaries(state, now);
  enforceAnalyticsPolicy(state);
  pruneTelemetry(state, now);
  const eligible = state.queue.filter(item => environment !== 'qa' || item.event.properties.environment === 'qa');
  const first = eligible.find(item => item.nextAttemptAt <= now);
  if (!first) return [];
  const items = first.requestId ? eligible.filter(item => item.kind === first.kind && item.requestId === first.requestId && item.nextAttemptAt <= now) : eligible.filter(item => item.kind === first.kind && !item.requestId && item.nextAttemptAt <= now).slice(0, 20);
  const requestId = first.requestId || uuidV7(now);
  for (const item of items) {
    item.requestId = requestId;
    item.createdAt ||= new Date(now).toISOString();
    item.attempt++;
    if (item.submissionId && state.feedback[item.submissionId]) Object.assign(state.feedback[item.submissionId], { requestId: item.requestId, createdAt: item.createdAt, attempt: item.attempt });
    // A worker termination during fetch retries this same request after its lease.
    item.nextAttemptAt = now + 60000;
  }
  return structuredClone(items);
}
export function captureRequest(items: QueuedEvent[], key: string, release: string, now: number): RequestInit {
  return {
    method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json',
      'PostHog-Sdk-Info': `click-for-syria/${release}`, 'PostHog-Request-Id': items[0].requestId!,
      'PostHog-Attempt': String(items[0].attempt), 'PostHog-Request-Timestamp': new Date(now).toISOString() },
    body: JSON.stringify({ created_at: items[0].createdAt, batch: items.map(item => item.event) }),
  };
}
export interface Delivery { accepted: string[]; retry: string[]; failed: string[]; reason?: string; retryAfterMs: number }
export function classifyResponse(items: QueuedEvent[], status: number, body: unknown, retryAfter: string | null, now: number): Delivery {
  const ids = items.map(item => item.event.uuid);
  const result: Delivery = { accepted: [], retry: [], failed: [], retryAfterMs: 0 };
  const seconds = Number(retryAfter);
  if (retryAfter) result.retryAfterMs = Number.isFinite(seconds) ? Math.max(0, seconds * 1000) : Math.max(0, Date.parse(retryAfter) - now) || 0;
  if ([0, 404, 408, 429, 500, 502, 503, 504].includes(status)) { result.retry = ids; result.reason = status ? `http_${status}` : 'network'; return result; }
  const results = body && typeof body === 'object' && 'results' in body ? (body as { results: unknown }).results : null;
  if (status !== 200 || !results || typeof results !== 'object') { result.failed = ids; result.reason = status === 200 ? 'invalid_response' : `http_${status}`; return result; }
  for (const id of ids) {
    const entry = (results as Record<string, { result?: string }>)[id];
    if (!entry || typeof entry.result !== 'string') { result.failed.push(id); result.reason = 'missing_result'; }
    else if (entry.result === 'retry') result.retry.push(id);
    else if (entry.result === 'drop') { result.failed.push(id); result.reason = 'event_rejected'; }
    else result.accepted.push(id); // Unknown results are final/stored in the v1 contract.
  }
  return result;
}
export function applyDelivery(state: TelemetryState, items: QueuedEvent[], delivery: Delivery, now: number) {
  const final = new Set([...delivery.accepted, ...delivery.failed]);
  for (const item of items) {
    const current = state.queue.find(queued => queued.event.uuid === item.event.uuid);
    if (!current) continue; // Consent may have cleared it while the request was in flight.
    if (delivery.retry.includes(item.event.uuid)) current.nextAttemptAt = now + Math.max(delivery.retryAfterMs, Math.min(6 * 3600000, 30000 * 2 ** Math.min(item.attempt - 1, 10)) * (1 + Math.random() * .25));
    if (item.submissionId && final.has(item.event.uuid)) state.feedback[item.submissionId] = { ...state.feedback[item.submissionId], eventId: item.event.uuid, eventTimestamp: item.event.timestamp, submissionId: item.submissionId, status: delivery.accepted.includes(item.event.uuid) ? 'accepted' : 'error', reason: delivery.failed.includes(item.event.uuid) ? delivery.reason : undefined, at: now };
  }
  state.queue = state.queue.filter(item => !final.has(item.event.uuid));
  state.lastDelivery = delivery.failed.length ? 'error' : delivery.retry.length ? 'retrying' : 'accepted';
  state.lastDeliveryAt = new Date(now).toISOString();
  state.errorCode = delivery.reason;
}
