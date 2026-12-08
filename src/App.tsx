import { useEffect, useRef, useState } from 'react';
import { campaigns } from './shared/campaigns';
import { feedbackUrl, pilotSiteUrl } from './shared/pilot';
import { trackLocalEvent, getTelemetryStatus, setTelemetryConsent, completeFirstRun, getPilotSnapshot, updatePilotSettings, updateServiceSettings, restoreService, openCampaign, exportMeasurement, resetMeasurement } from './shared/engine';
import type { TelemetryStatus, PilotSnapshot, EventCounts } from './shared/engine';
import FeedbackForm from './FeedbackForm';
import './FeedbackForm.css';
import './App.css';

import { defaultNotices, noticeOptions, readNoticeSettings } from './shared/notice-settings';
import type { NoticeSettings } from './shared/notice-settings';
const frequencyFields: { key: keyof NoticeSettings; label: string; unit: string }[] = [
  { key: 'dailyLimit', label: 'Maximum notices per 24 hours', unit: '' },
  { key: 'gapMinutes', label: 'Time between notices', unit: 'minutes' },
  { key: 'repeatHours', label: 'Time before repeating a service', unit: 'hours' },
];

const statusLabels = { blocked: 'Reported blocked', partial: 'Partially available', uncertain: 'Access uncertain', available: 'Reported available' };
const sum = (counts: EventCounts, names: (keyof EventCounts)[]) => names.reduce((total, name) => total + (counts[name] || 0), 0);

