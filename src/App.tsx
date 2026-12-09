import { useEffect, useRef, useState } from 'react';
import { campaigns } from './shared/campaigns';
import PopupDraft from './PopupDraft';
import PilotTaskFlow from './PilotTaskFlow';
import miniLogo from './assets/click_for_syria_mini_logo.png';
import { findCampaignForHostname } from './shared/matching';
import { pilotSiteUrl } from './shared/pilot';
import { trackLocalEvent, getTelemetryStatus, setTelemetryConsent, completeFirstRun, getPilotSnapshot, updatePilotSettings, updateServiceSettings, restoreService, snoozeService, exportMeasurement, resetMeasurement } from './shared/engine';
import type { TelemetryStatus, PilotSnapshot, EventCounts } from './shared/engine';
import FeedbackForm from './FeedbackForm';
import './FeedbackForm.css';
import './App.css';

import { isServiceHidden } from './shared/policy';
import { defaultNotices, noticeOptions, readNoticeSettings } from './shared/notice-settings';
import type { NoticeSettings } from './shared/notice-settings';
const frequencyFields: { key: keyof NoticeSettings; label: string; unit: string }[] = [
  { key: 'dailyLimit', label: 'Maximum notices per 24 hours', unit: '' },
  { key: 'gapMinutes', label: 'Time between notices', unit: 'minutes' },
  { key: 'repeatHours', label: 'Time before repeating a service', unit: 'hours' },
];

type Screen = 'home' | 'draft' | 'settings' | 'feedback' | 'pilot';
const serviceList = [...campaigns].sort((a, b) => a.service.localeCompare(b.service));
const statusLabels = { blocked: 'Reported blocked', partial: 'Partially available', uncertain: 'Access uncertain', available: 'Reported available' };
const sum = (counts: EventCounts, names: (keyof EventCounts)[]) => names.reduce((total, name) => total + (counts[name] || 0), 0);

function UsageDisclosure({ id }: { id: string }) {
  return <div id={id} className="muted">
    <p>Help Click for Syria improve action preparation. If you agree, PostHog in the US receives daily counts of details and previews opened, draft and report requests, copy attempts and successes, and limited action-failure codes. Optional pilot tasks also report steps, completion, review confirmation and whether you needed help. No company, page, draft, signature or clipboard contents are included.</p>
    <p>A random installation ID links these pseudonymous records across days. Records include the observation date, extension and measurement versions, and consent details. Daily counts are sent after the day closes; delivery reveals network and arrival-time information. These actions can suggest an interest in advocacy for Syria.</p>
    <p>Site encounters, reminders and notice funnels stay local under the separate local-count setting. Pending usage data expires within seven days; PostHog retains received events for one year under the current free plan, unless deleted earlier on request. Withdrawing stops collection and clears pending uploads and the active ID, but does not delete data already received. Faris Siddiqui can review the disclosed counts and task responses to improve the extension. All features work with sharing off. Feedback has separate consent. <a href={chrome.runtime.getURL('privacy.html')} target="_blank" rel="noreferrer">Privacy and deletion requests</a>.</p>
  </div>;
}

