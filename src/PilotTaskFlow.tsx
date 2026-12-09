import { useState } from 'react';
import { campaigns } from './shared/campaigns';
import { trackLocalEvent } from './shared/engine';
import { startPilotTask, finishPilotTask } from './shared/telemetry';
import type { TelemetryStatus } from './shared/telemetry-types';
import PopupDraft from './PopupDraft';

export default function PilotTaskFlow({ telemetry, signature, onStatus, onFeedback }: {
  telemetry: TelemetryStatus; signature: string; onStatus: (status: TelemetryStatus) => void; onFeedback: () => void;
}) {
  const task = telemetry.task;
  const [mode, setMode] = useState<'independent' | 'guided'>('independent');
  const [qa, setQa] = useState(false);
  const [selectedId, setSelectedId] = useState(campaigns[0].id);
  const selected = campaigns.find(item => item.id === selectedId)!;
  const [route, setRoute] = useState<'email' | 'report' | null>(null);
  const [body, setBody] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [help, setHelp] = useState<'unknown' | 'none' | 'some' | 'unsure'>('unknown');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(work: () => Promise<void>) {
    setBusy(true); setError('');
    try { await work(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'The task could not be saved.'); }
    finally { setBusy(false); }
  }
  async function chooseRoute(next: 'email' | 'report') {
    await trackLocalEvent(selected.id, 'campaign_opened', undefined, task!.id);
    if (next === 'email') await trackLocalEvent(selected.id, 'email_previewed', undefined, task!.id);
    setBody(selected.emailBody || ''); setRoute(next);
  }
  return <section className="popup-section">
    <h2 tabIndex={-1}>Optional pilot task</h2>
    <p>Prepare an action for a company you choose. Review the draft or report destination. Stop before sending an email or submitting a report.</p>
    <p className="muted">You may stop at any time. {telemetry.consent ? 'Usage sharing records task steps, completion, and your help response without the company or message. Usefulness feedback has separate consent.' : 'Usage sharing is off. The task works locally; its results will not be uploaded or backfilled if you opt in later.'} Task progress stays on this device for up to 24 hours.</p>
    {error && <p role="alert" className="error">{error}</p>}
    {task && task.outcome !== 'active' && <div role="status">
      <p>{task.outcome === 'incomplete' ? 'Attempt ended incomplete.' : 'Attempt finished.'} Software preparation: {task.action ? 'recorded' : 'not recorded'}. Review confirmation: {task.reviewed ? 'yes, self-reported' : 'not confirmed'}. Help: {task.help === 'none' ? 'none, self-reported' : task.help === 'some' ? 'needed, self-reported' : 'unknown or unsure'}.</p>
      <p className="muted">This cannot verify sending, comprehension, or researcher-observed success. A new attempt is a retry, not a replacement for this outcome.</p>
      <button className="secondary" onClick={onFeedback}>Share usefulness or reminder feedback</button>
    </div>}
    {(!task || task.outcome !== 'active') ? <>
      <label className="field-label" htmlFor="pilot-mode">How will you try the task?</label>
      <select id="pilot-mode" value={mode} onChange={event => setMode(event.target.value as typeof mode)}>
        <option value="independent">Independent, without coaching</option><option value="guided">Guided, with someone helping</option>
      </select>
      <label className="toggle-row"><span>I am a developer or synthetic tester (exclude this task)</span><input type="checkbox" checked={qa} onChange={event => setQa(event.target.checked)} /></label>
      <button className="primary" disabled={busy} onClick={() => { void run(async () => {
        onStatus(await startPilotTask(mode, qa)); setRoute(null); setReviewed(false); setHelp('unknown');
      }); }}>{task ? 'Start another attempt' : 'Start optional task'}</button>
    </> : <>
      <p className="muted">Mode: {task.mode}. {task.attempt > 0 ? `Recorded attempt ${task.attempt}.` : 'Local-only attempt.'} Closing this menu leaves the attempt incomplete until you finish it; it expires after 24 hours.</p>
      {!route && <>
        <label className="field-label" htmlFor="pilot-company">Choose a company</label>
        <select id="pilot-company" value={selectedId} onChange={event => setSelectedId(event.target.value)}>{campaigns.map(item => <option key={item.id} value={item.id}>{item.service}</option>)}</select>
        <div className="draft-actions"><button className="primary" disabled={busy || !selected.emailBody} onClick={() => { void run(() => chooseRoute('email')); }}>Prepare an email</button>
        <button className="secondary" disabled={busy} onClick={() => { void run(() => chooseRoute('report')); }}>Review report route</button></div>
      </>}
      {route === 'email' && <PopupDraft campaign={selected} body={body} signature={signature} onEdit={setBody} taskId={task.id} />}
      {route === 'report' && <div><h3>Access report</h3><p>{selected.summary}</p>
        <a href={selected.reportUrl} target="_blank" rel="noreferrer" onClick={() => { void trackLocalEvent(selected.id, 'report_opened', undefined, task.id).catch(() => setError('Task step could not be saved.')); }}>Open access report</a>
        <button className="secondary" onClick={() => { void run(async () => {
          await trackLocalEvent(selected.id, 'report_link_copy_requested', undefined, task.id);
          try { await navigator.clipboard.writeText(selected.reportUrl); }
          catch { await trackLocalEvent(selected.id, 'product_error', 'clipboard_unavailable', task.id); throw new Error('Copy was blocked. You can open the report instead.'); }
          await trackLocalEvent(selected.id, 'report_link_copied', undefined, task.id);
        }); }}>Copy report link</button>
      </div>}
      <p role="status">Software preparation: {task.action ? 'recorded' : 'not yet recorded'}. Opening a draft is a request, not proof it loaded or was sent.</p>
      <label className="toggle-row"><span>I reviewed the draft or understand the report destination (my own confirmation)</span><input type="checkbox" checked={reviewed} onChange={event => setReviewed(event.target.checked)} /></label>
      <label className="field-label" htmlFor="pilot-help">Did you need help?</label>
      <select id="pilot-help" value={help} onChange={event => setHelp(event.target.value as typeof help)}><option value="unknown">Choose a response</option><option value="none">No help needed</option><option value="some">I needed help</option><option value="unsure">I am not sure</option></select>
      <div className="draft-actions"><button className="primary" disabled={busy || help === 'unknown'} onClick={() => { void run(async () => { onStatus(await finishPilotTask(task.id, reviewed, help, false)); setRoute(null); }); }}>Finish attempt</button>
      <button className="text-button" disabled={busy} onClick={() => { void run(async () => { onStatus(await finishPilotTask(task.id, reviewed, help, true)); setRoute(null); }); }}>End incomplete</button></div>
    </>}
  </section>;
}
