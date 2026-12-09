import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTelemetry, setAnalyticsConsent, queueAnalyticsAction, prepareBatch, enforceAnalyticsPolicy, closeDailySummaries } from '../src/shared/capture.ts';
import { dayMs, startTask, taskStep, finishTask, taskSnapshot, validBehavior, summaryCounters } from '../src/shared/measurement.ts';
const now = Date.parse('2026-12-08T12:00:00Z');
function consent() { const s = createTelemetry(); setAnalyticsConsent(s, true, now); return s; }
test('no backfill, five-minute batching and no zero-activity heartbeat; daily count allowlist', () => {
  const s = createTelemetry();
  queueAnalyticsAction(s, 'message_copied', '1.5.0', now, 'pilot');
  assert.equal(s.daily, undefined);
  setAnalyticsConsent(s, true, now);
  for (const event of ['eligible_visit', 'notice_impression', 'suppressed_cooldown', 'page_closed', 'company_hidden', 'unknown', 'product_error']) queueAnalyticsAction(s,event,'1.5.0',now, 'pilot');
  assert.equal(s.daily, undefined);
  for (const event of ['campaign_opened','email_previewed','message_copy_requested','message_copied']) queueAnalyticsAction(s,event,'1.5.0',now, 'pilot');
  queueAnalyticsAction(s,'product_error','1.5.0',now,'pilot','clipboard_unavailable');
  queueAnalyticsAction(s,'product_error','1.5.0',now,'pilot','private error URL');
  assert.deepEqual(prepareBatch(s,now),[]);
  const batch = prepareBatch(s,now+dayMs);
  assert.equal(batch.length,1);
  const p=batch[0].event.properties;
  assert.equal(p.count_message_copied,1); assert.equal(p.count_failure_clipboard_unavailable,1);
  assert.equal(p.observation_date,'2026-12-08'); assert.equal(p.measurement_schema,3);
  assert.equal(Object.keys(p).length,9+summaryCounters.length);
  assert.ok(validBehavior(batch[0].event,s));
  assert.deepEqual(prepareBatch(s,now+dayMs+1),[]);
  assert.deepEqual(s.daily?.buckets,[]);
});
test('same day releases and QA stay separate, persisted restart, clock rollback and bounded offline expiry', () => {
  let s=consent();
  for (const version of ['1.5.0','1.5.1']) queueAnalyticsAction(s,'message_copied',version,now, 'pilot');
  queueAnalyticsAction(s,'message_copied','1.5.0',now,'qa');
  s=JSON.parse(JSON.stringify(s));
  closeDailySummaries(s,now+dayMs);
  assert.equal(s.queue.length,3);
  assert.deepEqual(s.queue.map(q=>q.event.properties.extension_version),['1.5.0','1.5.1','1.5.0']);
  assert.equal(s.queue[2].event.properties.environment,'qa');
  queueAnalyticsAction(s,'message_copied','1.5.1',now, 'pilot');
  closeDailySummaries(s,now+dayMs); assert.equal(s.queue.length,3);
  assert.deepEqual(prepareBatch(s,now+9*dayMs),[]);
  const offline=consent(); queueAnalyticsAction(offline,'message_copied','1.5.0',now, 'pilot');
  assert.deepEqual(prepareBatch(offline,now+9*dayMs),[]);
});
test('withdrawal clears summaries, pending behavioral records, task linkage and identity; new consent does not backfill a local task', () => {
  const s=consent(); const id=s.installId;
  const task=startTask(s,'independent','1.5.0','pilot',now);
  queueAnalyticsAction(s,'message_copied','1.5.0',now, 'pilot');
  setAnalyticsConsent(s,false,now+1);
  assert.equal(s.daily,undefined); assert.equal(s.installId,undefined); assert.equal(s.task?.consentAt,undefined);
  setAnalyticsConsent(s,true,now+2);
  assert.notEqual(s.installId,id); assert.equal(taskSnapshot(s,task),undefined);
  assert.equal(taskStep(s,task.id,'campaign_opened',now+3),undefined);
});
test('unknown fields, nested payloads, legacy streams and malformed values are rejected at delivery', () => {
  const s=consent(); queueAnalyticsAction(s,'message_copied','1.5.0',now, 'pilot'); closeDailySummaries(s,now+dayMs);
  const good=s.queue[0].event;
  for(const field of ['url','domain','company','service_id','campaign_id','email','draft','signature','clipboard','error','metadata','$set','$session_id']) {
    const bad=structuredClone(good); bad.properties[field]={private:'secret'}; assert.equal(validBehavior(bad,s),false,field);
  }
  for(const value of [-1,NaN,Infinity,1.2,'1']) {const bad=structuredClone(good); bad.properties.count_message_copied=value; assert.equal(validBehavior(bad,s),false);}
  const bad=structuredClone(good); bad.properties.measurement_schema=4; assert.equal(validBehavior(bad,s),false);
  bad.properties.measurement_schema=3; bad.event='message_copied'; assert.equal(validBehavior(bad,s),false);
  s.queue[0].event.properties.service_id='secret'; enforceAnalyticsPolicy(s); assert.deepEqual(s.queue,[]);
});
test('task starts are denominators before success, attempts are numbered, unknown/incomplete/guided remain explicit', () => {
  const s=consent(); const first=startTask(s,'independent','1.5.0','pilot',now);
  const start=taskSnapshot(s,first)!; assert.equal(start.properties.attempt,1); assert.equal(start.properties.outcome,'active');
  assert.equal(start.properties.action,false); assert.equal(start.properties.help,'unknown'); assert.ok(validBehavior(start,s));
  assert.throws(()=>startTask(s,'independent','1.5.0','pilot',now+1));
  taskStep(s,first.id,'message_copied',now+1); assert.equal(first.action,false);
  taskStep(s,first.id,'campaign_opened',now+2); taskStep(s,first.id,'email_previewed',now+3); taskStep(s,first.id,'message_copied',now+4);
  assert.equal(first.action,true); assert.equal(first.reviewed,false); assert.equal(first.help,'unknown');
  assert.throws(()=>finishTask(s,first.id,true,'unknown',false,now+5));
  const finish=finishTask(s,first.id,true,'some',false,now+6)!;
  assert.equal(finish.properties.help,'some'); assert.equal(finish.properties.reviewed,true); assert.equal(finish.properties.outcome,'finished');
  assert.ok(validBehavior(finish,s));
  const retry=startTask(s,'guided','1.5.1','pilot',now+7); assert.equal(retry.attempt,2);
  const incomplete=finishTask(s,retry.id,false,'unknown',true,now+8)!;
  assert.equal(incomplete.properties.outcome,'incomplete'); assert.equal(incomplete.properties.mode,'guided');
  const abandoned=startTask(s,'independent','1.5.1','pilot',now+9);
  assert.equal(taskSnapshot(s,abandoned)!.properties.outcome,'active');
  assert.throws(()=>taskStep(s,abandoned.id,'campaign_opened',now+dayMs+10));
});
test('current consent survives ordinary releases; expanded consent invalidates old pending activity',()=>{
  const s=consent(); const id=s.installId; setAnalyticsConsent(s,true,now+dayMs); assert.equal(s.installId,id);
  s.firstRunComplete=true; s.consentVersion='2026-12-08.1'; queueAnalyticsAction(s,'message_copied','1.4.7',now, 'pilot');
  enforceAnalyticsPolicy(s); assert.equal(s.consent,false); assert.equal(s.firstRunComplete,false); assert.equal(s.daily,undefined);
});

