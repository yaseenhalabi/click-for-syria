import { test } from 'node:test';
import assert from 'node:assert/strict';
import { telemetryEnvironment } from '../src/shared/telemetry-environment.ts';
import { createTelemetry, setAnalyticsConsent, queueAnalyticsAction, closeDailySummaries, prepareBatch, enforceAnalyticsPolicy, queueFeedback, applyDelivery, classifyResponse } from '../src/shared/capture.ts';
const now=Date.parse('2026-12-08T12:00:00Z');
test('only explicit pilot distribution builds can produce pilot metadata',()=>{
  for(const mode of ['development','production','qa','test','unknown']) {
    assert.equal(telemetryEnvironment(mode,'pilot'),'qa'); assert.equal(telemetryEnvironment(mode,'qa'),'qa');
  }
  assert.equal(telemetryEnvironment('pilot','pilot'),'pilot');
  assert.equal(telemetryEnvironment('pilot','qa'),'qa');
  for(const mode of ['pilot','development','production']) for(const value of [undefined,'','Pilot','prod',true]) assert.equal(telemetryEnvironment(mode,value),undefined);
});
test('metadata survives strict validation, retries, and release changes without relabeling',()=>{
  const s=createTelemetry(); setAnalyticsConsent(s,true,now);
  queueAnalyticsAction(s,'message_copied','1.5.1',now,'pilot'); queueAnalyticsAction(s,'message_copied','1.5.1',now,'qa');
  closeDailySummaries(s,now+86400000);
  const pilot=structuredClone(s.queue[0].event);
  assert.equal(pilot.properties.app,'click-for-syria');
  const qa=prepareBatch(s,now+86400000,'qa'); assert.equal(qa.length,1); assert.equal(qa[0].event.properties.environment,'qa');
  assert.deepEqual(s.queue[0].event,pilot);
  const first=prepareBatch(s,now+86400000,'pilot'); assert.equal(first.length,1);
  applyDelivery(s,first,classifyResponse(first,0,null,null,now+86400000),now+86400000);
  const resumed=JSON.parse(JSON.stringify(s)); const retry=prepareBatch(resumed,now+86400000+120000,'pilot').find(x=>x.event.uuid===pilot.uuid)!;
  assert.deepEqual(retry.event,pilot); assert.equal(retry.requestId,first[0].requestId);
});
test('feedback retry cannot turn a QA submission into a pilot response',()=>{
  const s=createTelemetry();
  const e={event:'survey sent',uuid:crypto.randomUUID(),distinct_id:'feedback_test',timestamp:new Date(now).toISOString(),options:{process_person_profile:false as const},properties:{app:'click-for-syria',environment:'qa'}};
  queueFeedback(s,e,'submission','hash',now); const batch=prepareBatch(s,now,'qa');
  applyDelivery(s,batch,classifyResponse(batch,402,null,null,now),now);
  const attempted={...structuredClone(e),uuid:crypto.randomUUID(),properties:{app:'click-for-syria',environment:'pilot'}};
  queueFeedback(s,attempted,'submission','hash',now+1);
  assert.equal(s.queue[0].event.properties.environment,'qa'); assert.equal(s.queue[0].event.uuid,e.uuid);
  const invalid={...structuredClone(e),properties:{app:'click-for-syria',environment:''}};
  assert.equal(queueFeedback(s,invalid,'other','hash',now+2).reason,'invalid_metadata');
});

test('known old queue metadata is preserved, while unknown environments are never inferred',()=>{
  const s=createTelemetry(); setAnalyticsConsent(s,true,now);
  queueAnalyticsAction(s,'message_copied','1.5.0',now,'pilot'); closeDailySummaries(s,now+86400000);
  delete s.queue[0].event.properties.app;
  const old=structuredClone(s.queue[0].event);
  enforceAnalyticsPolicy(s); assert.deepEqual(s.queue[0].event,old);
  delete s.queue[0].event.properties.environment;
  enforceAnalyticsPolicy(s); assert.equal(s.queue.length,0);
  const e={event:'survey sent',uuid:crypto.randomUUID(),distinct_id:'feedback_old',timestamp:new Date(now).toISOString(),options:{process_person_profile:false as const},properties:{app:'click-for-syria',environment:'qa'}};
  queueFeedback(s,e,'old','hash',now);
  delete s.feedback.old.environment;
  enforceAnalyticsPolicy(s); assert.equal(s.feedback.old.environment,'qa');
  delete s.queue[0].event.properties.environment;
  enforceAnalyticsPolicy(s); assert.equal(s.queue.length,0); assert.equal(s.feedback.old.reason,'invalid_metadata');
});
