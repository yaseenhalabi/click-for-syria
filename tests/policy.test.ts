import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, decideNotice, dismissCampaign, emptyMeasurement, measurementExport, recordEvent, recordEncounter, snoozeCampaign, isServiceHidden } from '../src/shared/policy.ts';
import { defaultNotices, readNoticeSettings } from '../src/shared/notice-settings.ts';
import { findCampaignForHostname } from '../src/shared/matching.ts';

const now = Date.parse('2026-12-04T18:00:00Z');
const hour = 60 * 60 * 1000;

test('same service reserves once and survives a worker state round trip', () => {
  const state = createState(now);
  state.settings.notices = { dailyLimit: 3, gapMinutes: 30, repeatHours: 24 };
  assert.equal(decideNotice(state, 'figma', now).show, true);
  const restored = JSON.parse(JSON.stringify(state));
  assert.equal(decideNotice(restored, 'figma', now + hour).reason, 'cooldown');
  assert.equal(decideNotice(restored, 'figma', now + 24 * hour).show, true);
});

test('global gap and rolling daily cap apply across services', () => {
  const state = createState(now);
  state.settings.notices = { dailyLimit: 3, gapMinutes: 30, repeatHours: 24 };
  assert.equal(decideNotice(state, 'a', now).show, true);
  assert.equal(decideNotice(state, 'b', now + 100).reason, 'global_limit');
  assert.equal(decideNotice(state, 'b', now + 30 * 60000).show, true);
  assert.equal(decideNotice(state, 'c', now + hour).show, true);
  assert.equal(decideNotice(state, 'd', now + 3 * hour).reason, 'global_limit');
  assert.equal(decideNotice(state, 'd', now + 24 * hour).show, true);
});

test('disabled and hidden campaigns never reserve attention', () => {
  const state = createState(now);
  state.settings.enabled = false;
  assert.equal(decideNotice(state, 'a', now).reason, 'disabled');
  state.settings.enabled = true;
  state.services.a = { hidden: true, minimized: false };
  assert.equal(decideNotice(state, 'a', now).reason, 'hidden');
  assert.equal(state.frequency.reservations.length, 0);
});

test('dismissal lasts twenty-four hours and explicit open is one-shot', () => {
  const state = createState(now);
  state.settings.notices = { dailyLimit: 3, gapMinutes: 30, repeatHours: 24 };
  dismissCampaign(state, 'a', now);
  assert.equal(decideNotice(state, 'a', now + hour).reason, 'cooldown');
  state.pendingOpen.a = now + 2 * hour;
  assert.deepEqual(decideNotice(state, 'a', now + hour), { show: true, explicit: true });
  assert.equal(decideNotice(state, 'a', now + hour).reason, 'cooldown');
});

test('measurement is off by default and opt-out data can be emptied', () => {
  const state = createState(now);
  recordEvent(state, 'a', 'eligible_visit', '1.2.0', now);
  assert.deepEqual(measurementExport(state, now).counts, {});
  state.settings.measurementEnabled = true;
  state.measurement = emptyMeasurement(now, true);
  recordEvent(state, 'a', 'eligible_visit', '1.2.0', now);
  assert.equal(measurementExport(state, now).counts['1.2.0'].a.eligible_visit, 1);
  state.settings.measurementEnabled = false;
  state.measurement = emptyMeasurement(now, false);
  assert.deepEqual(measurementExport(state, now).counts, {});
});

test('repeats are additional observations, separated by service and release', () => {
  const state = createState(now);
  state.settings.measurementEnabled = true;
  state.measurement = emptyMeasurement(now, true);
  for (const event of ['eligible_visit', 'notice_impression', 'campaign_opened'] as const) {
    recordEvent(state, 'a', event, '1.2.0', now);
    recordEvent(state, 'a', event, '1.2.1', now);
    recordEvent(state, 'b', event, '1.2.1', now);
  }
  const counts = measurementExport(state, now).counts;
  assert.equal(counts['1.2.1'].a.repeat_visits, 1);
  assert.equal(counts['1.2.1'].a.repeat_impressions, 1);
  assert.equal(counts['1.2.1'].a.repeat_engagements, 1);
  assert.equal(counts['1.2.1'].b.repeat_visits, undefined);
});

test('export retains thirty coarse calendar days and excludes identity and operational tokens', () => {
  const state = createState(now - 40 * 24 * hour);
  state.settings.name = 'Private Test Name';
  state.settings.measurementEnabled = true;
  state.measurement = emptyMeasurement(now - 40 * 24 * hour, true);
  state.documents['opaque-document-token'] = { at: now, campaignId: 'a', visit: true };
  for (let daysAgo = 40; daysAgo >= 0; daysAgo--) recordEvent(state, 'a', 'eligible_visit', '1.2.0', now - daysAgo * 24 * hour);
  const result = measurementExport(state, now);
  assert.equal(result.measuredDays.length, 30);
  assert.ok(result.measuredDays.every(day => /^\d{4}-\d{2}-\d{2}$/.test(day)));
  const encoded = JSON.stringify(result);
  assert.ok(!encoded.includes('Private Test Name'));
  assert.ok(!encoded.includes('opaque-document-token'));
  assert.ok(!encoded.includes(String(now)));
});

