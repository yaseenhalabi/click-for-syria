import Icon from './Icon';
import { useRef, useState } from 'react';
import type { Campaign } from './shared/campaigns';
import { prepareEmail } from './shared/email';
import { trackLocalEvent } from './shared/engine';

interface Props { campaign: Campaign; body: string; signature: string; onEdit: (body: string) => void; taskId?: string }

export default function PopupDraft({ campaign, body, signature, onEdit, taskId }: Props) {
  const email = prepareEmail(campaign, body, signature);
  const [status, setStatus] = useState('');
  const [manualCopy, setManualCopy] = useState(false);
  const copyField = useRef<HTMLTextAreaElement>(null);
  function track(event: Parameters<typeof trackLocalEvent>[1], errorCode?: Parameters<typeof trackLocalEvent>[2]) {
    void trackLocalEvent(campaign.id, event, errorCode, taskId).catch(() => undefined);
  }
  async function openGmail() {
    track('draft_launch_requested');
    try {
      await chrome.tabs.create({ url: email.gmailUrl });
    } catch {
      track('product_error', 'draft_blocked');
      setStatus('Gmail could not open. Use Copy email to send from another app.');
    }
  }
  async function copy() {
    track('message_copy_requested');
    try {
      await navigator.clipboard.writeText(email.text);
      track('message_copied');
      setStatus('Email copied with its recipient and subject.');
    } catch {
      track('product_error', 'clipboard_unavailable');
      setManualCopy(true);
      setStatus('Select the email below and copy it into your email app.');
      requestAnimationFrame(() => { copyField.current?.focus(); copyField.current?.select(); });
    }
  }
  return <section className="popup-section">
    <h2 tabIndex={-1}>Email {campaign.service}</h2>
    <p className="muted">{campaign.noticeText}</p>
    <details className="settings-details draft-sources" onToggle={event => { if (event.currentTarget.open) track('evidence_opened'); }}>
      <summary>Why this request?</summary>
      <p>{campaign.summary}</p><p>{campaign.recipient?.reason}</p>
      <a href={campaign.reportUrl} target="_blank" rel="noreferrer" onClick={() => track('report_opened')}>Read access report</a>
    </details>
    <dl className="draft-envelope"><dt>To</dt><dd>{campaign.recipient?.email}</dd><dt>Subject</dt><dd>{campaign.emailSubject}</dd></dl>
    <label className="field-label" htmlFor="draft-body">Your message</label>
    <textarea id="draft-body" rows={6} value={body} onChange={event => { onEdit(event.target.value); setStatus(''); }} />
    {signature && <p className="muted">Signed as {signature}</p>}
    <footer className="draft-delivery">
      <div className="draft-actions">
        <button className="primary" disabled={!body.trim()} onClick={openGmail}><Icon name="mail" size={16} />Open Gmail draft</button>
        <button className="secondary" disabled={!body.trim()} onClick={copy}><Icon name="copy" size={16} />Copy email</button>
      </div>
      <p className="muted draft-hint">Opening a draft shares the recipient, subject, edited message and any signature with Gmail. You choose whether to send it.</p>
      {status && <p role="status">{status}</p>}
    </footer>
    {manualCopy && <textarea ref={copyField} aria-label="Complete email to copy" readOnly value={email.text} />}
  </section>;
}
