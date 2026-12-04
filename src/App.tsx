import { useEffect, useState } from 'react';
import { campaigns } from './shared/campaigns';
import { feedbackUrl, pilotSiteUrl } from './shared/pilot';
import { getPilotSnapshot, updatePilotSettings, updateServiceSettings, restoreService, openCampaign, exportMeasurement, resetMeasurement } from './shared/engine';
import type { PilotSnapshot, EventCounts } from './shared/engine';
import './App.css';

const statusLabels = { blocked: 'Reported blocked', partial: 'Partially available', uncertain: 'Access uncertain', available: 'Reported available' };
const sum = (counts: EventCounts, names: (keyof EventCounts)[]) => names.reduce((total, name) => total + (counts[name] || 0), 0);

function App() {
  const [snapshot, setSnapshot] = useState<PilotSnapshot | null>(null);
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
    const changed = (_changes: Record<string, chrome.storage.StorageChange>, area: string) => { if (area === 'local') refresh(); };
    chrome.storage.onChanged.addListener(changed);
    refresh();
    return () => { mounted = false; chrome.storage.onChanged.removeListener(changed); };
  }, []);

  async function run(action: () => Promise<PilotSnapshot | void>, message = '') {
    if (busy) return;
    setBusy(true); setError(''); setStatus('');
    try { const next = await action(); if (next) setSnapshot(next); setStatus(message); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'This change could not be saved. Try again.'); }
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
  const serviceState = snapshot?.services[selected.id];
  return (
    <main className="popup">
      <header className="popup-header"><span className="flag-mark" aria-hidden="true"><i /><i /><i /></span><div><h1>Click for Syria</h1><p>Pilot {chrome.runtime.getManifest().version}</p></div></header>
      {error && <p className="error" role="alert">{error}</p>}
      {!snapshot ? <p className="popup-section" role="status">Loading your settings…</p> : <>
        <section className="popup-section">
          <label className="toggle-row"><span>Campaign notices enabled</span><input type="checkbox" checked={preferences!.enabled} disabled={busy} onChange={event => { void run(() => updatePilotSettings({ enabled: event.target.checked })); }} /></label>
          <p className="muted">Quiet opportunities on services you visit. At most 3 notices a day, 30 minutes apart, and once per service in 24 hours.</p>
        </section>
        <section className="popup-section">
          <h2>Explore {campaigns.length} services</h2>
          <label className="field-label" htmlFor="campaign-select">Choose a service</label>
          <select id="campaign-select" value={selected.id} onChange={event => { setSelectedId(event.target.value); setStatus(''); }}>
            {campaigns.map(item => <option key={item.id} value={item.id}>{item.service}</option>)}
          </select>
          <span className={`access-status status-${selected.status}`}>{statusLabels[selected.status]}</span>
          <h3>{selected.title}</h3>
          <div className="button-stack">
            <button type="button" className="primary" disabled={busy || !preferences!.enabled} onClick={() => { void run(() => openCampaign(selected.id), `Opening ${selected.service}. The campaign will open on its page.`); }}>View campaign on {selected.service}</button>
            {!preferences!.enabled && <p className="muted">Enable notices above to open an on-page campaign. Evidence reports remain available below.</p>}
            <details className="settings-details"><summary>Evidence summary</summary><p className="muted">{selected.summary}</p><p className="muted">Checked {selected.checkedAt}. Access can vary by feature and person.</p><a href={selected.reportUrl} target="_blank" rel="noreferrer">Read current access report</a></details>
            {serviceState?.hidden ? <><p className="muted">Hidden on {selected.service}.</p><button type="button" className="secondary" disabled={busy} onClick={() => { void run(() => restoreService(selected.id), `${selected.service} restored. Use View campaign to open it now.`); }}>Restore {selected.service}</button></> : <button type="button" className="text-button" disabled={busy} onClick={() => { void run(() => updateServiceSettings(selected.id, { hidden: true }), `Hidden on ${selected.service} until you restore it.`); }}>Hide on {selected.service}</button>}
          </div>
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
          <label className="toggle-row"><span>Keep usage counts on this device</span><input type="checkbox" checked={preferences!.measurementEnabled} disabled={busy} onChange={event => { const enabled = event.target.checked; void run(async () => { const next = await updatePilotSettings({ measurementEnabled: enabled }); setExportText(''); return next; }, enabled ? 'Local counting is on. Nothing is uploaded.' : 'Local counting is off and previous counts were cleared.'); }} /></label>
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
        </section>
      </>}
      {status && <p className="popup-status" role="status">{status}</p>}
      <footer className="popup-footer"><p>Nothing is sent automatically. Service access is based on cited reports, not a test of your connection.</p><nav aria-label="Help"><a href={feedbackUrl} target="_blank" rel="noreferrer">Give feedback</a><a href={`${pilotSiteUrl}/#install`} target="_blank" rel="noreferrer">Installation help</a><a href={`${pilotSiteUrl}/#privacy`} target="_blank" rel="noreferrer">Privacy</a></nav></footer>
    </main>
  );
}
export default App;
