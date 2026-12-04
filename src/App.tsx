import { useState } from 'react';
import { campaign } from './shared/campaign';
import { feedbackUrl, pilotSiteUrl, usePreferences } from './shared/pilot';
import './App.css';

function App() {
  const { preferences, updatePreferences, error } = usePreferences();
  const [draftName, setDraftName] = useState<string | null>(null);
  const [nameSaving, setNameSaving] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  async function saveName() {
    if (draftName === null || nameSaving) return;
    const value = draftName;
    setNameSaving(true);
    if (await updatePreferences({ name: value })) {
      setDraftName(current => current === value ? null : current);
      setNameSaved(true);
    }
    setNameSaving(false);
  }
  return (
    <main className="popup">
      <header className="popup-header"><span className="flag-mark" aria-hidden="true"><i /><i /><i /></span><div><h1>Click for Syria</h1><p>Pilot {chrome.runtime.getManifest().version}</p></div></header>
      <section className="popup-section">
        <label className="toggle-row"><span>Campaign notices enabled</span><input type="checkbox" checked={preferences.enabled} onChange={event => { void updatePreferences({ enabled: event.target.checked }); }} /></label>
        <p className="muted">Show a small notice on {campaign.service}. Turning this off also closes notices on open pages.</p>
      </section>
      <section className="popup-section">
        <h2>Your campaign</h2>
        <p>{campaign.title}</p>
        {preferences.hidden ? <><p className="muted">Hidden on {campaign.service}. Restore it here at any time.</p><button type="button" className="primary" onClick={() => { void updatePreferences({ hidden: false, minimized: false, enabled: true }); }}>Restore campaign notice</button></> : <div className="button-stack"><a className="primary" href={campaign.serviceUrl} target="_blank" rel="noreferrer">Visit {campaign.service}</a><button type="button" className="text-button" onClick={() => { void updatePreferences({ hidden: true }); }}>Hide on {campaign.service}</button></div>}
      </section>
      <section className="popup-section">
        <label className="field-label" htmlFor="popup-name">Your name <span className="muted">(optional)</span></label>
        <input id="popup-name" type="text" autoComplete="name" maxLength={80} value={draftName ?? preferences.name} onChange={event => { setDraftName(event.target.value); setNameSaved(false); }} />
        <div className="save-line"><button type="button" className="secondary" onClick={() => { void saveName(); }} disabled={draftName === null || nameSaving}>{nameSaving ? 'Saving…' : 'Save name'}</button><span className="muted" role="status">{draftName !== null ? 'Not saved yet.' : nameSaved ? 'Name saved.' : ''}</span></div>
        <p className="muted">Choose Save name to keep it on this device for your email signature. Leaving it blank is fine.</p>
      </section>
      {error && <p className="error" role="alert">{error}</p>}
      <footer className="popup-footer"><p>No usage analytics are collected in this pilot. Feedback is voluntary. Nothing is sent automatically.</p><nav aria-label="Help"><a href={feedbackUrl} target="_blank" rel="noreferrer">Give feedback</a><a href={`${pilotSiteUrl}/#install`} target="_blank" rel="noreferrer">Installation help</a><a href={`${pilotSiteUrl}/#privacy`} target="_blank" rel="noreferrer">Privacy</a></nav></footer>
    </main>
  );
}

export default App;
