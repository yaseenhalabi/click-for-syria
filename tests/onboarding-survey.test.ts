import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOnboardingSurvey, validateOnboardingSurvey, validOnboardingSurvey, onboardingSurveyNotice } from '../src/shared/onboarding-survey.ts';
import { createTelemetry, queueFeedback, prepareBatch, applyDelivery, classifyResponse, setAnalyticsConsent, enforceAnalyticsPolicy, pruneTelemetry, queueTtl } from '../src/shared/capture.ts';
const now = Date.parse('2026-12-08T12:00:00Z');
const input = () => ({ submissionId: crypto.randomUUID(), surveyConsent: true as const, noticeVersion: onboardingSurveyNotice, answers: { interest: 'Somewhat interested', prior_action: 'No, but I had considered it', barrier: 'Time or effort' } });

test('survey requires explicit separate consent and only the three enumerated answers', () => {
  for (const changes of [{ surveyConsent: false }, { noticeVersion: 'old' }, { answers: {} }, { answers: { email: 'private@example.com' } }, { answers: { interest: 'arbitrary text' } }, { location: 'private' }]) {
    assert.throws(() => validateOnboardingSurvey({ ...input(), ...changes } as never));
  }
  validateOnboardingSurvey({ ...input(), answers: { interest: 'Prefer not to say' } });
});
test('survey queue preserves a separate identity, validates at delivery, and does not enable analytics', () => {
  const state = createTelemetry(); const answer = input();
  const event = createOnboardingSurvey(answer, '1.5.3', 'pilot', now);
  assert.ok(validOnboardingSurvey(event));
  queueFeedback(state, event, answer.submissionId, 'fingerprint', now);
  assert.equal(state.consent, false); assert.equal(state.installId, undefined);
  assert.equal(prepareBatch(state, now).length, 1);
  const leaked = ['url', 'company', 'install_id', 'email', 'draft'];
  for (const field of leaked) {
    const bad = structuredClone(state); bad.queue[0].event.properties[field] = 'private';
    enforceAnalyticsPolicy(bad); assert.equal(bad.queue.length, 0);
    assert.equal(bad.feedback[answer.submissionId].reason, 'invalid_metadata');
  }
  for (const value of [undefined, '', 'production']) {
    const bad = structuredClone(state); bad.queue[0].event.properties.environment = value;
    enforceAnalyticsPolicy(bad); assert.equal(bad.queue.length, 0);
  }
});
test('survey retries retain UUID, submission and QA classification across releases; opt-out keeps only separately submitted answers', () => {
  let state = createTelemetry(); const answer = input();
  queueFeedback(state, createOnboardingSurvey(answer, '1.5.3', 'qa', now), answer.submissionId, 'fingerprint', now);
  const first = prepareBatch(state, now);
  applyDelivery(state, first, classifyResponse(first, 0, null, null, now), now);
  state = JSON.parse(JSON.stringify(state));
  setAnalyticsConsent(state, false, now + 1);
  const second = prepareBatch(state, now + 120000);
  assert.equal(second[0].event.uuid, first[0].event.uuid);
  assert.equal(second[0].requestId, first[0].requestId);
  assert.equal(second[0].event.properties.environment, 'qa');
  assert.equal(second[0].event.properties.extension_version, '1.5.3');
  assert.equal(second[0].attempt, 2);
  applyDelivery(state, second, classifyResponse(second, 402, null, null, now), now);
  queueFeedback(state, createOnboardingSurvey(answer, '1.6.0', 'pilot', now + 120000), answer.submissionId, 'fingerprint', now + 120000);
  assert.equal(state.queue[0].event.uuid, first[0].event.uuid);
  assert.equal(state.queue[0].event.properties.environment, 'qa');
  assert.equal(state.queue[0].event.properties.submission_id, answer.submissionId);
  pruneTelemetry(state, now + 120000 + queueTtl + 1);
  assert.equal(state.queue.length, 0);
  assert.equal(state.feedback[answer.submissionId].reason, 'expired');
});
test('changed answers under the same submission cannot overwrite a saved response', () => {
  const state = createTelemetry(); const answer = input();
  queueFeedback(state, createOnboardingSurvey(answer, '1.5.3', 'pilot', now), answer.submissionId, 'first', now);
  const changed = queueFeedback(state, createOnboardingSurvey({ ...answer, answers: { interest: 'Not sure yet' } }, '1.5.3', 'pilot', now), answer.submissionId, 'changed', now);
  assert.equal(changed.status, 'error'); assert.equal(changed.reason, 'changed_submission');
  assert.equal(state.queue.length, 1);
});

test('optional other explanation is bounded and only valid with its choice and new notice', () => {
  const answer = { ...input(), answers: { barrier: 'Something else', barrier_detail: 'I need a translated draft.' } };
  const event = createOnboardingSurvey(answer, '1.5.4', 'pilot', now);
  assert.equal(event.properties.survey_schema, 2);
  assert.equal(event.properties.survey_notice_version, 'onboarding-2');
  assert.ok(validOnboardingSurvey(event));
  for (const answers of [{barrier_detail:'Unattached'}, {barrier:'Time or effort',barrier_detail:'Hidden stale answer'}, {barrier:'Something else',barrier_detail:'x'.repeat(301)}, {barrier:'Something else',barrier_detail:'   '}]) {
    assert.throws(() => validateOnboardingSurvey({...input(), answers}));
    assert.equal(validOnboardingSurvey({...event, properties:{...event.properties,barrier:undefined,barrier_detail:undefined,...answers}}),false);
  }
  validateOnboardingSurvey({...input(), answers:{barrier:'Something else'}});
  const legacy = createOnboardingSurvey(input(), '1.5.3', 'pilot', now);
  Object.assign(legacy.properties,{survey_schema:1,survey_notice_version:'onboarding-1'});
  assert.ok(validOnboardingSurvey(legacy), 'Existing queued choices retain their original consent contract');
  legacy.properties.barrier_detail='Never authorized under the older notice';
  assert.equal(validOnboardingSurvey(legacy),false);
  const state=createTelemetry();
  queueFeedback(state,event,answer.submissionId,'detail',now);
  setAnalyticsConsent(state,false,now+1);
  assert.equal(prepareBatch(state,now+1)[0].event.properties.barrier_detail,answer.answers.barrier_detail);
});