function App() {
  const [snapshot, setSnapshot] = useState<PilotSnapshot | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryStatus | null>(null);
  const [firstRunConsent, setFirstRunConsent] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const focusAfterOnboarding = useRef(false);
  const campaignSelect = useRef<HTMLSelectElement>(null);
  const feedbackControl = useRef<HTMLButtonElement>(null);
  function closeFeedback() { setShowFeedback(false); requestAnimationFrame(() => feedbackControl.current?.focus()); }
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState(campaigns[0].id);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [exportText, setExportText] = useState('');
  const selected = campaigns.find(item => item.id === selectedId) || campaigns[0];

  useEffect(() => {
    let mounted = true;
    const refresh = () => { void getPilotSnapshot().then(value => { if (mounted) { setSnapshot(value); if (!value.settings.measurementEnabled) setExportText(''); } }).catch(() => { if (mounted) setError('Settings could not be loaded. Close this menu and try again.'); }); };
    const refreshTelemetry = () => { void getTelemetryStatus().then(value => { if (mounted) setTelemetry(value); }).catch(() => { if (mounted) setError('Feedback and usage settings could not be loaded. Reopen this menu to retry.'); }); };
    const changed = (_changes: Record<string, chrome.storage.StorageChange>, area: string) => { if (area === 'local') { refresh(); refreshTelemetry(); } };
    chrome.storage.onChanged.addListener(changed);
    refresh(); refreshTelemetry();
    return () => { mounted = false; chrome.storage.onChanged.removeListener(changed); };
  }, []);

  useEffect(() => {
    if (focusAfterOnboarding.current && telemetry?.firstRunComplete && !busy) {
      focusAfterOnboarding.current = false;
      campaignSelect.current?.focus();
    }
  }, [telemetry?.firstRunComplete, busy]);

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
  const serviceState = snapshot?.services[selected.id];
  return (
    <main className="popup">
      <header className="popup-header"><span className="flag-mark" aria-hidden="true"><i /><i /><i /></span><div><h1>Click for Syria</h1><p>Pilot {chrome.runtime.getManifest().version}</p></div></header>
      {error && <p className="error" role="alert">{error}</p>}
      {!snapshot ? <p className="popup-section" role="status">Loading your settings…</p> : <>
        {telemetry && !telemetry.firstRunComplete && <section className="popup-section onboarding">
          <h2>Advocate as you browse</h2>
          <p>See reported access issues as you browse. Choose any of the 25 services to review the evidence and email the company.</p>
          <p className="muted">You control every advocacy message. Notices can be hidden or switched off anytime.</p>
          <label className="toggle-row"><span>Share limited usage data (optional)</span><input type="checkbox" checked={firstRunConsent} disabled={busy || !telemetry.configured} onChange={event => setFirstRunConsent(event.target.checked)} /></label>
          <p className="muted">PostHog receives a random installation ID, supported service, version, interaction and time. No full URLs, names or email text. This helps us understand whether notices are useful.</p>
          {!telemetry.configured && <p className="muted">Remote measurement is not configured in this build. You can still use the campaigns.</p>}
          <button className="primary" type="button" disabled={busy} onClick={() => { void run(async () => { focusAfterOnboarding.current = true; setTelemetry(await completeFirstRun({ telemetryConsent: firstRunConsent && telemetry.configured })); }, 'You’re ready. Choose a service below or continue browsing.'); }}>Get started</button>
        </section>}
        <section className="popup-section">
          <h2>Choose where to act</h2>
          <label className="field-label" htmlFor="campaign-select">Service</label>
          <select ref={campaignSelect} id="campaign-select" value={selected.id} onChange={event => { setSelectedId(event.target.value); setShowFeedback(false); setStatus(''); }}>
            {campaigns.map(item => <option key={item.id} value={item.id}>{item.service}</option>)}
          </select>
          <span className={`access-status status-${selected.status}`}>{statusLabels[selected.status]}</span>
          <h3>{selected.title}</h3><p className="muted">{selected.noticeText || selected.summary}</p>
          <div className="button-stack">
            <button type="button" className="primary" disabled={busy || !preferences!.enabled || serviceState?.hidden} onClick={() => { void run(() => openCampaign(selected.id), `Opening ${selected.service}. The campaign will open on its page.`); }}>Email {selected.service}</button>
            {!preferences!.enabled && <p className="muted">Enable notices in Settings and feedback to open an on-page campaign. Evidence reports remain available below.</p>}
            <details className="settings-details" onToggle={event => { if (event.currentTarget.open) void trackLocalEvent(selected.id, 'evidence_opened').catch(() => undefined); }}><summary>Evidence summary</summary><p className="muted">{selected.summary}</p><p className="muted">Checked {selected.checkedAt}. Access can vary by feature and person.</p><a href={selected.reportUrl} onClick={() => { void trackLocalEvent(selected.id, 'report_opened').catch(() => undefined); }} target="_blank" rel="noreferrer">Read current access report</a></details>
            {serviceState?.hidden ? <><p className="muted">Hidden on {selected.service}.</p><button type="button" className="secondary" disabled={busy} onClick={() => { void run(() => restoreService(selected.id), `${selected.service} restored. Use View campaign to open it now.`); }}>Restore {selected.service}</button></> : <button type="button" className="text-button" disabled={busy} onClick={() => { void run(() => updateServiceSettings(selected.id, { hidden: true }), `Hidden on ${selected.service} until you restore it.`); }}>Hide on {selected.service}</button>}
          </div>
        </section>
        <details className="popup-options"><summary>Settings and feedback</summary>
        <section className="popup-section">
          <label className="toggle-row"><span>Campaign notices enabled</span><input type="checkbox" checked={preferences!.enabled} disabled={busy} onChange={event => { void run(() => updatePilotSettings({ enabled: event.target.checked })); }} /></label>
          <fieldset className="notice-frequency"><legend>Notice frequency</legend>
            {frequencyFields.map(({ key, label, unit }) => <label key={key}>{label}
              <select value={noticeSettings[key]} disabled={busy} onChange={event => {
                const value = Number(event.target.value);
                void run(() => updatePilotSettings({ notices: { ...noticeSettings, [key]: value } }), 'Notice frequency saved.');
              }}>{noticeOptions[key].map(value => <option key={value} value={value}>{value === 0 ? 'No minimum' : `${value} ${value === 1 ? unit.replace(/s$/, '') : unit}`.trim()}</option>)}</select>
            </label>)}
            <button className="text-button" type="button" disabled={busy} onClick={() => { void run(() => updatePilotSettings({ notices: defaultNotices }), 'Default frequency restored.'); }}>Restore default frequency</button>
          </fieldset>
        </section>
        <details className="popup-section settings-details">
          <summary>Your email signature</summary>
          <label className="field-label" htmlFor="popup-name">Your name <span className="muted">(optional)</span></label>
          <input id="popup-name" type="text" autoComplete="name" maxLength={80} value={draftName ?? preferences!.name} onChange={event => { setDraftName(event.target.value); setStatus(''); }} />
          <div className="save-line"><button type="button" className="secondary" onClick={() => { void saveName(); }} disabled={draftName === null || busy}>Save name</button><span className="muted">{draftName !== null ? 'Not saved yet.' : ''}</span></div>
          <p className="muted">Saved only on this device for emails you review. Leaving it blank is fine.</p>
        </details>
        <section className="popup-section">
          <h2>Help us learn</h2>
          {telemetry?.firstRunComplete && <label className="toggle-row"><span>Share limited usage data</span><input type="checkbox" checked={telemetry?.consent || false} disabled={busy || !telemetry?.configured} onChange={event => { const enabled = event.target.checked; void run(async () => { setTelemetry(await setTelemetryConsent(enabled)); }, enabled ? 'Usage sharing is on.' : 'Usage sharing is off. Unsent usage events and the installation ID were cleared.'); }} /></label>}
          <p className="muted">Optional. PostHog receives a random installation ID, supported service, version, interaction and time. No full browsing URLs, names or email text. Turning this off clears unsent usage events. Feedback you deliberately submit is separate.</p>
          <p className="muted" role="status">{!telemetry ? 'Loading delivery status…' : !telemetry.configured ? 'Remote measurement and feedback are not configured in this build.' : `${telemetry.consent ? 'Usage sharing on.' : 'Usage sharing off.'} ${telemetry.pendingEvents} usage event(s) and ${telemetry.pendingFeedback} feedback submission(s) waiting. ${telemetry.lastDelivery === 'retrying' ? 'Delivery will retry automatically.' : telemetry.lastDelivery === 'error' ? 'Delivery encountered an error; campaigns still work.' : telemetry.lastDelivery === 'accepted' ? 'Last delivery accepted by PostHog.' : 'No delivery yet.'}`}</p>
          <button ref={feedbackControl} className="secondary" type="button" onClick={() => { if (!showFeedback) void trackLocalEvent(selected.id, 'feedback_opened').catch(() => undefined); setShowFeedback(value => !value); }}>{showFeedback ? 'Close feedback' : 'Give feedback'}</button>
          {showFeedback && <FeedbackForm campaignId={selected.id} serviceName={selected.service} source="popup" onClose={closeFeedback} />}
        </section>
        <details className="popup-section settings-details">
          <summary>Optional local usage counts</summary>
          <label className="toggle-row"><span>Keep usage counts on this device</span><input type="checkbox" checked={preferences!.measurementEnabled} disabled={busy} onChange={event => { const enabled = event.target.checked; void run(async () => { const next = await updatePilotSettings({ measurementEnabled: enabled }); setExportText(''); return next; }, enabled ? 'Local counts stay on this device. Usage sharing is controlled separately.' : 'Local counting is off and previous counts were cleared.'); }} /></label>
          <p className="muted">Optional. Count supported-service visits, notices and actions by service and version for up to 30 days. No full URLs, names or email text. Turning this off clears the counts.</p>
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
              <div><dt>Dismissals</dt><dd>{counts.dismissed || 0}</dd></div>
              <div><dt>Action attempts</dt><dd>{sum(counts, ['draft_launch_requested', 'message_copy_requested', 'report_opened', 'report_link_copy_requested'])}</dd></div>
            </dl></div>)}</div>)}
            {Object.keys(snapshot.measurement.counts).length === 0 && <p className="muted">No counts in this observation window.</p>}
            <div className="save-line"><button type="button" className="secondary" disabled={busy} onClick={() => { void prepareExport(); }}>Prepare export</button><button type="button" className="text-button" disabled={busy} onClick={() => { void run(async () => { const next = await resetMeasurement(); setExportText(''); return next; }, 'Counts cleared. A new observation window starts now if counting is enabled.'); }}>Clear counts</button></div>
            {exportText && <><label className="field-label" htmlFor="measurement-export">Your export</label><textarea id="measurement-export" readOnly value={exportText} rows={7} /><button type="button" className="secondary" onClick={downloadExport}>Download JSON</button><p className="muted">Nothing is shared automatically. You can send this file with your feedback if you choose.</p></>}
          </details>
        </details>
        </details>
      </>}
      {status && <p className="popup-status" role="status">{status}</p>}
      <footer className="popup-footer"><p>Advocacy messages are never sent automatically. Service access is based on cited reports, not a test of your connection.</p><nav aria-label="Help"><a href={feedbackUrl} target="_blank" rel="noreferrer">Give feedback</a><a href={`${pilotSiteUrl}/#install`} target="_blank" rel="noreferrer">Installation help</a><a href={`${pilotSiteUrl}/#privacy`} target="_blank" rel="noreferrer">Privacy</a></nav></footer>
    </main>
  );
}
export default App;
