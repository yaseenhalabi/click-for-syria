import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
import type { Campaign } from './shared/campaigns';
import { findCampaignForHostname } from './shared/matching';
import { claimFeedbackPrompt, registerVisit, requestNotice, trackLocalEvent } from './shared/engine';
import type { EventName } from './shared/engine';
import type { ProductErrorCode } from './shared/telemetry-types';
import { readPreferences, usePreferences } from './shared/pilot';
import type { Preferences } from './shared/pilot';
import styles from './pilot.css?inline';
import FeedbackForm from './FeedbackForm';
import type { FeedbackSource } from './FeedbackForm';
import feedbackStyles from './FeedbackForm.css?inline';

// eslint-disable-next-line react-refresh/only-export-components -- Content script mounts directly into its Shadow DOM.
function CampaignNotice({ initial, campaign }: { initial: Preferences; campaign: Campaign }) {
  const { preferences, updatePreferences, error } = usePreferences(initial, campaign.id);
  const [admitted, setAdmitted] = useState(false);
  const [engineError, setEngineError] = useState('');
  const activeVisit = useRef(false);
  const impressionReported = useRef(false);
  const previousConsent = useRef(initial.measurementEnabled);
  const previousVisibility = useRef({ enabled: initial.enabled, hidden: initial.hidden });
  const reportLinkField = useRef<HTMLInputElement>(null);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [nameSaving, setNameSaving] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  const [focusReturn, requestFocusReturn] = useState(0);
  const [view, setView] = useState<'notice' | 'campaign' | 'email' | 'feedback'>('notice');
  const [status, setStatus] = useState('');
  const [feedbackSource, setFeedbackSource] = useState<FeedbackSource>('campaign');
  const [feedbackInvitation, setFeedbackInvitation] = useState(false);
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

  const track = (event: EventName, code?: ProductErrorCode) => { void trackLocalEvent(campaign.id, event, code).catch(() => undefined); };

  useEffect(() => { if (error) void trackLocalEvent(campaign.id, 'product_error', 'settings_failed').catch(() => undefined); }, [error, campaign.id]);

  useEffect(() => {
    let disposed = false;
    const beginVisit = async () => {
      if (document.visibilityState !== 'visible' || activeVisit.current) return;
      activeVisit.current = true;
      try {
        await registerVisit(campaign.id).catch(() => undefined);
        const decision = await requestNotice(campaign.id);
        if (disposed) return;
        setAdmitted(decision.show);
        if (decision.explicit) {
          setView('campaign');
          void trackLocalEvent(campaign.id, 'campaign_opened').catch(() => undefined);
        }
      } catch {
        if (!disposed) {
          setEngineError('The campaign could not be loaded. Reload this page to try again.');
          void trackLocalEvent(campaign.id, 'product_error', 'notice_failed').catch(() => undefined);
        }
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible' && activeVisit.current) void registerVisit(campaign.id).catch(() => undefined);
      void beginVisit();
    };
    const showCampaign = (message: { type?: string; campaignId?: string; expanded?: boolean }, _sender: chrome.runtime.MessageSender, sendResponse: (value: unknown) => void) => {
      if (message.type !== 'PILOT_SHOW_CAMPAIGN' || message.campaignId !== campaign.id) return;
      setAdmitted(true);
      setView(message.expanded ? 'campaign' : 'notice');
      if (message.expanded) void trackLocalEvent(campaign.id, 'campaign_opened').catch(() => undefined);
      sendResponse(true);
    };
    chrome.runtime.onMessage.addListener(showCampaign);
    document.addEventListener('visibilitychange', onVisible);
    void beginVisit();
    return () => { disposed = true; document.removeEventListener('visibilitychange', onVisible); chrome.runtime.onMessage.removeListener(showCampaign); };
  }, [campaign]);

  useEffect(() => {
    if (preferences.measurementEnabled && !previousConsent.current) impressionReported.current = false;
    if (preferences.measurementEnabled && !previousConsent.current && document.visibilityState === 'visible') {
      void registerVisit(campaign.id).then(() => {
        if (admitted && view === 'notice' && preferences.enabled && !preferences.hidden) return trackLocalEvent(campaign.id, 'notice_impression');
        if (!admitted) return requestNotice(campaign.id).then(() => undefined);
      }).catch(() => undefined);
    }
    previousConsent.current = preferences.measurementEnabled;
  }, [preferences.measurementEnabled, preferences.enabled, preferences.hidden, campaign, admitted, view]);

  useEffect(() => {
    const previous = previousVisibility.current;
    previousVisibility.current = { enabled: preferences.enabled, hidden: preferences.hidden };
    if (preferences.enabled && !preferences.hidden && (!previous.enabled || previous.hidden) && !admitted && document.visibilityState === 'visible') {
      void requestNotice(campaign.id).then(decision => {
        setAdmitted(decision.show);
        if (decision.explicit) {
          setView('campaign');
          void trackLocalEvent(campaign.id, 'campaign_opened').catch(() => undefined);
        }
      }).catch(() => undefined);
    }
  }, [preferences.enabled, preferences.hidden, admitted, campaign]);

  useEffect(() => {
    if (!admitted || view !== 'notice' || !preferences.enabled || preferences.hidden || impressionReported.current) return;
    let frame = 0;
    const reportVisibleImpression = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (document.visibilityState !== 'visible' || impressionReported.current) return;
        void trackLocalEvent(campaign.id, 'notice_impression').then(() => { impressionReported.current = true; }).catch(() => undefined);
      });
    };
    document.addEventListener('visibilitychange', reportVisibleImpression);
    reportVisibleImpression();
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', reportVisibleImpression); };
  }, [admitted, view, preferences.enabled, preferences.hidden, preferences.measurementEnabled, campaign]);



  function openFeedback(source: FeedbackSource = 'campaign') {
    setFeedbackSource(source);
    setFeedbackInvitation(false);
    setView('feedback');
    track('feedback_opened');
  }

  function offerFeedback() {
    void claimFeedbackPrompt().then(show => { if (show) setFeedbackInvitation(true); }).catch(() => undefined);
  }

  function openCampaign() {
    void updatePreferences({ minimized: false });
    setView('campaign');
    setStatus('');
    track('campaign_opened');
  }

  async function minimize() {
    if (await updatePreferences({ minimized: true })) {
      track('notice_minimized');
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
  const emailBody = (campaign.emailBody || '') + (name.trim() ? `\n\n${name.trim()}` : '');
  const completeMessage = `To: ${campaign.recipient?.email || ''}\nSubject: ${campaign.emailSubject || ''}\n\n${emailBody}`;

  function openDraft() {
    if (opening.current || !campaign.recipient || !campaign.emailSubject || !campaign.emailBody) return;
    opening.current = true;
    setHandoffBusy(true);
    const params = new URLSearchParams({ view: 'cm', fs: '1', to: campaign.recipient.email, su: campaign.emailSubject, body: emailBody });
    track('draft_launch_requested');
    try {
      const draft = window.open(`https://mail.google.com/mail/?${params.toString()}`, '_blank');
      if (draft) {
        draft.opener = null;
        offerFeedback();
        setStatus('Draft requested. Review and edit it in Gmail, then send only if you choose. If Gmail did not load, copy the message below.');
      } else {
        track('product_error', 'draft_blocked');
        setStatus('Gmail could not be opened. Allow a new tab, or copy the message into your email app. Nothing was sent.');
      }
    } catch {
      track('product_error', 'draft_blocked');
      setStatus('Gmail could not be opened. Copy the message into your email app. Nothing was sent.');
    }
    buttonTimer.current = setTimeout(() => { opening.current = false; setHandoffBusy(false); }, 900);
  }

  async function copyMessage() {
    if (copyPending.current) return;
    copyPending.current = true;
    setCopyBusy(true);
    track('message_copy_requested');
    try {
      await navigator.clipboard.writeText(completeMessage);
      track('message_copied');
      offerFeedback();
      setStatus('Message copied, including the recipient and subject. Paste it into your email app and review it before sending.');
    } catch {
      track('product_error', 'clipboard_unavailable');
      setStatus('Copy was blocked by the browser. Select the message below and copy it with your keyboard or context menu.');
      messageField.current?.focus();
      messageField.current?.select();
    } finally {
      copyPending.current = false;
      setCopyBusy(false);
    }
  }

  async function copyReportLink() {
    if (copyPending.current) return;
    copyPending.current = true;
    setCopyBusy(true);
    track('report_link_copy_requested');
    try {
      await navigator.clipboard.writeText(campaign.reportUrl);
      track('report_link_copied');
      offerFeedback();
      setStatus('Report link copied. You can share the current evidence with someone else.');
    } catch {
      track('product_error', 'clipboard_unavailable');
      setStatus('Copy was blocked. Select the report link below and copy it with your keyboard.');
      reportLinkField.current?.focus();
      reportLinkField.current?.select();
    } finally {
      copyPending.current = false;
      setCopyBusy(false);
    }
  }

  const canEmail = !!(campaign.recipient && campaign.emailSubject && campaign.emailBody);
  async function retryAdmission() {
    try {
      await registerVisit(campaign.id).catch(() => undefined);
      const decision = await requestNotice(campaign.id);
      setAdmitted(decision.show);
      setEngineError('');
      if (decision.explicit) { setView('campaign'); track('campaign_opened'); }
    } catch { setEngineError('The campaign could not be loaded. Reload this page to try again.'); }
  }
  if (!admitted && engineError && preferences.enabled && !preferences.hidden) return <aside className="cfs-notice" aria-label="Click for Syria"><p className="cfs-error" role="alert">{engineError}</p><button className="cfs-primary" onClick={() => { void retryAdmission(); }}>Try again</button><button className="cfs-link-button cfs-hide-link" onClick={() => setEngineError('')}>Dismiss</button></aside>;
  if (!admitted || !preferences.enabled || preferences.hidden) return null;

  if (preferences.minimized && view === 'notice') {
    return <aside className="cfs-launcher" aria-label="Click for Syria"><button ref={launcher} className="cfs-launch-button" onClick={openCampaign}><span className="cfs-dot" aria-hidden="true" />Click for Syria</button><button className="cfs-link-button" onClick={() => openFeedback('dismiss')}>Feedback</button><button className="cfs-dismiss" onClick={hide} aria-label={`Hide campaign on ${campaign.service}`} title={`Hide on ${campaign.service}`}>×</button>{error && <p className="cfs-error" role="alert">{error}</p>}</aside>;
  }

  if (view === 'notice') {
    return <aside className="cfs-notice" aria-label="Click for Syria campaign notice">
      <div className="cfs-brand-row"><span className="cfs-brand"><span className="cfs-dot" aria-hidden="true" />Click for Syria</span><button className="cfs-dismiss" onClick={minimize} aria-label="Minimize campaign notice" title="Minimize">×</button></div>
      <h2>Access to {campaign.service} in Syria</h2><p>{campaign.noticeText || campaign.summary}</p>
      <button ref={launcher} className="cfs-primary" onClick={openCampaign}>Review the request</button>
      <button className="cfs-link-button cfs-hide-link" onClick={hide}>Hide on {campaign.service}</button>
      {error && <p className="cfs-error" role="alert">{error}</p>}
    </aside>;
  }

  return <section className="cfs-panel" role="dialog" aria-modal="false" aria-labelledby="cfs-heading" onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); minimize(); } }}>
    <header className="cfs-panel-header"><span className="cfs-brand"><span className="cfs-dot" aria-hidden="true" />Click for Syria</span><button className="cfs-dismiss" onClick={minimize} aria-label="Close campaign" title="Close">×</button></header>
    <div className="cfs-panel-body">
      {view === 'feedback' ? <FeedbackForm campaignId={campaign.id} serviceName={campaign.service} source={feedbackSource} onClose={() => setView('campaign')} /> : view === 'campaign' ? <>
        <h2 id="cfs-heading" ref={heading} tabIndex={-1}>{campaign.title}</h2>
        <p className="cfs-access-status">{{ blocked: 'Reported blocked', partial: 'Partially available', uncertain: 'Access uncertain', available: 'Reported available' }[campaign.status]}<span>Checked {campaign.checkedAt}</span></p>
        <p className="cfs-lead">{campaign.summary}</p>
        <div className="cfs-request"><h3>The request</h3><p>{campaign.request}</p></div>
        {canEmail && campaign.recipient && <><h3>Why this contact?</h3><p><strong>{campaign.recipient.name}</strong><br /><span className="cfs-address">{campaign.recipient.email}</span></p><p>{campaign.recipient.reason} <a href={campaign.recipient.sourceUrl} onClick={() => track('evidence_opened')} target="_blank" rel="noreferrer">Verify the contact</a></p></>}
        <details className="cfs-evidence" onToggle={event => { if (event.currentTarget.open) track('evidence_opened'); }}><summary>Evidence and limitations</summary><p className="cfs-small">Checked {campaign.checkedAt}</p><ul>{campaign.sources.map(source => <li key={source.url}><a href={source.url} onClick={() => track('evidence_opened')} target="_blank" rel="noreferrer">{source.label}</a></li>)}</ul><p>{campaign.limitations}</p></details>
        <p className="cfs-note">This notice appears because you are visiting {campaign.service}. It does not detect your location or whether your access is blocked.</p>
        {canEmail ? <><button className="cfs-primary" onClick={() => { setView('email'); setStatus(''); track('email_previewed'); }}>Review email</button><p className="cfs-small">You control the message. Nothing is sent automatically.</p></> : <><a className="cfs-primary cfs-action-link" href={campaign.reportUrl} target="_blank" rel="noreferrer" onClick={() => { track('report_opened'); offerFeedback(); }}>Open current access report</a><p className="cfs-small">Review the evidence and available reporting routes. We do not have a verified outreach recipient for this service.</p></>}
        <div className="cfs-share"><label className="cfs-label" htmlFor="cfs-report-link">Share the evidence</label><input ref={reportLinkField} id="cfs-report-link" className="cfs-input" value={campaign.reportUrl} readOnly /><button className="cfs-link-button" disabled={copyBusy} onClick={() => { void copyReportLink(); }}>Copy report link</button><p className="cfs-small" role="status">{status}</p></div>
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
        <button className="cfs-secondary" onClick={hide}>Done with {campaign.service} · stop reminders</button>
        <p className="cfs-small">This hides reminders for {campaign.service} on this device. You can restore them in the toolbar.</p>
      </>}
      {feedbackInvitation && view !== 'feedback' && <div className="cfs-feedback-invitation"><p>Was this useful? A quick answer helps us improve.</p><button className="cfs-link-button" onClick={() => openFeedback('usefulness')}>Give feedback</button><button className="cfs-link-button" onClick={() => setFeedbackInvitation(false)}>Not now</button></div>}
      {(error || engineError) && <p className="cfs-error" role="alert">{error || engineError}</p>}
    </div>
    <footer className="cfs-panel-footer"><button className="cfs-link-button" onClick={() => openFeedback()}>Give feedback</button><button className="cfs-link-button" onClick={hide}>Hide on {campaign.service}</button><p>Feedback is voluntary and sent only when you submit it.</p></footer>
  </section>;
}

async function mountNotice() {
  if (document.getElementById('click-for-syria-host')) return;
  const campaign = findCampaignForHostname(location.hostname);
  if (!campaign) return;
  const initial = await readPreferences(campaign.id);
  if (document.getElementById('click-for-syria-host')) return;
  const host = document.createElement('div');
  host.id = 'click-for-syria-host';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = styles + '\n' + feedbackStyles;
  shadow.appendChild(style);
  const container = document.createElement('div');
  shadow.appendChild(container);
  document.body.appendChild(host);
  createRoot(container).render(<CampaignNotice initial={initial} campaign={campaign} />);
}

void mountNotice().catch(() => {
  // An extension update invalidates old content-script contexts; a reload reinstates it.
});
