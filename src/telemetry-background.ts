import { createOnboardingSurvey, validateOnboardingSurvey } from './shared/onboarding-survey';
import type { OnboardingSurveyInput } from './shared/onboarding-survey';
import { telemetryEnvironment } from './shared/telemetry-environment';
import schema from './shared/feedback-schema.json';
import { campaigns } from './shared/campaigns';
import { applyDelivery, captureRequest, classifyResponse, createTelemetry, closeDailySummaries, enqueue, enforceAnalyticsPolicy, queueAnalyticsAction, setAnalyticsConsent, prepareBatch, pruneTelemetry, queueFeedback, telemetryStorageKey, uuidV7 } from './shared/capture';
import type { TelemetryState } from './shared/capture';
import type { FeedbackInput, FeedbackResult, TelemetryStatus } from './shared/telemetry-types';
import { dayMs, startTask, taskSnapshot, finishTask } from './shared/measurement';
import { analyticsNoticeVersion } from './shared/telemetry-types';

const host = import.meta.env.VITE_POSTHOG_HOST;
const key = import.meta.env.VITE_POSTHOG_PROJECT_KEY;
const surveyId = import.meta.env.VITE_POSTHOG_SURVEY_ID;
const environment = telemetryEnvironment(import.meta.env.MODE, import.meta.env.VITE_TELEMETRY_ENVIRONMENT);
const configured = environment !== undefined && ['https://us.i.posthog.com', 'https://eu.i.posthog.com'].includes(host) && typeof key === 'string' && key.startsWith('phc_');
const release = chrome.runtime.getManifest().version;
const alarmName = 'pilot-telemetry-delivery';
type Serialize = <T>(work: () => Promise<T>) => Promise<T>;
let serialize: Serialize;
let active: AbortController | undefined;
let flushing: Promise<void> | undefined;
export async function readTelemetry(): Promise<TelemetryState> {
  const saved = (await chrome.storage.local.get(telemetryStorageKey))[telemetryStorageKey] as TelemetryState | undefined;
  const state = saved?.version === 1 ? saved : createTelemetry();
  const before = JSON.stringify(state);
  enforceAnalyticsPolicy(state);
  if (state.task && (!configured || (environment === 'qa' && state.task.environment === 'pilot'))) delete state.task.consentAt;
  closeDailySummaries(state, Date.now());
  pruneTelemetry(state, Date.now());
  if (state.task?.outcome === 'active' && state.task.release !== release) {
    state.task.outcome = 'incomplete'; state.task.revision++;
    const event = taskSnapshot(state, state.task);
    if (event) enqueue(state, event, 'behavior', Date.now());
  }
  if (JSON.stringify(state) !== before) await chrome.storage.local.set({ [telemetryStorageKey]: state });
  return state;
}
export function telemetryStatus(state: TelemetryState): TelemetryStatus {
  return { configured, consent: state.consent, firstRunComplete: state.firstRunComplete,
    onboardingSurvey: state.onboardingSurveyId ? state.feedback[state.onboardingSurveyId] : undefined,
    analyticsReference: state.consent ? state.installId : state.lastAnalyticsReference,
    pendingDays: state.daily?.buckets.length || 0, task: state.task,
    pendingEvents: state.queue.filter(item => item.kind === 'behavior').length,
    pendingFeedback: state.queue.filter(item => item.kind === 'feedback').length,
    lastDelivery: state.lastDelivery, lastDeliveryAt: state.lastDeliveryAt, errorCode: state.errorCode };
}
function properties(campaignId: string | undefined, source: string, eventId: string, qa = false): Record<string, unknown> {
  const campaign = campaigns.find(item => item.id === campaignId);
  return { app: 'click-for-syria', event_id: eventId, extension_version: release, catalog_version: '2026-12-04',
    environment: qa ? 'qa' : environment, source,
    ...(campaign ? { service_id: campaign.id.split('-syria-')[0], campaign_id: campaign.id, campaign_version: campaign.evidenceUpdatedAt } : {}),
    $geoip_disable: true };
}
export function queueBehavior(state: TelemetryState, event: string, errorCode?: unknown, qa = false) {
  if (configured && environment) queueAnalyticsAction(state, event, release, Date.now(), qa ? 'qa' : environment, errorCode);
}
function validateFeedback(input: FeedbackInput) {
  if (input?.feedbackConsent !== true) throw new Error('Review the feedback notice and agree before sending.');
  if (!input || typeof input.submissionId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.submissionId)) throw new Error('Please reopen the feedback form and try again.');
  if (!input.answers || typeof input.answers !== 'object') throw new Error('Add a response before submitting.');
  if (input.campaignId && !campaigns.some(item => item.id === input.campaignId)) throw new Error('Unknown campaign.');
  if (input.source && !schema.sources.includes(input.source)) throw new Error('Unknown feedback source.');
  const allowed = Object.values(schema.questions).map(question => question.id);
  if (!Object.keys(input.answers).length || Object.entries(input.answers).some(([id, value]) => !allowed.includes(id) || typeof value !== 'string' || value.length > schema.maxTextLength)) throw new Error('Please check your feedback answers.');
  const q = schema.questions;
  const rating = input.answers[q.usefulness.id];
  const reason = input.answers[q.reason.id];
  const context = input.answers[q.context.id];
  if (!rating && !reason && !input.answers[q.text.id]?.trim()) throw new Error('Choose a rating, add a reason, or write a short note.');
  if (rating && !['1', '2', '3', '4', '5'].includes(rating)) throw new Error('Choose a rating from 1 to 5.');
  if (reason && !schema.reasons.includes(reason)) throw new Error('Choose a listed reason.');
  if (context && !schema.contexts.includes(context)) throw new Error('Choose a listed testing context.');
  if (input.context && (!schema.contexts.includes(input.context) || (context && context !== input.context))) throw new Error('Please check the testing context.');
}
export async function handleTelemetry(message: Record<string, unknown>, fromPage: boolean) {
  const state = await readTelemetry();
  let result: unknown;
  if (message.operation === 'consent' || message.operation === 'firstRun') {
    if (fromPage) throw new Error('Change usage sharing in extension settings.');
    const enabled = message.operation === 'consent' ? message.enabled === true : message.telemetryConsent === true;
    if (enabled && (!configured || message.noticeVersion !== analyticsNoticeVersion)) throw new Error('Reopen the extension to review the current analytics notice.');
    if (!enabled && state.consent) active?.abort();
    setAnalyticsConsent(state, enabled, Date.now());
    if (message.operation === 'firstRun') {
      state.firstRunComplete = true;
    }
  } else if (message.operation === 'taskStart' || message.operation === 'taskFinish') {
    if (fromPage) throw new Error('Use the optional pilot task in the toolbar.');
    let event;
    if (message.operation === 'taskStart') {
      const task = startTask(state, message.mode as 'independent' | 'guided', release,
        message.qa === true ? 'qa' : environment || 'qa', Date.now());
      if (!configured) delete task.consentAt;
      event = taskSnapshot(state, task);
    } else {
      event = finishTask(state, String(message.taskId), message.reviewed === true,
        message.help as 'none' | 'some' | 'unsure', message.incomplete === true, Date.now());
    }
    if (event && configured) enqueue(state, event, 'behavior', Date.now());
  } else if (message.operation === 'feedbackPrompt') {
    const now = Date.now();
    result = !state.promptLastAt || now - state.promptLastAt >= 7 * 86400000;
    if (result) state.promptLastAt = now;
  } else if (message.operation === 'onboardingSurvey') {
    if (fromPage) throw new Error('Use the survey in the extension welcome guide.');
    const input = message.input as OnboardingSurveyInput;
    validateOnboardingSurvey(input);
    const existing = state.onboardingSurveyId && state.feedback[state.onboardingSurveyId];
    if (existing && existing.submissionId !== input.submissionId && existing.status !== 'error') return existing;
    if (!configured || !environment) return { submissionId: input.submissionId, status: 'error', reason: 'unavailable' } satisfies FeedbackResult;
    const canonical = JSON.stringify(Object.fromEntries(Object.entries(input.answers).sort(([a], [b]) => a.localeCompare(b))));
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
    const fingerprint = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const now = Date.now();
    const event = createOnboardingSurvey(input, release, state.task?.environment === 'qa' ? 'qa' : environment, now);
    result = queueFeedback(state, event, input.submissionId, fingerprint, now);
    if ((result as FeedbackResult).status !== 'error') state.onboardingSurveyId = input.submissionId;
  } else if (message.operation === 'feedback') {
    const input = message.input as FeedbackInput;
    validateFeedback(input);
    const canonical = JSON.stringify({ answers: Object.fromEntries(Object.entries(input.answers).sort(([a], [b]) => a.localeCompare(b))), campaignId: input.campaignId || '', source: input.source || 'campaign', context: input.context || input.answers[schema.questions.context.id] || 'unknown' });
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
    const fingerprint = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const prior = state.feedback[input.submissionId];
    if (prior?.fingerprint && prior.fingerprint !== fingerprint) throw new Error('Your answers changed. Reopen feedback to start a new submission.');
    if (prior && prior.status !== 'error') return prior;
    if (!configured || !surveyId) return { submissionId: input.submissionId, status: 'error', reason: 'unavailable' } satisfies FeedbackResult;
    const now = Date.now();
    const id = prior?.eventId || uuidV7(now);
    const props = properties(input.campaignId, input.source || 'campaign', id, input.answers[schema.questions.context.id] === 'internal-qa' || input.context === 'internal-qa' || state.task?.environment === 'qa');
    Object.assign(props, { feedback_notice_version: '2026-12-08.1', $survey_id: surveyId, $survey_iteration: 0, $survey_submission_id: input.submissionId, $survey_completed: true,
      $survey_questions: Object.values(schema.questions).map(question => ({ id: question.id, question: question.question })) });
    for (const [question, answer] of Object.entries(input.answers)) props[`$survey_response_${question}`] = answer;
    result = queueFeedback(state, { event: 'survey sent', uuid: id, distinct_id: `feedback_${input.submissionId}`, timestamp: new Date(now).toISOString(), options: { process_person_profile: false }, properties: props }, input.submissionId, fingerprint, now);
  } else if (message.operation !== 'status') throw new Error('Unknown operation.');
  if (message.operation !== 'status') await chrome.storage.local.set({ [telemetryStorageKey]: state });
  if (result !== undefined) return result;
  const status = telemetryStatus(state);
  if (fromPage) { delete status.analyticsReference; delete status.task; delete status.onboardingSurvey; }
  return status;
}
async function schedule() {
  const state = await serialize(readTelemetry);
  const nextDay = Math.floor(Date.now() / dayMs) * dayMs + dayMs;
  const due = state.queue.flatMap(item => environment === 'qa' && item.event.properties.environment !== 'qa' ? [item.queuedAt + 7 * dayMs] : [item.nextAttemptAt, item.queuedAt + 7 * dayMs]);
  for (const bucket of state.daily?.buckets || []) due.push(Math.min(bucket.dueAt, nextDay));
  if (!configured || !due.length) { await chrome.alarms.clear(alarmName); return; }
  await chrome.alarms.create(alarmName, { when: Math.max(Date.now() + 1000, Math.min(...due)) });
}
export function flushTelemetry(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    if (!configured) return;
    for (let pass = 0; pass < 10; pass++) {
      const items = await serialize(async () => {
        const state = await readTelemetry();
        const batch = prepareBatch(state, Date.now(), environment);
        if (batch.length) {
          await chrome.storage.local.set({ [telemetryStorageKey]: state });
          active = new AbortController();
          // This alarm survives termination between persisting the batch and finishing fetch.
          await chrome.alarms.create(alarmName, { when: Date.now() + 60000 });
        }
        return batch;
      });
      if (!items.length) break;
      const controller = active!;
      const timeout = setTimeout(() => controller.abort(), 15000);
      let delivery;
      try {
        const response = await fetch(`${host}/i/v1/analytics/events`, { ...captureRequest(items, key, release, Date.now()), signal: controller.signal });
        let body: unknown = null;
        try { body = await response.json(); } catch { /* Status still determines retryability. */ }
        delivery = classifyResponse(items, response.status, body, response.headers.get('Retry-After'), Date.now());
      } catch { delivery = classifyResponse(items, 0, null, null, Date.now()); }
      finally { clearTimeout(timeout); active = undefined; }
      await serialize(async () => {
        const state = await readTelemetry();
        applyDelivery(state, items, delivery, Date.now());
        await chrome.storage.local.set({ [telemetryStorageKey]: state });
      });
    }
  })().finally(async () => { flushing = undefined; await schedule(); });
  return flushing;
}
export function startTelemetry(serial: Serialize) {
  serialize = serial;
  chrome.alarms.onAlarm.addListener(alarm => { if (alarm.name === alarmName) void flushTelemetry().catch(() => undefined); });
  // Re-arm after worker/browser restart; queue and request identity live in storage.
  void schedule().catch(() => undefined);
}
