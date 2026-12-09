import { flushTelemetry, handleTelemetry, queueBehavior, readTelemetry, startTelemetry } from './telemetry-background';
import { taskStep } from './shared/measurement';
import { enqueue, telemetryStorageKey } from './shared/capture';
import { campaigns } from './shared/campaigns';
import { findCampaignForHostname } from './shared/matching';
import { eventNames } from './shared/engine-types';
import type { EventName } from './shared/engine-types';
import { createState, decideNotice, dismissCampaign, emptyMeasurement, engineStorageKey, isServiceHidden, pruneState, recordEvent, recordEncounter, serviceSettings, snapshot, snoozeCampaign } from './shared/policy';
import type { EngineState } from './shared/policy';

import { readNoticeSettings } from './shared/notice-settings';

const release = chrome.runtime.getManifest().version;
let queue: Promise<unknown> = Promise.resolve();

function serialize<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work, work);
  queue = result.catch(() => undefined);
  return result;
}

async function readState(now: number): Promise<EngineState> {
  const local = await chrome.storage.local.get(null);
  const saved = local[engineStorageKey] as EngineState | undefined;
  if (saved?.schemaVersion === 2) return saved;
  const previous = await chrome.storage.sync.get(['userName', 'globalEnabled']);
  const state = createState(now);
  const name = local['pilot:name'] ?? previous.userName;
  state.settings.name = typeof name === 'string' ? name.slice(0, 80) : '';
  state.settings.enabled = (local['pilot:enabled'] ?? previous.globalEnabled) !== false;
  for (const campaign of campaigns) {
    const old = local[`site:${campaign.domains[0]}`] as { permanentlyDisabled?: boolean; dismissed?: boolean } | undefined;
    state.services[campaign.id] = {
      hidden: local[`pilot:${campaign.id}:hidden`] === true || old?.permanentlyDisabled === true,
      minimized: local[`pilot:${campaign.id}:minimized`] === true || old?.dismissed === true,
    };
  }
  // Legacy data stays untouched for rollback; new measurement starts only after opt-in.
  return state;
}

async function notifyCampaign(id: string, expanded: boolean): Promise<boolean> {
  const campaign = campaigns.find(item => item.id === id)!;
  const tabs = await chrome.tabs.query({ url: campaign.domains.map(domain => `https://*.${domain}/*`) });
  const active = tabs.find(tab => tab.active) || tabs[0];
  if (active?.id === undefined) return false;
  try {
    await chrome.tabs.sendMessage(active.id, { type: 'PILOT_SHOW_CAMPAIGN', campaignId: id, expanded });
    if (expanded) await chrome.tabs.update(active.id, { active: true });
    return true;
  } catch { return false; }
}

const clientEvents = new Set<EventName>(['notice_impression', 'campaign_opened', 'email_previewed', 'draft_launch_requested', 'message_copy_requested', 'message_copied', 'report_opened', 'report_link_copy_requested', 'report_link_copied', 'feedback_opened', 'evidence_opened', 'notice_minimized', 'page_closed', 'product_error']);