test('hostname matching honors boundaries rather than substring lookalikes', () => {
  assert.equal(findCampaignForHostname('www.figma.com')?.service, 'Figma');
  assert.equal(findCampaignForHostname('FIGMA.COM.')?.service, 'Figma');
  assert.equal(findCampaignForHostname('figma.com.attacker.example'), undefined);
  assert.equal(findCampaignForHostname('notfigma.com'), undefined);
});

test('notice preferences enforce each independent limit after a restart', () => {
  const initial = createState(now);
  initial.settings.notices = { dailyLimit: 5, gapMinutes: 5, repeatHours: 72 };
  const state = structuredClone(initial);
  assert.equal(decideNotice(state, 'a', now).show, true);
  assert.equal(decideNotice(state, 'b', now + 60000).reason, 'global_limit');
  for (let i = 1; i < 5; i++) assert.equal(decideNotice(state, String(i), now + i * 5 * 60000).show, true);
  assert.equal(decideNotice(state, 'other', now + hour).reason, 'global_limit');
  assert.equal(decideNotice(state, 'a', now + 48 * hour).reason, 'cooldown');
  assert.equal(decideNotice(state, 'a', now + 72 * hour).show, true);
});

test('every catalog entry has an editable email, evidence, and a sourced team address', async () => {
  const { campaigns } = await import('../src/shared/campaigns.ts');
  assert.equal(campaigns.length, 25);
  for (const c of campaigns) {
    assert.match(c.recipient?.email || '', /^[^@\s]+@[^@\s]+\.[^@\s]+$/);
    assert.match(c.recipient!.sourceUrl, /^https:/);
    assert.ok(c.alertTitle && c.noticeText && c.emailSubject && c.emailBody?.includes(c.reportUrl), c.id);
    if (c.status === 'uncertain' || c.status === 'available') assert.equal(c.proactive, false);
  }
});


test('no maximum permits more than 25 notices while other timing limits remain independent', () => {
  const state = createState(now);
  state.settings.notices = { dailyLimit: 0, gapMinutes: 0, repeatHours: 0 };
  for (let i = 0; i < 40; i++) assert.equal(decideNotice(state, 'figma', now + i).show, true);
  state.settings.notices.gapMinutes = 5;
  assert.equal(decideNotice(state, 'paypal', now + 1000).reason, 'global_limit');
  state.settings.notices.gapMinutes = 0;
  state.settings.notices.repeatHours = 1;
  assert.equal(decideNotice(state, 'figma', now + 1000).reason, 'cooldown');
  assert.equal(decideNotice(state, 'paypal', now + 1000).show, true);
});

test('24-hour service hiding persists and expires independently of reminder frequency', () => {
  const state = createState(now);
  snoozeCampaign(state, 'figma', now);
  const restored = JSON.parse(JSON.stringify(state));
  restored.settings.notices = { dailyLimit: 0, gapMinutes: 0, repeatHours: 0 };
  assert.equal(isServiceHidden(restored.services.figma, now + 24 * hour - 1), true);
  assert.equal(decideNotice(restored, 'figma', now + 23 * hour).reason, 'hidden');
  assert.equal(decideNotice(restored, 'paypal', now + 23 * hour).show, true);
  assert.equal(decideNotice(restored, 'figma', now + 24 * hour).show, true);
  assert.equal(restored.services.figma.hiddenUntil, undefined);
  restored.services.figma.hidden = true;
  assert.equal(decideNotice(restored, 'figma', now + 48 * hour).reason, 'hidden');
});


test('expanded local counts require fresh local permission; funnels are ordered and document-scoped', () => {
  const s=createState(now); s.settings.measurementEnabled=true;
  s.documents.a={at:now,campaignId:'figma'}; s.documents.b={at:now,campaignId:'figma'};
  recordEncounter(s,'a','figma','notice_impression','1.5.0',now,false);
  assert.equal(s.documents.a.funnel,undefined);
  s.settings.measurementContract=2;
  const emit=(key,event,toolbar=false)=>recordEncounter(s,key,'figma',event,'1.5.0',now,toolbar);
  emit('a','notice_impression'); emit('b','email_previewed'); emit('b','message_copied');
  emit('a','email_previewed'); assert.equal(s.documents.a.funnel,1);
  emit('a','campaign_opened',true); assert.equal(s.documents.a.funnel,1);
  emit('a','campaign_opened'); emit('a','email_previewed'); emit('a','message_copied'); emit('a','message_copied');
  const c=measurementExport(s,now).counts['1.5.0'].figma;
  assert.equal(c.notice_funnel_action,1); assert.equal(c.toolbar_details,1);
  emit('b','notice_impression'); emit('b','campaign_opened'); emit('b','report_opened');
  assert.equal(measurementExport(s,now).counts['1.5.0'].figma.notice_funnel_report_action,1);
});


test('fresh and restored frequency defaults impose no limits while saved choices survive', () => {
  assert.deepEqual(defaultNotices, { dailyLimit: 0, gapMinutes: 0, repeatHours: 0 });
  assert.deepEqual(readNoticeSettings(), defaultNotices);
  const state = createState(now);
  for (let i = 0; i < 50; i++) assert.equal(decideNotice(state, 'figma', now + i).show, true);
  const chosen = { dailyLimit: 3, gapMinutes: 30, repeatHours: 24 };
  assert.deepEqual(readNoticeSettings(chosen), chosen);
  state.settings.notices = chosen;
  assert.equal(decideNotice(state, 'figma', now + 100).reason, 'cooldown');
  state.settings.notices = { ...defaultNotices };
  assert.equal(decideNotice(state, 'figma', now + 101).show, true);
});