test('QA attempts never consume the first participant attempt ordinal',()=>{
  const s=consent(); const qa=startTask(s,'independent','1.5.0','qa',now);
  finishTask(s,qa.id,false,'unknown',true,now+1);
  const pilot=startTask(s,'independent','1.5.0','pilot',now+2);
  assert.equal(qa.attempt,1); assert.equal(pilot.attempt,1);
});

test('five-minute batches send only new counts; retries and day rollover do not duplicate actions', () => {
  const s=consent();
  queueAnalyticsAction(s,'message_copied','1.5.6',now,'pilot');
  assert.deepEqual(prepareBatch(s,now+299999),[]);
  const first=prepareBatch(s,now+300000);
  assert.equal(first.length,1); assert.equal(first[0].event.event,'action_summary');
  assert.equal(first[0].event.properties.count_message_copied,1);
  const retry=prepareBatch(s,now+360000);
  assert.equal(retry[0].event.uuid,first[0].event.uuid);
  assert.equal(retry[0].requestId,first[0].requestId);
  s.queue=[]; // acknowledged
  queueAnalyticsAction(s,'message_copied','1.5.6',now+360001,'pilot');
  queueAnalyticsAction(s,'message_copied','1.5.6',now+360002,'pilot');
  const second=prepareBatch(s,now+660001);
  assert.equal(second.length,1); assert.equal(second[0].event.properties.count_message_copied,2);
  assert.notEqual(second[0].event.uuid,first[0].event.uuid);
  s.queue=[];
  assert.deepEqual(prepareBatch(s,now+dayMs),[]);
  const midnight=Date.parse('2026-12-09T00:00:00Z');
  const rollover=consent();
  queueAnalyticsAction(rollover,'report_opened','1.5.6',midnight-60000,'pilot');
  const last=prepareBatch(rollover,midnight);
  assert.equal(last[0].event.properties.observation_date,'2026-12-08');
  assert.equal(last[0].event.properties.count_report_opened,1);
});

test('the previous daily-upload agreement does not authorize frequent batches', () => {
 const s=consent(); s.consentVersion='2026-12-08.2'; s.firstRunComplete=true;
 enforceAnalyticsPolicy(s);
 assert.equal(s.consent,false); assert.equal(s.firstRunComplete,false);
 queueAnalyticsAction(s,'message_copied','1.5.6',now,'pilot');
 assert.deepEqual(prepareBatch(s,now+300000),[]);
});