async function handle(message: Record<string, unknown>, sender: chrome.runtime.MessageSender) {
  const now = Date.now();
  const state = await readState(now);
  const before = JSON.stringify(state);
  const telemetry = await readTelemetry();
  const telemetryBefore = JSON.stringify(telemetry);
  const observe = (campaignId: string, event: EventName) => {
    recordEvent(state, campaignId, event, release, now);
    queueBehavior(telemetry, event, message.errorCode, !fromPage && message.taskId === telemetry.task?.id && telemetry.task?.environment === 'qa');
  };
  pruneState(state, now);
  const operation = message.operation;
  const id = typeof message.campaignId === 'string' ? message.campaignId : '';
  const campaign = campaigns.find(item => item.id === id);
  const fromPage = !!sender.tab && !sender.url?.startsWith(chrome.runtime.getURL(''));
  if (fromPage) {
    const hostname = sender.url ? new URL(sender.url).hostname : '';
    const matched = findCampaignForHostname(hostname);
    if (!matched || (id && matched.id !== id)) throw new Error('This campaign does not match the current service.');
  }
  if (operation === 'openPrivacy') {
    await chrome.tabs.create({ url: chrome.runtime.getURL('privacy.html') });
    return;
  }
  if (['service', 'snooze', 'restore', 'open', 'visit', 'notice', 'dismiss', 'event'].includes(String(operation)) && !campaign) throw new Error('Campaign not found.');
  const documentKey = `${sender.tab?.id || 'popup'}:${sender.documentId || ''}:${id}`;
  let result: unknown;
  let openAfterSave: 'open' | 'restore' | undefined;
  const update = message.update && typeof message.update === 'object' ? message.update as Record<string, unknown> : {};

  if (operation === 'settings') {
    if (update.notices && typeof update.notices === 'object') {
      const previous = readNoticeSettings(state.settings.notices);
      const next = readNoticeSettings({ ...previous, ...update.notices });
      // Preserve when a service was dismissed as its configured interval changes.
      for (const [id, expires] of Object.entries(state.frequency.dismissedUntil)) {
        state.frequency.dismissedUntil[id] = expires + (next.repeatHours - previous.repeatHours) * 3600000;
      }
      state.settings.notices = next;
    }
    if (typeof update.enabled === 'boolean' && update.enabled !== state.settings.enabled) {
      state.settings.enabled = update.enabled;
    }
    if (typeof update.name === 'string') state.settings.name = update.name.slice(0, 80);
    if (update.measurementContract === 2) state.settings.measurementContract = 2;
    if (typeof update.measurementEnabled === 'boolean' && update.measurementEnabled !== state.settings.measurementEnabled) {
      state.settings.measurementEnabled = update.measurementEnabled;
      state.measurement = emptyMeasurement(now, update.measurementEnabled);
      state.documents = {};
    }
  } else if (operation === 'service') {
    const service = { ...serviceSettings(state, id) };
    if (typeof update.hidden === 'boolean') {
      if (update.hidden && !service.hidden) {
        recordEvent(state, id, 'company_hidden', release, now);
      }
      service.hidden = update.hidden;
      delete service.hiddenUntil;
    }
    if (typeof update.minimized === 'boolean') service.minimized = update.minimized;
    state.services[id] = service;
  } else if (operation === 'snooze') {
    snoozeCampaign(state, id, now);
    observe(id, 'company_snoozed');
  } else if (operation === 'restore' || operation === 'open') {
    if (operation === 'open' && !state.settings.enabled) throw new Error('Enable campaign notices before opening a campaign.');
    state.services[id] = { hidden: false, minimized: false };
    delete state.frequency.dismissedUntil[id];
    delete state.frequency.lastByCampaign[id];
    if (operation === 'open') state.pendingOpen[id] = now + 5 * 60 * 1000;
    for (const document of Object.values(state.documents)) {
      if (document.campaignId !== id) continue;
      delete document.decision;
      if (operation === 'open') { document.direct = true; delete document.funnel; }
    }
    if (operation === 'restore') observe(id, 'service_restored');
    openAfterSave = operation;
  } else if (operation === 'visit') {
    const document = state.documents[documentKey] ||= { at: now, campaignId: id };
    if (!document.visit) {
      document.visit = true;
      observe(id, 'eligible_visit');
    }
  } else if (operation === 'notice') {
    const document = state.documents[documentKey] ||= { at: now, campaignId: id };
    if (campaign!.proactive === false && !state.pendingOpen[id]) {
      const decision = { show: false, explicit: false, reason: 'inactive' as const };
      if (document.decision?.reason !== 'inactive') observe(id, 'suppressed_inactive');
      document.decision = decision;
      result = decision;
    }
    else if (document.decision?.show && state.settings.enabled && !isServiceHidden(serviceSettings(state, id), now)) result = document.decision;
    else {
      const decision = decideNotice(state, id, now);
      if (decision.reason && decision.reason !== document.decision?.reason) observe(id, `suppressed_${decision.reason}` as EventName);
      document.decision = decision;
      if (decision.explicit) { document.direct = true; delete document.funnel; }
      result = decision;
    }
  } else if (operation === 'dismiss') {
    dismissCampaign(state, id, now);
    observe(id, 'dismissed');
  } else if (operation === 'event') {
    const event = message.event as EventName;
    if (!eventNames.includes(event) || !clientEvents.has(event)) throw new Error('Unknown event.');
    const document = state.documents[documentKey] ||= { at: now, campaignId: id };
    if (event !== 'notice_impression' || !document.impression) {
      observe(id, event);
      recordEncounter(state, documentKey, id, event, release, now, !fromPage || document.direct === true);
      if (!fromPage && typeof message.taskId === 'string') {
        const taskEvent = taskStep(telemetry, message.taskId, event, now);
        if (taskEvent) enqueue(telemetry, taskEvent, 'behavior', now);
      }
      if (event === 'notice_impression') document.impression = true;
    }
  } else if (operation === 'reset') {
    const enabledSince = state.measurement.enabledSince;
    state.measurement = emptyMeasurement(now, state.settings.measurementEnabled);
    state.measurement.enabledSince = enabledSince;
    state.documents = {};
  } else if (operation !== 'snapshot') throw new Error('Unknown operation.');

  const updates: Record<string, unknown> = {};
  if (JSON.stringify(state) !== before) updates[engineStorageKey] = state;
  if (JSON.stringify(telemetry) !== telemetryBefore) updates[telemetryStorageKey] = telemetry;
  if (Object.keys(updates).length) await chrome.storage.local.set(updates);
  if (openAfterSave && state.settings.enabled && (openAfterSave === 'open' || campaign!.proactive !== false)) {
    const notified = await notifyCampaign(id, openAfterSave === 'open');
    if (notified) {
      delete state.pendingOpen[id];
      await chrome.storage.local.set({ [engineStorageKey]: state });
    } else if (openAfterSave === 'open') await chrome.tabs.create({ url: campaign!.serviceUrl });
  }
  return result === undefined ? snapshot(state, now) : result;
}

