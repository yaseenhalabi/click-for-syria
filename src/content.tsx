import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
import { campaign } from './shared/campaign';
import { feedbackUrl, readPreferences, usePreferences } from './shared/pilot';
import type { Preferences } from './shared/pilot';
import styles from './pilot.css?inline';

// eslint-disable-next-line react-refresh/only-export-components -- Content script mounts directly into its Shadow DOM.
function CampaignNotice({ initial }: { initial: Preferences }) {
  const { preferences, updatePreferences, error } = usePreferences(initial);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [nameSaving, setNameSaving] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  const [focusReturn, requestFocusReturn] = useState(0);
  const [view, setView] = useState<'notice' | 'campaign' | 'email'>('notice');
  const [status, setStatus] = useState('');
  const [handoffBusy, setHandoffBusy] = useState(false);
  const [copyBusy, setCopyBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const messageField = useRef<HTMLTextAreaElement>(null);
  const opening = useRef(false);
  const copyPending = useRef(false);
  const buttonTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (view !== 'notice') heading.current?.focus();
    else if (focusReturn > 0) launcher.current?.focus();
  }, [view, focusReturn]);

  useEffect(() => () => { if (buttonTimer.current) clearTimeout(buttonTimer.current); }, []);

  function openCampaign() {
    void updatePreferences({ minimized: false });
    setView('campaign');
    setStatus('');
  }

  async function minimize() {
    if (await updatePreferences({ minimized: true })) {
      setView('notice');
      requestFocusReturn(current => current + 1);
    }
  }

  async function hide() {
    if (await updatePreferences({ hidden: true })) setView('notice');
  }

  const name = draftName ?? preferences.name;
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
  const emailBody = campaign.emailBody + (name.trim() ? `\n\n${name.trim()}` : '');
  const completeMessage = `To: ${campaign.recipient.email}\nSubject: ${campaign.emailSubject}\n\n${emailBody}`;

  function openDraft() {
    if (opening.current) return;
    opening.current = true;
    setHandoffBusy(true);
    const params = new URLSearchParams({ view: 'cm', fs: '1', to: campaign.recipient.email, su: campaign.emailSubject, body: emailBody });
    try {
      const draft = window.open(`https://mail.google.com/mail/?${params.toString()}`, '_blank');
      if (draft) {
        draft.opener = null;
        setStatus('Draft requested. Review and edit it in Gmail, then send only if you choose. If Gmail did not load, copy the message below.');
      } else {
        setStatus('Gmail could not be opened. Allow a new tab, or copy the message into your email app. Nothing was sent.');
      }
    } catch {
      setStatus('Gmail could not be opened. Copy the message into your email app. Nothing was sent.');
    }
    buttonTimer.current = setTimeout(() => { opening.current = false; setHandoffBusy(false); }, 900);
  }

  async function copyMessage() {
    if (copyPending.current) return;
    copyPending.current = true;
    setCopyBusy(true);
    try {
      await navigator.clipboard.writeText(completeMessage);
      setStatus('Message copied, including the recipient and subject. Paste it into your email app and review it before sending.');
    } catch {
      setStatus('Copy was blocked by the browser. Select the message below and copy it with your keyboard or context menu.');
      messageField.current?.focus();
      messageField.current?.select();
    } finally {
      copyPending.current = false;
      setCopyBusy(false);
    }
  }

  if (!preferences.enabled || preferences.hidden) return null;

  if (preferences.minimized && view === 'notice') {
    return <aside className="cfs-launcher" aria-label="Click for Syria"><button ref={launcher} className="cfs-launch-button" onClick={openCampaign}><span className="cfs-dot" aria-hidden="true" />Click for Syria</button><button className="cfs-dismiss" onClick={hide} aria-label={`Hide campaign on ${campaign.service}`} title={`Hide on ${campaign.service}`}>×</button>{error && <p className="cfs-error" role="alert">{error}</p>}</aside>;
  }

  if (view === 'notice') {
    return <aside className="cfs-notice" aria-label="Click for Syria campaign notice">
      <div className="cfs-brand-row"><span className="cfs-brand"><span className="cfs-dot" aria-hidden="true" />Click for Syria</span><button className="cfs-dismiss" onClick={minimize} aria-label="Minimize campaign notice" title="Minimize">×</button></div>
      <h2>{campaign.title}</h2><p>A small action for digital access in Syria. Read the evidence and decide whether to help.</p>
      <button ref={launcher} className="cfs-primary" onClick={openCampaign}>Review campaign</button>
      <button className="cfs-link-button cfs-hide-link" onClick={hide}>Hide on {campaign.service}</button>
      {error && <p className="cfs-error" role="alert">{error}</p>}
    </aside>;
  }

  return <section className="cfs-panel" role="dialog" aria-modal="false" aria-labelledby="cfs-heading" onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); minimize(); } }}>
    <header className="cfs-panel-header"><span className="cfs-brand"><span className="cfs-dot" aria-hidden="true" />Click for Syria</span><button className="cfs-dismiss" onClick={minimize} aria-label="Close campaign" title="Close">×</button></header>
    <div className="cfs-panel-body">
      {view === 'campaign' ? <>
        <h2 id="cfs-heading" ref={heading} tabIndex={-1}>{campaign.title}</h2>
        <p className="cfs-lead">{campaign.summary}</p>
        <div className="cfs-request"><h3>The request</h3><p>{campaign.request}</p></div>
        <h3>Why this contact?</h3><p><strong>{campaign.recipient.name}</strong><br /><span className="cfs-address">{campaign.recipient.email}</span></p><p>{campaign.recipient.reason} <a href={campaign.recipient.sourceUrl} target="_blank" rel="noreferrer">Verify the contact</a></p>
        <details className="cfs-evidence"><summary>Evidence and limitations</summary><p className="cfs-small">Checked {campaign.checkedAt}</p><ul>{campaign.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.label}</a></li>)}</ul><p>{campaign.limitations}</p></details>
        <p className="cfs-note">This notice appears because you are visiting {campaign.service}. It does not detect your location or whether your access is blocked.</p>
        <button className="cfs-primary" onClick={() => { setView('email'); setStatus(''); }}>Review email</button>
        <p className="cfs-small">You control the message. Nothing is sent automatically.</p>
      </> : <>
        <button className="cfs-link-button cfs-back" onClick={() => { setView('campaign'); setStatus(''); }}>Back to campaign</button>
        <h2 id="cfs-heading" ref={heading} tabIndex={-1}>Review your email</h2>
        <p>Read the full message below. You can edit it in Gmail or your own email app before deciding whether to send.</p>
        <label className="cfs-label" htmlFor="cfs-name">Your name <span className="cfs-small">(optional)</span></label>
        <input id="cfs-name" className="cfs-input" type="text" autoComplete="name" maxLength={80} value={name} onChange={event => { setDraftName(event.target.value); setNameSaved(false); }} />
        <div className="cfs-save-line"><button className="cfs-secondary" onClick={() => { void saveName(); }} disabled={draftName === null || nameSaving}>{nameSaving ? 'Saving…' : 'Save name'}</button><span className="cfs-small" aria-live="polite">{draftName !== null ? 'Not saved yet.' : nameSaved ? 'Name saved.' : ''}</span></div>
        <p className="cfs-small">Choose Save name to keep it on this device for next time. Leave blank to omit your signature.</p>
        <label className="cfs-label" htmlFor="cfs-message">Recipient, subject and message</label>
        <textarea ref={messageField} id="cfs-message" className="cfs-message" readOnly rows={13} value={completeMessage} />
        <div className="cfs-actions"><button className="cfs-primary" onClick={openDraft} disabled={handoffBusy}>{handoffBusy ? 'Opening Gmail…' : 'Open Gmail draft'}</button><button className="cfs-secondary" onClick={() => { void copyMessage(); }} disabled={copyBusy}>{copyBusy ? 'Copying…' : 'Copy message'}</button></div>
        <div className="cfs-status" role="status" aria-live="polite">{status}</div>
        <p className="cfs-small">Opening a draft or copying text does not send an email.</p>
      </>}
      {error && <p className="cfs-error" role="alert">{error}</p>}
    </div>
    <footer className="cfs-panel-footer"><a href={feedbackUrl} target="_blank" rel="noreferrer">Give feedback</a><button className="cfs-link-button" onClick={hide}>Hide on {campaign.service}</button><p>No usage analytics. Feedback is voluntary.</p></footer>
  </section>;
}

async function mountNotice() {
  if (document.getElementById('click-for-syria-host')) return;
  const initial = await readPreferences();
  if (document.getElementById('click-for-syria-host')) return;
  const host = document.createElement('div');
  host.id = 'click-for-syria-host';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = styles;
  shadow.appendChild(style);
  const container = document.createElement('div');
  shadow.appendChild(container);
  document.body.appendChild(host);
  createRoot(container).render(<CampaignNotice initial={initial} />);
}

void mountNotice().catch(() => {
  // An extension update invalidates old content-script contexts; a reload reinstates it.
});
