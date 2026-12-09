// Run against an extracted store ZIP with node --experimental-vm-modules tests/packaged-privacy.cjs PATH.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const { setImmediate: turn } = require('node:timers/promises');
const root = path.resolve(process.env.EXTENSION_DIST || process.argv[2] || path.join(__dirname, '../dist'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json')));
const stateKey = 'pilot:v3:telemetry';
const noticeVersion = '2026-12-08.3';
const campaignId = 'figma-syria-access-2026-12';
const page = { tab: { id: 7 }, documentId: 'test-page', url: 'https://www.figma.com/never-transmit-this-path' };
const popup = { url: 'chrome-extension://unit-test/index.html' };
const receive = () => {
  const handlers = [];
  return { addListener: fn => handlers.push(fn), handlers };
};
async function worker(initialState = {}, initialClock = Date.parse('2026-12-08T12:00:00Z'), release = manifest.version) {
  const stored = structuredClone(initialState);
  let clock = initialClock;
  class ClockDate extends Date { constructor(...args) { super(...(args.length ? args : [clock])); } static now() {return clock;} }
  const messages = receive();
  const alarms = receive();
  const installed = receive();
  const recording = { requests: [], offline: false, alarms: [] };
  const chrome = {
    runtime: {
      getManifest: () => ({...manifest, version:release}), getURL: name => 'chrome-extension://unit-test/' + name,
      onInstalled: installed, onMessage: messages,
    },
    tabs: { onRemoved: receive(), query: async () => [] },
    storage: {
      local: { get: async key => structuredClone(key == null ? stored : { [key]: stored[key] }), set: async changes => Object.assign(stored, structuredClone(changes)) },
      sync: { get: async () => ({}) },
    },
    alarms: { onAlarm: alarms, clear: async () => true, create: async (name, options) => { recording.alarms.push({name, ...options}); } },
  };
  const context = vm.createContext({
    chrome, Date: ClockDate, crypto: webcrypto, URL, AbortController, TextEncoder, structuredClone,
    setTimeout: (...args) => setTimeout(...args).unref(), clearTimeout,
    fetch: async (url, init) => {
      assert.equal(url, 'https://us.i.posthog.com/i/v1/analytics/events');
      const batch = JSON.parse(init.body).batch;
      recording.requests.push({ url, init, batch });
      if (recording.offline) throw new TypeError('Simulated offline');
      return new Response(JSON.stringify({ results: Object.fromEntries(batch.map(event => [event.uuid, { result: 'ok' }])) }));
    },
  });
  const modules = new Map();
  const moduleFor = filename => {
    assert.ok(filename.startsWith(root + path.sep));
    if (!modules.has(filename)) {
      modules.set(filename, new vm.SourceTextModule(fs.readFileSync(filename, 'utf8'), { context, identifier: filename }));
    }
    return modules.get(filename);
  };
  const entry = moduleFor(path.join(root, manifest.background.service_worker));
  await entry.link((specifier, parent) => moduleFor(path.resolve(path.dirname(parent.identifier), specifier)));
  await entry.evaluate();
  assert.equal(messages.handlers.length, 1);
  async function send(type, operation, details, sender = popup) {
    const result = await new Promise(done => messages.handlers[0]({ type, operation, ...details }, sender, done));
    await turn();
    return structuredClone(result);
  }
  async function ok(...args) {
    const result = await send(...args);
    assert.equal(result.ok, true, result.error);
    return result.result;
  }
  return {
    stored, recording, send, ok,
    advance: async ms => {clock += ms; for(const handler of alarms.handlers) handler({name:'pilot-telemetry-delivery'}); for(let i=0;i<10;i++) await turn();},
    event: event => ok('PILOT_ENGINE', 'event', { event, campaignId }, page),
    status: () => ok('PILOT_TELEMETRY', 'status', {}),
    actions: () => recording.requests.flatMap(r => r.batch),
  };
}
async function run() {
  const u = await worker();
  const consent = (enabled, version = noticeVersion) => u.send('PILOT_TELEMETRY', 'consent', { enabled, noticeVersion: version });
  const visit = async () => {
    await u.ok('PILOT_ENGINE', 'visit', { campaignId }, page);
    await u.ok('PILOT_ENGINE', 'notice', { campaignId }, page);
    await u.event('notice_impression');
  };
  assert.equal((await u.status()).consent, false);
  await u.ok('PILOT_TELEMETRY', 'firstRun', { telemetryConsent: false });
  await visit();
  await u.event('draft_launch_requested');
  assert.equal(u.recording.requests.length, 0);
  assert.equal((await consent(true, 'older-notice')).ok, false);
  assert.equal((await u.send('PILOT_TELEMETRY', 'consent', { enabled: true, noticeVersion }, page)).ok, false);
  assert.equal((await consent(true)).ok, true);
  await visit();
  for (const event of ['campaign_opened', 'email_previewed', 'message_copy_requested', 'feedback_opened', 'product_error']) await u.event(event);
  assert.equal(u.recording.requests.length, 0);
  assert.equal(u.recording.alarms.at(-1).when, Date.parse('2026-12-08T12:05:00Z'));
  const analyticsId = u.stored[stateKey].installId;
  assert.ok(analyticsId);
  await u.event('draft_launch_requested');
  await u.event('message_copied');
  assert.deepEqual(u.actions(), []);
  await u.advance(299999);
  assert.equal(u.actions().length,0);
  await u.advance(1);
  assert.deepEqual(u.actions().map(event => event.event), ['action_summary']);
  assert.equal(u.actions()[0].properties.count_draft_launch_requested, 1);
  assert.equal(u.actions()[0].properties.count_message_copied, 1);
  for (const { init, batch } of u.recording.requests) {
    assert.equal(init.credentials, 'omit');
    assert.equal(init.referrerPolicy, 'no-referrer');
    for (const event of batch) {
      assert.equal(event.properties.measurement_schema, 3);
      assert.equal(event.properties.observation_date, '2026-12-08');
      for(const forbidden of ['url','domain','service_id','campaign_id','draft','signature','clipboard','error']) assert.equal(forbidden in event.properties, false);
      assert.ok(!JSON.stringify(event).includes('never-transmit'));
      assert.deepEqual(Object.keys(event).sort(), ['distinct_id', 'event', 'options', 'properties', 'timestamp', 'uuid']);
      assert.equal(event.properties.consent_version, noticeVersion);
      assert.equal(event.properties.$geoip_disable, true);
      assert.equal(event.distinct_id, analyticsId);
      assert.equal(event.options.process_person_profile, false);
    }
  }
  u.recording.offline = true;
  await u.event('message_copied');
  await u.advance(86400000);
  assert.ok(u.stored[stateKey].queue.some(item => item.kind === 'behavior'));
  const pending=u.stored[stateKey].queue.find(item=>item.kind==='behavior');
  const resumed=await worker(u.stored,Date.parse('2026-12-10T12:02:00Z'));
  await resumed.advance(1);
  assert.equal(resumed.actions()[0].uuid,pending.event.uuid);
  assert.equal(resumed.recording.requests[0].init.headers['PostHog-Request-Id'],pending.requestId);
  assert.equal(resumed.actions()[0].properties.count_message_copied,1);
  assert.equal((await consent(false)).ok, true);
  assert.equal(u.stored[stateKey].installId, undefined);
  assert.equal(u.stored[stateKey].queue.length, 0);
  u.recording.offline = false;
  const prior = u.recording.requests.length;
  await u.event('message_copied');
  assert.equal(u.recording.requests.length, prior);
  const submissionId = webcrypto.randomUUID();
  const input = { submissionId, source: 'popup', answers: { '983b1b23-90dd-5072-9f22-fb82854b0cc3': '4' }};
  assert.equal((await u.send('PILOT_TELEMETRY', 'feedback', { input })).ok, false);
  assert.equal(u.recording.requests.length, prior);
  input.feedbackConsent = true;
  const feedback = await u.ok('PILOT_TELEMETRY', 'feedback', { input });
  assert.equal(feedback.status, 'accepted');
  const survey = u.actions().at(-1);
  assert.equal(survey.event, 'survey sent');
  assert.equal(survey.distinct_id, 'feedback_' + submissionId);
  assert.ok(!JSON.stringify(survey).includes(analyticsId));
  const beforeDuplicate = u.recording.requests.length;
  await u.ok('PILOT_TELEMETRY', 'feedback', { input });
  assert.equal(u.recording.requests.length, beforeDuplicate);

  const legacy = structuredClone(u.stored[stateKey]);
  Object.assign(legacy, { consent: true, firstRunComplete: true, installId: 'old-installation' });
  delete legacy.consentVersion;
  delete legacy.consentAt;
  legacy.queue = [{ kind: 'behavior', attempt: 0, queuedAt: Date.now(), nextAttemptAt: 0, event: { event: 'notice_impression', distinct_id: 'old-installation', properties: { service_id: 'figma' } }}];
  const upgraded = await worker({ [stateKey]: legacy });
  assert.equal((await upgraded.status()).consent, false);
  assert.equal(upgraded.stored[stateKey].queue.length, 0);
  assert.equal(upgraded.stored[stateKey].installId, undefined);
  assert.equal(upgraded.recording.requests.length, 0);
  const concurrent = await worker();
  await concurrent.ok('PILOT_TELEMETRY','consent',{enabled:true,noticeVersion});
  await Promise.all(Array.from({length:25},(_,i)=>concurrent.ok('PILOT_ENGINE','event',{event:'message_copied',campaignId},{...page,tab:{id:i+1},documentId:'doc-'+i})));
  assert.equal(concurrent.actions().length,0);
  await concurrent.advance(86400000);
  assert.equal(concurrent.actions()[0].properties.count_message_copied,25);
  const task = await worker();
  await task.ok('PILOT_TELEMETRY','consent',{enabled:true,noticeVersion});
  const started = await task.ok('PILOT_TELEMETRY','taskStart',{mode:'independent',qa:true});
  for(const event of ['campaign_opened','email_previewed','message_copied']) await task.ok('PILOT_ENGINE','event',{event,campaignId,taskId:started.task.id});
  await task.ok('PILOT_TELEMETRY','taskFinish',{taskId:started.task.id,reviewed:true,help:'none'});
  await task.advance(86400000);
  assert.ok(task.actions().every(e=>e.properties.environment==='qa'));
  assert.equal(task.actions()[0].properties.outcome,'active');
  const final = task.actions().filter(e=>e.event==='pilot_task').at(-1);
  assert.equal(final.properties.outcome,'finished');
  assert.equal(final.properties.action,true);
  assert.equal(final.properties.reviewed,true);
  assert.equal(final.properties.help,'none');
  assert.ok(!JSON.stringify(task.actions()).includes(campaignId));
  const active=await worker(); await active.ok('PILOT_TELEMETRY','consent',{enabled:true,noticeVersion});
  const oldTask=await active.ok('PILOT_TELEMETRY','taskStart',{mode:'independent',qa:true});
  const nextRelease=await worker(active.stored,Date.parse('2026-12-08T12:01:00Z'),manifest.version.split('.').map((x,i)=>i===2?Number(x)+1:x).join('.'));
  const afterUpdate=await nextRelease.status();
  assert.equal(afterUpdate.consent,true); assert.equal(afterUpdate.task.id,oldTask.task.id);
  assert.equal(afterUpdate.task.outcome,'incomplete'); assert.equal(afterUpdate.task.release,manifest.version);
  console.log('PASS packaged worker', manifest.version, 'fresh decline, stale and page consent, passive visits, five-minute action batches, 25 concurrent tabs, QA task snapshots and minimal wire schema, offline opt-out, separate deduplicated feedback, and legacy migration. Network fully intercepted.');
}
module.exports = { worker, stateKey, noticeVersion, campaignId, page, popup };
if (require.main === module) run().catch(error => { console.error(error); process.exitCode = 1; });
