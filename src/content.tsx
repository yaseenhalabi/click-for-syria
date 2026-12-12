import Icon from './Icon';
import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
import type { Campaign } from './shared/campaigns';
import { findCampaignForHostname } from './shared/matching';
import { claimFeedbackPrompt, registerVisit, requestNotice, snoozeService, trackLocalEvent } from './shared/engine';
import type { EventName } from './shared/engine';
import type { ProductErrorCode } from './shared/telemetry-types';
import { readPreferences, usePreferences } from './shared/pilot';
import type { Preferences } from './shared/pilot';
import miniLogo from './assets/click_for_syria_mini_logo.png?inline';
import styles from './pilot.css?inline';
import FeedbackForm from './FeedbackForm';
import type { FeedbackSource } from './FeedbackForm';
import feedbackStyles from './FeedbackForm.css?inline';

// eslint-disable-next-line react-refresh/only-export-components -- Content script mounts directly into its Shadow DOM.
function CampaignNotice({ initial, campaign }: { initial: Preferences; campaign: Campaign }) {
  const { preferences, updatePreferences, error } = usePreferences(initial, campaign.id);
  const [admitted, setAdmitted] = useState(false);
  const [closedForPage, setClosedForPage] = useState(false);
  const [dismissOptions, setDismissOptions] = useState(false);
  const [snoozing, setSnoozing] = useState(false);
  const [dismissError, setDismissError] = useState('');
  const launcherArea = useRef<HTMLElement>(null);
  const dismissButton = useRef<HTMLButtonElement>(null);
  const dismissPanel = useRef<HTMLDivElement>(null);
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
  const [view, setView] = useState<'notice' | 'campaign' | 'feedback'>('notice');
  const [status, setStatus] = useState('');
  const [feedbackSource, setFeedbackSource] = useState<FeedbackSource>('campaign');
  const [feedbackInvitation, setFeedbackInvitation] = useState(false);
  const [handoffBusy, setHandoffBusy] = useState(false);
  const [copyBusy, setCopyBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const [editedBody, setEditedBody] = useState<string | null>(null);
  const [manualCopy, setManualCopy] = useState(false);
  const messageField = useRef<HTMLTextAreaElement>(null);
  const opening = useRef(false);
  const copyPending = useRef(false);
  const buttonTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (view !== 'notice') heading.current?.focus();
    else if (focusReturn > 0) launcher.current?.focus();
  }, [view, focusReturn]);

  useEffect(() => () => { if (buttonTimer.current) clearTimeout(buttonTimer.current); }, []);

  useEffect(() => {
    if (!dismissOptions) return;
    dismissPanel.current?.querySelector('button')?.focus();
    const outside = (event: PointerEvent) => {
      if (launcherArea.current && !event.composedPath().includes(launcherArea.current)) setDismissOptions(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [dismissOptions]);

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
      setClosedForPage(false);
      setDismissOptions(false);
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
        if (admitted && view === 'notice' && preferences.enabled && !preferences.hidden && !preferences.minimized && !closedForPage) return trackLocalEvent(campaign.id, 'notice_impression');
        if (!admitted) return requestNotice(campaign.id).then(() => undefined);
      }).catch(() => undefined);
    }
    previousConsent.current = preferences.measurementEnabled;
  }, [preferences.measurementEnabled, preferences.enabled, preferences.hidden, preferences.minimized, closedForPage, campaign, admitted, view]);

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
    if (!admitted || view !== 'notice' || closedForPage || !preferences.enabled || preferences.hidden || preferences.minimized || impressionReported.current) return;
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
  }, [admitted, view, closedForPage, preferences.enabled, preferences.hidden, preferences.minimized, preferences.measurementEnabled, campaign]);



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
    setDismissOptions(false);
    setAdmitted(true);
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
    if (await updatePreferences({ hidden: true })) { setView('notice'); setDismissOptions(false); }
  }

  async function snooze() {
    if (snoozing) return;
    setSnoozing(true);
    setDismissError('');
    try {
      await snoozeService(campaign.id);
      setDismissOptions(false);
      setView('notice');
    } catch {
      setDismissError('Could not hide this service. Try again.');
    } finally { setSnoozing(false); }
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
  const emailBody = (editedBody ?? campaign.emailBody ?? '') + (name.trim() ? `\n\n${name.trim()}` : '');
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
        setStatus('Draft opened in a new tab. You choose whether to send it in Gmail.');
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
      setManualCopy(true);
      requestAnimationFrame(() => { messageField.current?.focus(); messageField.current?.select(); });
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
  useEffect(() => {
    if (admitted && preferences.enabled && !preferences.hidden && view === 'campaign' && canEmail) {
      void trackLocalEvent(campaign.id, 'email_previewed').catch(() => undefined);
    }
  }, [view, admitted, preferences.enabled, preferences.hidden, campaign.id, canEmail]);

  async function retryAdmission() {
    try {
      await registerVisit(campaign.id).catch(() => undefined);
      const decision = await requestNotice(campaign.id);
      setAdmitted(decision.show);
      setEngineError('');
      if (decision.explicit) { setView('campaign'); track('campaign_opened'); }
    } catch { setEngineError('The campaign could not be loaded. Reload this page to try again.'); }
  }
  if (closedForPage) return null;
  if (!admitted && engineError && preferences.enabled && !preferences.hidden) return <aside className="cfs-notice" aria-label="Click for Syria"><p className="cfs-error" role="alert">{engineError}</p><button className="cfs-primary" onClick={() => { void retryAdmission(); }}>Try again</button><button className="cfs-link-button cfs-hide-link" onClick={() => setEngineError('')}>Dismiss</button></aside>;
  if (!preferences.enabled || preferences.hidden || (!admitted && campaign.proactive === false)) return null;

  if (view === 'notice') {
    return <>
      {admitted && !preferences.minimized && !dismissOptions && <aside className="cfs-notice cfs-above-logo" aria-label="Click for Syria campaign notice">
        <div className="cfs-brand-row"><span className="cfs-brand"><img className="cfs-brand-logo" src={miniLogo} alt="" />Click for Syria</span><button className="cfs-dismiss" onClick={minimize} aria-label="Minimize campaign notice" title="Minimize"><Icon name="minimize" /></button></div>
        <h2>{campaign.alertTitle}</h2><p>{campaign.noticeText}</p>
        <button className="cfs-primary" onClick={openCampaign}><Icon name="mail" />Email {campaign.service}</button>
        <button className="cfs-link-button cfs-hide-link" onClick={() => { setDismissError(''); setDismissOptions(true); }} aria-haspopup="dialog" aria-controls="cfs-dismiss-options"><Icon name="hide" size={16} />Hide options</button>
        {error && <p className="cfs-error" role="alert">{error}</p>}
      </aside>}
      <aside ref={launcherArea} className="cfs-launcher" aria-label="Click for Syria">
        <button ref={launcher} className="cfs-launch-button" onClick={openCampaign} aria-label={`Open Click for Syria for ${campaign.service}`} title={`Email ${campaign.service}`}><img src={miniLogo} alt="" /></button>
        <button ref={dismissButton} className="cfs-launch-close" aria-label="Close or hide Click for Syria" title="Close or hide" aria-expanded={dismissOptions} aria-controls="cfs-dismiss-options" aria-haspopup="dialog" onClick={() => setDismissOptions(value => !value)}>×</button>
        {dismissOptions && <div ref={dismissPanel} id="cfs-dismiss-options" className="cfs-dismiss-options" role="dialog" aria-label={`Hide Click for Syria on ${campaign.service}`} onKeyDown={event => {
          if (event.key === 'Escape') { event.stopPropagation(); setDismissOptions(false); dismissButton.current?.focus(); }
        }}>
          <h3>Click for Syria on {campaign.service}</h3>
          <button onClick={() => { setClosedForPage(true); setDismissOptions(false); track('page_closed'); }}>Close for this page<span>Show again after a reload or new visit</span></button>
          <button disabled={snoozing} onClick={() => { void snooze(); }}>Hide on {campaign.service} for 24 hours</button>
          <button disabled={snoozing} onClick={() => { void hide(); }}>Hide on {campaign.service} forever<span>You can restore it in Settings</span></button>
          {(dismissError || error) && <p className="cfs-error" role="alert">{dismissError || error}</p>}
        </div>}
        {preferences.minimized && error && !dismissOptions && <p className="cfs-error" role="alert">{error}</p>}
      </aside>
    </>;
  }

  return <section className="cfs-panel" role="dialog" aria-modal="false" aria-labelledby="cfs-heading" onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); minimize(); } }}>
    <header className="cfs-panel-header"><span className="cfs-brand"><img className="cfs-brand-logo" src={miniLogo} alt="" />Click for Syria</span><button className="cfs-dismiss" onClick={minimize} aria-label="Minimize campaign to logo" title="Minimize to logo"><Icon name="minimize" /></button></header>
    <div className="cfs-panel-body">
      {view === 'feedback' ? <FeedbackForm campaignId={campaign.id} serviceName={campaign.service} source={feedbackSource} onClose={() => setView('campaign')} /> : <>
        <h2 id="cfs-heading" ref={heading} tabIndex={-1}>{canEmail ? `Email ${campaign.service} about access` : campaign.title}</h2>
        {canEmail && campaign.recipient ? <>
          <p className="cfs-intro">{campaign.noticeText || campaign.summary}</p>
          <div className="cfs-letter">
            <dl className="cfs-envelope"><div><dt>To</dt><dd>{campaign.recipient.email}</dd></div>
              <div><dt>Subject</dt><dd>{campaign.emailSubject}</dd></div></dl>
            <label className="cfs-label" htmlFor="cfs-body">Your message</label>
            <textarea id="cfs-body" className="cfs-message" value={editedBody ?? campaign.emailBody} onChange={event => setEditedBody(event.target.value)} rows={6} />
            <details className="cfs-signature"><summary>{name.trim() ? `Signature: ${name.trim()}` : 'Add a signature'}</summary>
              <label className="cfs-label" htmlFor="cfs-name">Your name</label>
              <input id="cfs-name" className="cfs-input" maxLength={80} autoComplete="name" value={name} onChange={event => { setDraftName(event.target.value); setNameSaved(false); }} />
              <div className="cfs-save-line"><button className="cfs-link-button" disabled={draftName === null || nameSaving} onClick={() => { void saveName(); }}>Save for next time</button><span className="cfs-small" role="status">{nameSaved ? 'Saved on this device.' : ''}</span></div>
            </details>
          </div>
        </> : <><p className="cfs-lead">{campaign.summary}</p><a className="cfs-primary cfs-action-link" href={campaign.reportUrl} target="_blank" rel="noreferrer" onClick={() => { track('report_opened'); offerFeedback(); }}>Open access report</a></>}
        <details className="cfs-evidence" onToggle={event => { if (event.currentTarget.open) track('evidence_opened'); }}>
          <summary>{canEmail ? 'Sources and contact details' : 'Sources and reporting details'}</summary>
          <p>Reviewed {campaign.checkedAt}</p><p>{canEmail ? campaign.summary : campaign.request}</p>
          {campaign.recipient && <p>{campaign.recipient.reason}</p>}
          <ul>{campaign.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.label}</a></li>)}</ul>
          <p>{campaign.limitations}</p>
          <label className="cfs-label" htmlFor="cfs-report-link">Report link</label>
          <input ref={reportLinkField} id="cfs-report-link" className="cfs-input" value={campaign.reportUrl} readOnly />
          <button className="cfs-link-button" disabled={copyBusy} onClick={() => { void copyReportLink(); }}>Copy report link</button>
        </details>
        {manualCopy && <><label className="cfs-label" htmlFor="cfs-manual">Copy the complete email</label><textarea ref={messageField} id="cfs-manual" className="cfs-message" rows={4} readOnly value={completeMessage} /></>}
      </>}
      {feedbackInvitation && view !== 'feedback' && <div className="cfs-feedback-invitation"><p>Was this useful? A quick answer helps us improve.</p><button className="cfs-link-button" onClick={() => openFeedback('usefulness')}>Give feedback</button><button className="cfs-link-button" onClick={() => setFeedbackInvitation(false)}>Not now</button></div>}
      {(error || engineError) && <p className="cfs-error" role="alert">{error || engineError}</p>}
    </div>
    <footer className="cfs-panel-footer">
      {view !== 'feedback' && canEmail && <>
        <div className="cfs-actions"><button className="cfs-primary" onClick={event => { if (event.nativeEvent.isTrusted) openDraft(); }} disabled={handoffBusy || !(editedBody ?? campaign.emailBody)?.trim()}><Icon name="mail" size={16} />{handoffBusy ? 'Opening…' : 'Open Gmail draft'}</button><button className="cfs-secondary" onClick={event => { if (event.nativeEvent.isTrusted) void copyMessage(); }} disabled={copyBusy || !(editedBody ?? campaign.emailBody)?.trim()}><Icon name="copy" size={16} />{copyBusy ? 'Copying…' : 'Copy email'}</button></div>
        <p>Opening a draft shares the recipient, subject, edited message and any signature with Gmail. You choose whether to send it.</p></>}
      {status && view !== 'feedback' && <div className="cfs-status" role="status">{status}</div>}
      <div className="cfs-tools"><button className="cfs-link-button" onClick={hide}>Stop reminders for {campaign.service}</button>{view !== 'feedback' && <button className="cfs-link-button" onClick={() => openFeedback()}>Feedback</button>}</div>
    </footer>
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