function App() {
  const [snapshot, setSnapshot] = useState<PilotSnapshot | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryStatus | null>(null);
  const [firstRunConsent, setFirstRunConsent] = useState(false);
  const [screen, setScreen] = useState<Screen>('home');
  const [query, setQuery] = useState('');
  const [currentId, setCurrentId] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const pageHeading = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState(campaigns[0].id);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [exportText, setExportText] = useState('');
  const selected = campaigns.find(item => item.id === selectedId) || campaigns[0];

  useEffect(() => {
    let mounted = true;
    let expiryTimer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { void getPilotSnapshot().then(value => {
      if (!mounted) return;
      setSnapshot(value);
      if (!value.settings.measurementEnabled) setExportText('');
      clearTimeout(expiryTimer);
      const expiries = Object.values(value.services).map(service => service.hiddenUntil || 0).filter(time => time > Date.now());
      if (expiries.length) expiryTimer = setTimeout(refresh, Math.min(...expiries) - Date.now());
    }).catch(() => { if (mounted) setError('Settings could not be loaded. Close this menu and try again.'); }); };
    const refreshTelemetry = () => { void getTelemetryStatus().then(value => { if (mounted) setTelemetry(value); }).catch(() => { if (mounted) setError('Feedback and usage settings could not be loaded. Reopen this menu to retry.'); }); };
    const changed = (_changes: Record<string, chrome.storage.StorageChange>, area: string) => { if (area === 'local') { refresh(); refreshTelemetry(); } };
    chrome.storage.onChanged.addListener(changed);
    refresh(); refreshTelemetry();
    return () => { mounted = false; clearTimeout(expiryTimer); chrome.storage.onChanged.removeListener(changed); };
  }, []);

  useEffect(() => {
    void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      if (tab?.url) setCurrentId(findCampaignForHostname(new URL(tab.url).hostname)?.id ?? '');
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    pageHeading.current?.querySelector<HTMLElement>('h2')?.focus();
  }, [screen, telemetry?.firstRunComplete]);

  function navigate(next: Screen) {
    setScreen(next); setStatus(''); setError('');
  }

  function showDraft(id: string) {
    setSelectedId(id);
    navigate('draft');
    void trackLocalEvent(id, 'campaign_opened').then(() => trackLocalEvent(id, 'email_previewed')).catch(() => undefined);
  }

  async function run(action: () => Promise<PilotSnapshot | void>, message = '') {
    if (busy) return;
    setBusy(true); setError(''); setStatus('');
    try { const next = await action(); if (next) setSnapshot(next); setStatus(message); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'This change could not be saved. Try again.'); void trackLocalEvent(selected.id, 'product_error', 'settings_failed').catch(() => undefined); }
    finally { setBusy(false); }
  }

  async function saveName() {
    if (draftName === null) return;
    const value = draftName;
    await run(async () => {
      const next = await updatePilotSettings({ name: value });
      setDraftName(current => current === value ? null : current);
      return next;
    }, 'Name saved.');
  }

  async function prepareExport() {
    await run(async () => { setExportText(await exportMeasurement()); }, 'Export ready below. Review it before sharing.');
  }

  function downloadExport() {
    const url = URL.createObjectURL(new Blob([exportText], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url; link.download = `click-for-syria-usage-${chrome.runtime.getManifest().version}.json`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const preferences = snapshot?.settings;
  const noticeSettings = readNoticeSettings(preferences?.notices);
  const matches = serviceList.filter(item => item.service.toLowerCase().includes(query.trim().toLowerCase()));
  const current = campaigns.find(item => item.id === currentId);
  const hidden = serviceList.filter(item => isServiceHidden(snapshot?.services[item.id], Date.now()));
  const ready = telemetry?.firstRunComplete === true;
  return (
    <main className="popup">
      <header className="popup-header"><img src={miniLogo} alt="" /><h1>Click for Syria</h1></header>
      {ready && <nav className="popup-nav" aria-label="Main navigation">
        {(['home', 'settings', 'feedback'] as const).map(page => <button key={page} type="button" aria-current={screen === page ? 'page' : undefined} onClick={() => navigate(page)}>{page === 'home' ? 'Home' : page === 'settings' ? 'Settings' : 'Feedback'}</button>)}
      </nav>}
      <div ref={pageHeading}>
      {error && <p className="error" role="alert">{error}</p>}
      {!snapshot || !telemetry ? <p className="popup-section" role="status">Loading your settings…</p> : <>
        {telemetry && !telemetry.firstRunComplete && <section className="popup-section onboarding">
          <h2>Advocate as you browse</h2>
          <p>See reported access issues as you browse. Choose any of the 25 services to review the evidence and email the company.</p>
          <p className="muted">You control every advocacy message. Notices can be hidden or switched off anytime.</p>
          <UsageDisclosure id="first-run-usage-disclosure" />
          <label className="toggle-row"><span>I agree to share these counts and task results (optional)</span><input type="checkbox" aria-describedby="first-run-usage-disclosure" checked={firstRunConsent} disabled={busy || !telemetry.configured} onChange={event => setFirstRunConsent(event.target.checked)} /></label>
          {!telemetry.configured && <p className="muted">Remote measurement is not configured in this build. You can still use the campaigns.</p>}
          <button className="primary" type="button" disabled={busy} onClick={() => { void run(async () => { setTelemetry(await completeFirstRun({ telemetryConsent: firstRunConsent && telemetry.configured })); }); }}>Get started</button>
        </section>}
        {ready && screen === 'pilot' && <PilotTaskFlow telemetry={telemetry} signature={preferences!.name} onStatus={setTelemetry} onFeedback={() => navigate('feedback')} />}
        {ready && screen === 'home' && <section className="popup-section">
          <h2 tabIndex={-1}>Choose a company to email</h2>
          <button className="text-button" onClick={() => navigate('pilot')}>Optional pilot task</button>
          <p className="muted">Ask a company to expand access in Syria. Pick one to review its access report and edit an email.</p>
          {current && !query.trim() && <button className="current-service" onClick={() => showDraft(current.id)}><span>On this site</span>Email {current.service} →</button>}
          <label className="field-label" htmlFor="company-search">Find a company</label>
          <input type="search" id="company-search" value={query} placeholder="Search companies" onChange={event => setQuery(event.target.value)} />
          <ul className="company-list">{matches.map(item => <li key={item.id}><button onClick={() => showDraft(item.id)}><span>{item.service}</span><small>{statusLabels[item.status]}</small><span aria-hidden="true">›</span></button></li>)}</ul>
          {!matches.length && <p role="status">No companies match “{query}”. <button className="text-button" onClick={() => setQuery('')}>Clear search</button></p>}
        </section>}
        {ready && screen === 'draft' && <>
          <button className="back-home" onClick={() => navigate('home')}>← All companies</button>
          <PopupDraft key={selected.id} campaign={selected} signature={preferences!.name} body={drafts[selected.id] ?? selected.emailBody ?? ''} onEdit={value => setDrafts(previous => ({ ...previous, [selected.id]: value }))} />
        </>}
        {ready && screen === 'feedback' && <section className="popup-section"><FeedbackForm source="popup" onClose={() => navigate('home')} /></section>}
        {ready && screen === 'settings' && <>
        <section className="popup-section"><h2 tabIndex={-1}>Settings</h2>
          <p className="muted">Installed version {chrome.runtime.getManifest().version}</p>
          <label className="toggle-row"><span>Campaign notices enabled</span><input type="checkbox" checked={preferences!.enabled} disabled={busy} onChange={event => { void run(() => updatePilotSettings({ enabled: event.target.checked })); }} /></label>
          <fieldset className="notice-frequency"><legend>Notice frequency</legend>
            {frequencyFields.map(({ key, label, unit }) => <label key={key}>{label}
              <select aria-label={label} value={noticeSettings[key]} disabled={busy} onChange={event => {
                const value = Number(event.target.value);
                void run(() => updatePilotSettings({ notices: { ...noticeSettings, [key]: value } }), 'Notice frequency saved.');
              }}>{noticeOptions[key].map(value => <option key={value} value={value}>{value === 0 ? (key === 'dailyLimit' ? 'No maximum' : key === 'repeatHours' ? 'No minimum (every visit)' : 'No minimum') : `${value} ${value === 1 ? unit.replace(/s$/, '') : unit}`.trim()}</option>)}</select>
            </label>)}
            <p className="muted">These limits apply to reminder cards. The logo stays available unless you close or hide it. Each frequency setting applies independently.</p>
            <button className="text-button" type="button" disabled={busy} onClick={() => { void run(() => updatePilotSettings({ notices: defaultNotices }), 'Default frequency restored.'); }}>Restore default frequency</button>
          </fieldset>
          <details className="settings-details service-notices"><summary>Company reminders{hidden.length ? ` (${hidden.length} hidden)` : ''}</summary>
            <p className="muted">Hidden companies stay in your email list. Restore a company to allow reminders while browsing.</p>
            {serviceList.filter(item => item.proactive !== false || hidden.includes(item)).map(item => {
              const service = snapshot.services[item.id];
              const muted = isServiceHidden(service, Date.now());
              return <div className="company-setting" key={item.id}>
                <span>{item.service}{muted && <small>{service.hidden ? 'Hidden until restored' : `Hidden until ${new Date(service.hiddenUntil!).toLocaleString()}`}</small>}</span>
                {muted ? <button type="button" className="text-button" disabled={busy} aria-label={`Restore reminders for ${item.service}`}
                  onClick={() => { void run(() => restoreService(item.id), `Reminders restored for ${item.service}.`); }}>Restore</button> : <div>
                  <button type="button" className="text-button" disabled={busy} aria-label={`Hide reminders for ${item.service} for 24 hours`}
                    onClick={() => { void run(() => snoozeService(item.id), `Hidden on ${item.service} for 24 hours.`); }}>Hide for 24h</button>
                  <button type="button" className="text-button" disabled={busy} aria-label={`Hide reminders for ${item.service} until restored`}
                    onClick={() => { void run(() => updateServiceSettings(item.id, { hidden: true }), `Hidden on ${item.service} until restored.`); }}>Hide forever</button>
                </div>}
              </div>;
            })}
          </details>
        </section>
        <details className="popup-section settings-details">
          <summary>Your email signature</summary>
          <label className="field-label" htmlFor="popup-name">Your name <span className="muted">(optional)</span></label>
          <input id="popup-name" type="text" autoComplete="name" maxLength={80} value={draftName ?? preferences!.name} onChange={event => { setDraftName(event.target.value); setStatus(''); }} />
          <div className="save-line"><button type="button" className="secondary" onClick={() => { void saveName(); }} disabled={draftName === null || busy}>Save name</button><span className="muted">{draftName !== null ? 'Not saved yet.' : ''}</span></div>
          <p className="muted">Saved only on this device for emails you review. Leaving it blank is fine.</p>
        </details>
        <section className="popup-section">
          <h3>Usage sharing</h3>
          <UsageDisclosure id="settings-usage-disclosure" />
          {telemetry.analyticsReference && <p className="muted">To request deletion of past events, email your reference to <a href="mailto:faris@siddiqui.md">faris@siddiqui.md</a>. Your reference is <code>{telemetry.analyticsReference}</code>. {telemetry.consent ? 'It stays on this device after you turn sharing off.' : 'Save it before opting in again, which creates a new reference.'}</p>}
          <label className="toggle-row"><span>I agree to share these counts and task results</span><input type="checkbox" aria-describedby="settings-usage-disclosure" checked={telemetry.consent} disabled={busy || (!telemetry.configured && !telemetry.consent)} onChange={event => { const enabled = event.target.checked; void run(async () => { setTelemetry(await setTelemetryConsent(enabled)); }, enabled ? 'Usage sharing is on.' : 'Usage sharing is off. Queued usage events were cleared. Your previous reference stays on this device for deletion requests.'); }} /></label>
          <p className="muted" role="status">{!telemetry ? 'Loading delivery status…' : !telemetry.configured ? 'Remote measurement and feedback are not configured in this build.' : `${telemetry.consent ? 'Usage sharing on.' : 'Usage sharing off.'} ${telemetry.pendingDays || 0} daily bucket(s) accumulating; ${telemetry.pendingEvents} usage record(s) and ${telemetry.pendingFeedback} feedback submission(s) waiting. ${telemetry.lastDelivery === 'retrying' ? 'Delivery will retry automatically.' : telemetry.lastDelivery === 'error' ? 'Delivery encountered an error; campaigns still work.' : telemetry.lastDelivery === 'accepted' ? 'Last delivery accepted by PostHog.' : 'No delivery yet.'}`}</p>
        </section>
        <details className="popup-section settings-details">
          <summary>Optional local usage counts</summary>
          <label className="toggle-row"><span>Keep usage counts on this device</span><input type="checkbox" aria-describedby="local-usage-disclosure" checked={preferences!.measurementEnabled} disabled={busy} onChange={event => { const enabled = event.target.checked; void run(async () => { const next = await updatePilotSettings({ measurementEnabled: enabled, ...(enabled ? { measurementContract: 2 as const } : {}) }); setExportText(''); return next; }, enabled ? 'Local counts stay on this device. Usage sharing is controlled separately.' : 'Local counting is off and previous counts were cleared.'); }} /></label>
          {preferences!.measurementEnabled && preferences!.measurementContract !== 2 && <div className="notice"><p>Your existing local-count preference is preserved. New same-encounter funnels and distinct dismissal counts need your agreement. They remain on this device for up to 30 days, grouped by company, day and release.</p><button className="secondary" disabled={busy} onClick={() => { void run(() => updatePilotSettings({ measurementContract: 2 }), 'Expanded local counts enabled from now.'); }}>Enable the additional local counts</button></div>}
          <p className="muted" id="local-usage-disclosure">Off by default. Count visits, notices and actions for each supported company on this device for up to 30 days. These counts can show which supported companies you visited. The current local contract also counts same-encounter preparation steps, direct toolbar actions, and distinct minimize, close and hide actions. Only you can export them. Turning this off clears them.</p>
          <details className="settings-details">
            <summary>Review and export counts</summary>
            <p className="muted">{preferences!.measurementEnabled ? `Counting since ${snapshot.measurement.enabledSince || snapshot.measurement.startedAt}. ${snapshot.measurement.measuredDays.length} day(s) with recorded data.` : 'Counting is off. No recorded activity does not mean no browsing occurred.'}</p>
            <p className="muted">Days without records are unknown, not evidence of zero browsing. Visits are page visits, not people. An action request does not prove an email was sent or a report was submitted. Repeated events are included in totals.</p>
            {Object.entries(snapshot.measurement.counts).map(([release, services]) => <div key={release} className="count-release"><h3>Version {release}</h3>{Object.entries(services).map(([id, counts]) => <div className="count-service" key={id}><h4>{campaigns.find(item => item.id === id)?.service || id}</h4><dl>
              <div><dt>Eligible visits</dt><dd>{counts.eligible_visit || 0}</dd></div>
              <div><dt>Notices shown</dt><dd>{counts.notice_impression || 0}</dd></div>
              <div><dt>Repeat notices</dt><dd>{counts.repeat_impressions || 0}</dd></div>
              <div><dt>Suppressed notices</dt><dd>{sum(counts, ['suppressed_disabled', 'suppressed_hidden', 'suppressed_cooldown', 'suppressed_global_limit', 'suppressed_inactive'])}</dd></div>
              <div><dt>Campaign views</dt><dd>{counts.campaign_opened || 0}</dd></div>
              <div><dt>Minimized</dt><dd>{counts.notice_minimized || 0}</dd></div>
              <div><dt>Closed for page</dt><dd>{counts.page_closed || 0}</dd></div>
              <div><dt>Company hidden / snoozed</dt><dd>{sum(counts, ['company_hidden', 'company_snoozed'])}</dd></div>
              <div><dt>Notice → details → email preview → email action (same encounter)</dt><dd>{counts.notice_impression || 0} → {counts.notice_funnel_details || 0} → {counts.notice_funnel_preview || 0} → {counts.notice_funnel_action || 0}</dd></div>
              <div><dt>Notice → details → report action</dt><dd>{counts.notice_funnel_report_action || 0}</dd></div>
              <div><dt>Direct toolbar details / preview / action</dt><dd>{counts.toolbar_details || 0} / {counts.toolbar_preview || 0} / {counts.toolbar_action || 0}</dd></div>
              <div><dt>Action attempts</dt><dd>{sum(counts, ['draft_launch_requested', 'message_copy_requested', 'report_opened', 'report_link_copy_requested'])}</dd></div>
            </dl></div>)}</div>)}
            {Object.keys(snapshot.measurement.counts).length === 0 && <p className="muted">No counts in this observation window.</p>}
            <div className="save-line"><button type="button" className="secondary" disabled={busy} onClick={() => { void prepareExport(); }}>Prepare export</button><button type="button" className="text-button" disabled={busy} onClick={() => { void run(async () => { const next = await resetMeasurement(); setExportText(''); return next; }, 'Counts cleared. A new observation window starts now if counting is enabled.'); }}>Clear counts</button></div>
            {exportText && <><label className="field-label" htmlFor="measurement-export">Your export</label><textarea id="measurement-export" readOnly value={exportText} rows={7} /><button type="button" className="secondary" onClick={downloadExport}>Download JSON</button><p className="muted">Nothing is shared automatically. You can send this file with your feedback if you choose.</p></>}
          </details>
        </details>
        <footer className="popup-footer"><nav aria-label="Help"><a href={`${pilotSiteUrl}/#install`} target="_blank" rel="noreferrer">Installation help</a><a href={chrome.runtime.getURL('privacy.html')} target="_blank" rel="noreferrer">Privacy</a></nav></footer>
        </>}
      </>}
      {status && <p className="popup-status" role="status">{status}</p>}
      </div>
    </main>
  );
}
export default App;
