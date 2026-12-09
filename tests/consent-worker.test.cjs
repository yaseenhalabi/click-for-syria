const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { setImmediate: nextTurn } = require('node:timers/promises');

test('packaged service worker applies both choices at the network boundary', async t => {
  const dist = process.env.EXTENSION_DIST || path.resolve(__dirname, '../dist');
  const manifest = JSON.parse(fs.readFileSync(path.join(dist, 'manifest.json'), 'utf8'));
  const { analyticsNoticeVersion } = await import('../src/shared/telemetry-types.ts');
  const campaignId = 'paypal';
  const host = 'https://www.paypal.com/details/example-private-path';
  const popup = { url: 'chrome-extension://test/index.html' };
  const page = { url: host, tab: {id: 42}, documentId: 'doc' };
  const db = {};
  const storage = {
    get: async key => structuredClone(key === null ? db : { [key]: db[key] }),
    set: async values => Object.assign(db, structuredClone(values)),
  };
  let listener;
  const noop = { addListener() {} };
  const chrome = {
    runtime: {getManifest: () => manifest, getURL: file => 'chrome-extension://test/' + file,
      onInstalled: noop, onMessage: {addListener(fn) { listener = fn; }}},
    storage: {local: storage, sync: {get: async () => ({})}},
    alarms: {onAlarm: noop, clear: async () => true, create: async () => {}},
    tabs: {onRemoved: noop},
  };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).hostname, 'us.i.posthog.com');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    const { batch } = JSON.parse(options.body);
    requests.push(batch);
    return Response.json({results: Object.fromEntries(batch.map(x => [x.uuid, {result: 'ok'}]))});
  });
  const requests = [];
  let clock = Date.parse('2026-12-08T12:00:00Z');
  t.mock.method(Date, 'now', () => clock);
  globalThis.chrome = chrome;
  t.after(() => { delete globalThis.chrome; });
  await import(pathToFileURL(path.join(dist, manifest.background.service_worker)));
  const message = (type, operation, fields, sender = popup) =>
    new Promise(resolve => listener({type, operation, ...fields}, sender, resolve));
  const telemetry = (operation, fields, sender) => message('PILOT_TELEMETRY', operation, fields, sender);
  const event = name => message('PILOT_ENGINE', 'event', {event: name, campaignId}, page);
  assert.equal((await telemetry('status')).result.configured, true);
  assert.equal((await telemetry('consent', { enabled: true })).ok, false);
  assert.equal((await telemetry('consent', { enabled: true, noticeVersion: analyticsNoticeVersion }, page)).ok, false);
  assert.equal((await event('draft_launch_requested')).ok, true);
  await nextTurn();
  assert.equal(requests.length, 0);
  const optIn = (await telemetry('firstRun', { telemetryConsent: true, noticeVersion: analyticsNoticeVersion })).result;
  assert.equal(optIn.consent, true);
  assert.equal((await telemetry('status', {}, page)).result.analyticsReference, undefined);
  for (const name of ['notice_impression', 'campaign_opened', 'message_copy_requested', 'product_error']) {
    assert.equal((await event(name)).ok, true);
  }
  await nextTurn();
  assert.equal(requests.length, 0);
  assert.equal((await event('message_copied')).ok, true);
  await nextTurn();
  assert.equal(requests.length, 0);
  clock += 86400000;
  await telemetry('status');
  await nextTurn();
  const [action] = requests.flat();
  assert.equal(action.event, 'action_summary');
  assert.equal(action.properties.count_message_copied, 1);
  assert.equal(action.properties.count_draft_launch_requested, 0);
  assert.equal(action.distinct_id, optIn.analyticsReference);
  assert.equal(action.properties.measurement_schema, 3);
  assert.equal(action.properties.observation_date, '2026-12-08');
  assert.ok(!JSON.stringify(action).includes(campaignId));
  const off = (await telemetry('consent', {enabled: false})).result;
  assert.equal(off.consent, false);
  assert.equal(off.analyticsReference, optIn.analyticsReference);
  assert.equal((await event('message_copied')).ok, true);
  await nextTurn();
  assert.equal(requests.flat().length, 1);
  const input = {submissionId: crypto.randomUUID(), answers: {'983b1b23-90dd-5072-9f22-fb82854b0cc3': '4'}, campaignId};
  assert.equal((await telemetry('feedback', {input})).ok, false);
  assert.equal((await telemetry('feedback', {input: {...input, feedbackConsent: true}})).result.status, 'accepted');
  const [survey] = requests[1];
  assert.equal(survey.event, 'survey sent');
  assert.ok(!JSON.stringify(survey).includes(optIn.analyticsReference));
  assert.equal(requests.length, 2);
});
