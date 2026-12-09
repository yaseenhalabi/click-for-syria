import { validEnvironment } from './telemetry-environment.ts';
import { analyticsNoticeVersion } from './telemetry-types.ts';
import type { CaptureEvent, TelemetryState } from './capture.ts';

export const measurementSchema = 3;
export const summaryDelayMs = 5 * 60 * 1000;
export const dayMs = 86400000;
export const summaryCounters = ['campaign_opened', 'email_previewed', 'draft_launch_requested', 'message_copy_requested', 'message_copied', 'report_opened', 'report_link_copy_requested', 'report_link_copied', 'failure_clipboard_unavailable', 'failure_draft_blocked'] as const;
export type SummaryCounter = typeof summaryCounters[number];
export type Environment = 'pilot' | 'qa';
export interface DailyBucket { dueAt: number; day: string; release: string; environment: Environment; counts: Partial<Record<SummaryCounter, number>>; capped: boolean }
export interface DailyMeasurement { buckets: DailyBucket[]; closedBefore: string }
export interface PilotTask {
  id: string; attempt: number; mode: 'independent' | 'guided'; release: string; environment: Environment;
  day: string; startedAt: number; revision: number; consentAt?: string;
  details: boolean; preview: boolean; action: boolean; reviewed: boolean;
  help: 'unknown' | 'none' | 'some' | 'unsure'; outcome: 'active' | 'finished' | 'incomplete';
}
export const utcDay = (now: number) => new Date(now).toISOString().slice(0, 10);
export const validConsent = (state: TelemetryState) => state.consent && state.consentVersion === analyticsNoticeVersion && Boolean(state.installId && state.consentAt);
const base = (state: TelemetryState, release: string, environment: Environment, day: string) => ({
  app: 'click-for-syria', extension_version: release, measurement_schema: measurementSchema, consent_version: analyticsNoticeVersion,
  consent_at: state.consentAt!, observation_date: day, environment, $geoip_disable: true,
});
function event(state: TelemetryState, name: string, day: string, properties: Record<string, unknown>): CaptureEvent {
  return { event: name, uuid: crypto.randomUUID(), distinct_id: state.installId!, timestamp: `${day}T00:00:00.000Z`, options: { process_person_profile: false }, properties };
}
export function countAction(state: TelemetryState, name: string, release: string, environment: Environment, now: number, errorCode?: unknown) {
  if (!validConsent(state) || !validEnvironment(environment)) return;
  const counter = name === 'product_error' && ['clipboard_unavailable', 'draft_blocked'].includes(String(errorCode)) ? `failure_${errorCode}` : name;
  if (!summaryCounters.includes(counter as SummaryCounter)) return;
  const daily = state.daily ||= { buckets: [], closedBefore: '' };
  const day = utcDay(now);
  if (day < daily.closedBefore) return; // Never reopen a sealed day after clock rollback.
  let bucket = daily.buckets.find(item => item.day === day && item.release === release && item.environment === environment);
  if (!bucket) {
    if (daily.buckets.length >= 32) return;
    bucket = { dueAt: now + summaryDelayMs, day, release, environment, counts: {}, capped: false };
    daily.buckets.push(bucket);
  }
  const value = bucket.counts[counter as SummaryCounter] || 0;
  if (value >= 100000) bucket.capped = true;
  else bucket.counts[counter as SummaryCounter] = value + 1;
}
export function sealSummaries(state: TelemetryState, now: number): CaptureEvent[] {
  if (!validConsent(state) || !state.daily) return [];
  const day = utcDay(now);
  const oldest = utcDay(now - 6 * dayMs);
  const due = (item: DailyBucket) => item.day < day || item.dueAt <= now;
  const closed = state.daily.buckets.filter(item => due(item) && item.day >= oldest);
  state.daily.buckets = state.daily.buckets.filter(item => !due(item) && item.day >= oldest);
  if (day > state.daily.closedBefore) state.daily.closedBefore = day;
  return closed.map(bucket => event(state, 'action_summary', bucket.day, {
    ...base(state, bucket.release, bucket.environment, bucket.day), capped: bucket.capped,
    ...Object.fromEntries(summaryCounters.map(key => [`count_${key}`, bucket.counts[key] || 0])),
  }));
}
export function taskSnapshot(state: TelemetryState, task: PilotTask): CaptureEvent | undefined {
  if (!validConsent(state) || task.consentAt !== state.consentAt) return;
  return event(state, 'pilot_task', task.day, {
    ...base(state, task.release, task.environment, task.day), task_id: task.id, task_definition: 'prepare-action-1',
    attempt: task.attempt, mode: task.mode, revision: task.revision, details: task.details, preview: task.preview,
    action: task.action, reviewed: task.reviewed, help: task.help, outcome: task.outcome,
  });
}
export function startTask(state: TelemetryState, mode: PilotTask['mode'], release: string, environment: Environment, now: number): PilotTask {
  if (!['independent', 'guided'].includes(mode)) throw new Error('Choose a task mode.');
  if (state.task?.outcome === 'active' && now - state.task.startedAt < dayMs) throw new Error('Finish or end the current task first.');
  // This ordinal describes starts recorded under this consent, not lifetime attempts.
  const ordinal = environment === 'qa' ? 'taskAttemptsQa' : 'taskAttempts';
  const attempt = validConsent(state) ? (state[ordinal] || 0) + 1 : 0;
  if (validConsent(state)) state[ordinal] = attempt;
  return state.task = { id: crypto.randomUUID(), attempt, mode, release, environment, day: utcDay(now), startedAt: now,
    revision: 0, consentAt: validConsent(state) ? state.consentAt : undefined,
    details: false, preview: false, action: false, reviewed: false, help: 'unknown', outcome: 'active' };
}
export function taskStep(state: TelemetryState, id: string, step: string, now: number): CaptureEvent | undefined {
  const task = state.task;
  if (!task || task.id !== id || task.outcome !== 'active' || now - task.startedAt >= dayMs) throw new Error('This task ended. Start a new attempt.');
  if (step === 'campaign_opened') task.details = true;
  else if (step === 'email_previewed') task.preview = task.details;
  else if (['draft_launch_requested', 'message_copied'].includes(step)) task.action ||= task.preview;
  else if (['report_opened', 'report_link_copied'].includes(step)) task.action ||= task.details;
  else return;
  task.revision++;
  return taskSnapshot(state, task);
}
export function finishTask(state: TelemetryState, id: string, reviewed: boolean, help: PilotTask['help'], incomplete: boolean, now: number): CaptureEvent | undefined {
  const task = state.task;
  if (!task || task.id !== id || task.outcome !== 'active' || now - task.startedAt >= dayMs) throw new Error('This task ended. Start a new attempt.');
  if (!['none', 'some', 'unsure', 'unknown'].includes(help)) throw new Error('Choose a listed help response.');
  if (!incomplete && help === 'unknown') throw new Error('Tell us whether help was needed, or end the task incomplete.');
  Object.assign(task, { reviewed: reviewed === true, help, outcome: incomplete ? 'incomplete' : 'finished', revision: task.revision + 1 });
  return taskSnapshot(state, task);
}
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const commonKeys = ['app', 'extension_version', 'measurement_schema', 'consent_version', 'consent_at', 'observation_date', 'environment', '$geoip_disable'];
const taskKeys = ['task_id', 'task_definition', 'attempt', 'mode', 'revision', 'details', 'preview', 'action', 'reviewed', 'help', 'outcome'];
export function validBehavior(event: CaptureEvent, state: TelemetryState): boolean {
  const p = event.properties;
  if (!p || typeof event.uuid !== 'string' || !uuidPattern.test(event.uuid) || !validConsent(state) || event.distinct_id !== state.installId || event.options?.process_person_profile !== false ||
    p.measurement_schema !== measurementSchema || p.consent_version !== analyticsNoticeVersion || p.consent_at !== state.consentAt ||
    typeof p.extension_version !== 'string' || !/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(p.extension_version) ||
    (p.app !== undefined && p.app !== 'click-for-syria') || p.$geoip_disable !== true || !validEnvironment(p.environment) ||
    typeof p.observation_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.observation_date) ||
    event.timestamp !== `${p.observation_date}T00:00:00.000Z` ||
    Object.keys(event).some(key => !['event', 'uuid', 'distinct_id', 'timestamp', 'options', 'properties'].includes(key)) ||
    Object.keys(event.options).some(key => key !== 'process_person_profile')) return false;
  const integer = (value: unknown, min: number, max: number) => typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
  if (event.event === 'action_summary') return typeof p.capped === 'boolean' &&
    Object.keys(p).every(key => [...commonKeys, 'capped', ...summaryCounters.map(key => `count_${key}`)].includes(key)) &&
    summaryCounters.every(key => integer(p[`count_${key}`], 0, 100000));
  if (event.event === 'pilot_task') return Object.keys(p).every(key => [...commonKeys, ...taskKeys].includes(key)) &&
    typeof p.task_id === 'string' && uuidPattern.test(p.task_id) && p.task_definition === 'prepare-action-1' &&
    integer(p.attempt, 1, 1000000) && integer(p.revision, 0, 100000) && ['independent', 'guided'].includes(String(p.mode)) &&
    ['details', 'preview', 'action', 'reviewed'].every(key => typeof p[key] === 'boolean') &&
    ['unknown', 'none', 'some', 'unsure'].includes(String(p.help)) && ['active', 'finished', 'incomplete'].includes(String(p.outcome));
  return false;
}