startTelemetry(serialize);
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'PILOT_ENGINE' && message?.type !== 'PILOT_TELEMETRY') return;
  const fromPage = !!sender.tab && !sender.url?.startsWith(chrome.runtime.getURL(''));
  if (fromPage && (!sender.url || !findCampaignForHostname(new URL(sender.url).hostname))) { sendResponse({ ok: false, error: 'Unsupported service.' }); return; }
  serialize(() => message.type === 'PILOT_ENGINE' ? handle(message, sender) : handleTelemetry(message, fromPage)).then(async result => {
    if (message.type === 'PILOT_TELEMETRY' && ['feedback', 'onboardingSurvey'].includes(message.operation)) {
      await Promise.race([flushTelemetry().catch(() => undefined), new Promise(resolve => setTimeout(resolve, 8000))]);
      const submissionId = (result as { submissionId?: string })?.submissionId || message.input?.submissionId;
      const receipt = (await serialize(readTelemetry)).feedback[submissionId];
      sendResponse({ ok: true, result: receipt || result });
    } else {
      sendResponse({ ok: true, result });
      void flushTelemetry().catch(() => undefined);
    }
  }).catch(error => sendResponse({ ok: false, error: error instanceof Error ? error.message : 'Settings could not be saved.' }));
  return true;
});
chrome.runtime.onInstalled.addListener(details => {
  void serialize(async () => {
    const now = Date.now();
    await chrome.storage.local.set({ [engineStorageKey]: await readState(now) });
    if (details.reason === 'install' && !(await readTelemetry()).firstRunComplete) {
      await chrome.tabs.create({ url: chrome.runtime.getURL('index.html?welcome=1') });
    }
  }).catch(() => undefined); // The toolbar remains an entry point if the welcome tab cannot open.
});
chrome.tabs.onRemoved.addListener(tabId => {
  void serialize(async () => {
    const now = Date.now();
    const state = await readState(now);
    const keys = Object.keys(state.documents || {}).filter(key => key.startsWith(`${tabId}:`));
    if (!keys.length) return;
    for (const key of keys) delete state.documents[key];
    await chrome.storage.local.set({ [engineStorageKey]: state });
  });
});
