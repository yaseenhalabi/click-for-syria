import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyDelivery, captureRequest, classifyResponse, createTelemetry, enqueue, prepareBatch, pruneTelemetry, queueLimit, queueTtl, uuidV7 } from '../src/shared/capture.ts';
const now = Date.parse('2026-12-04T12:00:00Z');
function event(name = 'notice_impression') { return { event: name, uuid: uuidV7(now), distinct_id: 'device_test_uuid', timestamp: new Date(now).toISOString(), options: { process_person_profile: false as const }, properties: { $geoip_disable: true, service_id: 'figma', extension_version: '1.3.0', environment: 'qa' } }; }
test('UUIDv7 has timestamp, variant, and independent event/request identity', () => {
  const state = createTelemetry(); const e = event(); enqueue(state, e, 'behavior', now);
  const batch = prepareBatch(state, now);
  assert.match(e.uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(e.uuid, batch[0].requestId);
  assert.equal(parseInt(e.uuid.replaceAll('-', '').slice(0, 12), 16), now);
});
test('network retry survives persisted restart, preserving IDs and increasing attempt', () => {
  let state = createTelemetry(); enqueue(state, event(), 'behavior', now);
  const first = prepareBatch(state, now);
  applyDelivery(state, first, classifyResponse(first, 0, null, null, now), now);
  state = JSON.parse(JSON.stringify(state));
  const retry = prepareBatch(state, now + 120000);
  assert.equal(retry[0].event.uuid, first[0].event.uuid);
  assert.equal(retry[0].requestId, first[0].requestId);
  assert.equal(retry[0].attempt, 2);
  assert.equal(retry[0].createdAt, first[0].createdAt);
});
test('partial acceptance retries only retry events and stores truthful survey receipts', () => {
  const state = createTelemetry();
  for (let i = 0; i < 4; i++) enqueue(state, event('survey sent'), 'feedback', now, `submission-${i}`);
  const batch = prepareBatch(state, now);
  const results = Object.fromEntries(batch.map((item, i) => [item.event.uuid, { result: ['ok', 'warning', 'drop', 'retry'][i] }]));
  applyDelivery(state, batch, classifyResponse(batch, 200, { results }, null, now), now);
  assert.equal(state.queue.length, 1); assert.equal(state.queue[0].event.uuid, batch[3].event.uuid);
  assert.equal(state.feedback['submission-0'].status, 'accepted'); assert.equal(state.feedback['submission-1'].status, 'accepted');
  assert.equal(state.feedback['submission-2'].status, 'error');
});
test('429 respects Retry-After; quota and malformed successful responses do not claim accepted', () => {
  const state = createTelemetry(); enqueue(state, event(), 'behavior', now); const batch = prepareBatch(state, now);
  const throttled = classifyResponse(batch, 429, null, '300', now); applyDelivery(state, batch, throttled, now);
  assert.ok(state.queue[0].nextAttemptAt >= now + 300000);
  for (const [status, body] of [[402, null], [200, {}], [200, { results: {} }]] as const) {
    const delivery = classifyResponse(batch, status, body, null, now); assert.equal(delivery.accepted.length, 0); assert.equal(delivery.failed.length, 1); assert.equal(delivery.retry.length, 0);
  }
});
test('bounded queue prioritizes deliberate feedback and expires content after seven days', () => {
  const state = createTelemetry();
  for (let i = 0; i < queueLimit; i++) enqueue(state, event(), 'behavior', now);
  enqueue(state, event('survey sent'), 'feedback', now, 'feedback');
  assert.equal(state.queue.length, queueLimit); assert.equal(state.queue.at(-1)?.kind, 'feedback');
  pruneTelemetry(state, now + queueTtl + 1);
  assert.equal(state.queue.length, 0); assert.equal(state.feedback.feedback.status, 'error');
  assert.equal(JSON.stringify(state).includes('survey sent'), false);
});
test('opt-out during in-flight delivery cannot resurrect queued behavioral events', () => {
  const state = createTelemetry(); enqueue(state, event(), 'behavior', now); const batch = prepareBatch(state, now);
  state.queue = []; state.consent = false;
  applyDelivery(state, batch, classifyResponse(batch, 0, null, null, now), now);
  assert.equal(state.queue.length, 0); assert.equal(state.consent, false);
});
test('wire request has required v1 headers, no cookies/referrer or invented options', () => {
  const state = createTelemetry(); enqueue(state, event(), 'behavior', now); const batch = prepareBatch(state, now);
  const request = captureRequest(batch, 'phc_public_key', '1.3.0', now);
  const headers = request.headers as Record<string, string>;
  assert.equal(headers.Authorization, 'Bearer phc_public_key'); assert.equal(headers['PostHog-Attempt'], '1');
  assert.equal(request.credentials, 'omit'); assert.equal(request.referrerPolicy, 'no-referrer');
  const body = JSON.parse(request.body as string); assert.deepEqual(body.batch[0].options, { process_person_profile: false });
  assert.equal(body.batch[0].properties.$geoip_disable, true);
  for (const forbidden of ['url', 'name', 'email', '$set', '$session_id', 'api_key']) assert.equal(Object.hasOwn(body.batch[0].properties, forbidden), false);
});
test('explicit feedback retry recovers after rejection with stable event and request IDs', async () => {
  const { queueFeedback } = await import('../src/shared/capture.ts');
  const state = createTelemetry(); const first = event('survey sent');
  queueFeedback(state, first, 'submission', 'same-answers-hash', now);
  const batch = prepareBatch(state, now);
  applyDelivery(state, batch, classifyResponse(batch, 402, null, null, now), now);
  assert.equal(state.feedback.submission.status, 'error'); assert.equal(state.queue.length, 0);
  assert.equal(queueFeedback(state, event('survey sent'), 'submission', 'different-answers', now + 1).reason, 'changed_submission');
  assert.equal(queueFeedback(state, event('survey sent'), 'submission', 'same-answers-hash', now + 2).status, 'queued');
  const retry = prepareBatch(state, now + 2);
  assert.equal(retry[0].event.uuid, first.uuid); assert.equal(retry[0].requestId, batch[0].requestId); assert.equal(retry[0].attempt, 2);
  applyDelivery(state, retry, classifyResponse(retry, 200, {results:{[first.uuid]:{result:'ok'}}}, null, now + 3), now + 3);
  assert.equal(queueFeedback(state, event('survey sent'), 'submission', 'same-answers-hash', now + 4).status, 'accepted'); assert.equal(state.queue.length, 0);
});
test('queue-full feedback can be resubmitted later without changing event identity', async () => {
  const { queueFeedback } = await import('../src/shared/capture.ts');
  const state = createTelemetry(); for(let i=0;i<queueLimit;i++)enqueue(state,event('survey sent'),'feedback',now,`other-${i}`);
  const first = event('survey sent'); assert.equal(queueFeedback(state,first,'waiting','hash',now).reason,'queue_full');
  state.queue.shift(); assert.equal(queueFeedback(state,event('survey sent'),'waiting','hash',now+1).status,'queued');
  assert.equal(state.queue.at(-1)?.event.uuid,first.uuid);
  assert.equal(queueFeedback(state,event('survey sent'),'waiting','hash',now+2).status,'queued'); assert.equal(state.queue.length,queueLimit);
});
