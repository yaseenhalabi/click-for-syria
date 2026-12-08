// Run against an extracted store ZIP with node --experimental-vm-modules tests/packaged-privacy.cjs PATH.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const { setImmediate: turn } = require('node:timers/promises');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../dist'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json')));
const stateKey = 'pilot:v3:telemetry';
const noticeVersion = '2026-12-08.1';
const campaignId = 'figma-syria-access-2026-12';
const page = { tab: { id: 7 }, documentId: 'test-page', url: 'https://www.figma.com/never-transmit-this-path' };
const popup = { url: 'chrome-extension://unit-test/index.html' };
const receive = () => {
  const handlers = [];
  return { addListener: fn => handlers.push(fn), handlers };
};
async function worker(initialState = {}) {
  const stored = structuredClone(initialState);
  const messages = receive();
  const alarms = receive();
  const installed = receive();
  const recording = { requests: [], offline: false };
  const chrome = {
    runtime: {
      getManifest: () => manifest, getURL: name => 'chrome-extension://unit-test/' + name,
      onInstalled: installed, onMessage: messages,
    },
    tabs: { onRemoved: receive(), query: async () => [] },
    storage: {
      local: { get: async key => structuredClone(key == null ? stored : { [key]: stored[key] }), set: async changes => Object.assign(stored, structuredClone(changes)) },
      sync: { get: async () => ({}) },
    },
    alarms: { onAlarm: alarms, clear: async () => true, create: async () => {} },
  };
  const context = vm.createContext({
    chrome, crypto: webcrypto, URL, AbortController, TextEncoder, structuredClone,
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
  const analyticsId = u.stored[stateKey].installId;
  assert.ok(analyticsId);
  await u.event('draft_launch_requested');
  await u.event('message_copied');
  assert.deepEqual(u.actions().map(event => event.event), ['draft_launch_requested', 'message_copied']);
  for (const { init, batch } of u.recording.requests) {
    assert.equal(init.credentials, 'omit');
    assert.equal(init.referrerPolicy, 'no-referrer');
    for (const event of batch) {
      assert.deepEqual(Object.keys(event.properties).sort(), ['$geoip_disable', 'consent_at', 'consent_version', 'extension_version']);
      assert.deepEqual(Object.keys(event).sort(), ['distinct_id', 'event', 'options', 'properties', 'timestamp', 'uuid']);
      assert.equal(event.properties.consent_version, noticeVersion);
      assert.equal(event.properties.$geoip_disable, true);
      assert.equal(event.distinct_id, analyticsId);
      assert.equal(event.options.process_person_profile, false);
    }
  }
  u.recording.offline = true;
  await u.event('message_copied');
  assert.ok(u.stored[stateKey].queue.some(item => item.kind === 'behavior'));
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
  console.log('PASS packaged worker', manifest.version, 'fresh decline, stale and page consent, passive visits, two explicit actions and minimized wire schema, offline opt-out, separate deduplicated feedback, and legacy migration. Network fully intercepted.');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
