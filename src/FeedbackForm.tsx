import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import schema from './shared/feedback-schema.json';
import { openPrivacyNotice, submitFeedback } from './shared/engine';
import { telemetryStorageKey } from './shared/capture';
import type { FeedbackContext, FeedbackResult } from './shared/telemetry-types';

export type FeedbackSource = 'popup' | 'campaign' | 'dismiss' | 'usefulness' | 'website';
function deliveryError(reason?: string) {
    if (reason === 'unavailable') return 'Saved feedback is not configured in this build. Nothing was sent. You can copy your answers below.';
    if (reason === 'queue_full') return 'The local retry queue is full. This response was not saved. Copy it below or try again later.';
    if (reason === 'expired') return 'This response expired before delivery. Copy your answers below and start a new feedback form.';
    if (reason === 'http_402') return 'The feedback service has reached its current limit. Your response was not accepted. Please copy it below.';
    return 'The feedback service did not accept this response. Your answers are still here. Retry or copy them below.';
  }

function deliveryMessage(result: FeedbackResult) {
  return result.status === 'accepted' ? 'Your feedback was submitted. Thank you for helping improve Click for Syria.' : result.status === 'queued' ? 'Saved on this device for retry for up to seven days. It has not reached PostHog yet. Keep the extension installed; delivery is not guaranteed.' : deliveryError(result.reason);
}

type Props = { campaignId?: string; serviceName?: string; source?: FeedbackSource; initialReason?: string; onClose?: () => void };

export default function FeedbackForm({ campaignId, serviceName, source = 'popup', initialReason = '', onClose }: Props) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const submission = useRef({ id: crypto.randomUUID(), fingerprint: '' });
  const busy = useRef(false);
  const latestDelivery = useRef('');
  const [rating, setRating] = useState('');
  const [text, setText] = useState('');
  const [reason, setReason] = useState(initialReason);
  const [context, setContext] = useState<FeedbackContext>('unknown');
  const [agreed, setAgreed] = useState(false);
  const [status, setStatus] = useState('');
  const [delivery, setDelivery] = useState<'idle' | 'sending' | 'accepted' | 'queued' | 'error'>('idle');
  const [copyText, setCopyText] = useState('');
  const copyField = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const complete = delivery === 'accepted' || delivery === 'queued';
  const showDelivery = useCallback((result: FeedbackResult) => {
    if (result.submissionId !== submission.current.id || (latestDelivery.current === 'accepted' && result.status === 'queued')) return;
    latestDelivery.current = result.status;
    setDelivery(result.status);
    setStatus(deliveryMessage(result));
  }, []);
  useEffect(() => {
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'local') return;
      const state = changes[telemetryStorageKey]?.newValue as { feedback?: Record<string, FeedbackResult> } | undefined;
      const receipt = state?.feedback?.[submission.current.id];
      if (receipt) showDelivery(receipt);
    };
    chrome.storage.onChanged.addListener(changed);
    return () => chrome.storage.onChanged.removeListener(changed);
  }, [showDelivery]);


  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy.current || complete) return;
    if (!event.nativeEvent.isTrusted || !navigator.userActivation.isActive) return;
    if (!agreed) { setStatus('Confirm that you want to share this feedback before sending.'); return; }
    if (!rating && !text.trim() && !reason) { setDelivery('error'); setStatus('Choose a rating, add a reason, or write a short note.'); return; }
    const answers: Record<string, string> = { [schema.questions.context.id]: context };
    if (rating) answers[schema.questions.usefulness.id] = rating;
    if (text.trim()) answers[schema.questions.text.id] = text.trim();
    if (reason) answers[schema.questions.reason.id] = reason;
    const fingerprint = JSON.stringify({ answers, campaignId, source });
    if (submission.current.fingerprint && submission.current.fingerprint !== fingerprint) { submission.current.id = crypto.randomUUID(); latestDelivery.current = ''; }
    submission.current.fingerprint = fingerprint;
    busy.current = true; setDelivery('sending'); setStatus('Sending your feedback…');
    try {
      const result = await submitFeedback({ submissionId: submission.current.id, feedbackConsent: true, answers, campaignId, source, context });
      showDelivery(result);
    } catch {
      if (latestDelivery.current !== 'accepted' && latestDelivery.current !== 'queued') { setDelivery('error'); setStatus('Delivery could not be confirmed. Your answers are still here. Retry uses the same reference, or copy them below.'); }
    }
    finally { busy.current = false; }
  }

  async function copy() {
    const value = `Click for Syria ${chrome.runtime.getManifest().version}\nService: ${serviceName || campaignId || 'Not specified'}\nContext: ${context}\nUsefulness: ${rating || 'Not answered'}\nDismissal reason: ${reason || 'Not answered'}\n\n${text}`;
    setCopyText(value);
    try { await navigator.clipboard.writeText(value); setStatus('Feedback copied. You can email it to faris@siddiqui.md. Copying does not send it.'); }
    catch { setStatus('Copy was blocked. Select the feedback below and copy it manually.'); requestAnimationFrame(() => { copyField.current?.focus(); copyField.current?.select(); }); }
  }

  return <form className="cfs-feedback" onSubmit={event => { void send(event); }}>
    <div className="cfs-feedback-heading"><h2 ref={heading} tabIndex={-1}>Give feedback</h2>{onClose && <button type="button" onClick={onClose} aria-label="Close feedback">×</button>}</div>
    {serviceName && <p className="cfs-feedback-note">About {serviceName}</p>}
    <p className="cfs-feedback-note">Your feedback helps improve Click for Syria. Sending shares them with PostHog in the US, along with the form location, selected company (if shown), extension version, time and a feedback reference. A response about this project may suggest an interest in advocacy for Syria. Leave out names, political views and other sensitive details.</p>
    <fieldset disabled={delivery === 'sending' || complete}>
      <label htmlFor={`${id}-rating`}>{schema.questions.usefulness.question} <span>(optional)</span></label>
      <select id={`${id}-rating`} value={rating} onChange={event => setRating(event.target.value)}><option value="">Choose a rating</option>{[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value}{value === 1 ? ' — Not useful' : value === 5 ? ' — Very useful' : ''}</option>)}</select>
      <label htmlFor={`${id}-text`}>{schema.questions.text.question} <span>(optional)</span></label>
      <textarea id={`${id}-text`} rows={4} maxLength={schema.maxTextLength} value={text} onChange={event => setText(event.target.value)} />
      <p className="cfs-feedback-note">{text.length}/{schema.maxTextLength} characters</p>
      <label htmlFor={`${id}-reason`}>{schema.questions.reason.question} <span>(optional)</span></label>
      <select id={`${id}-reason`} value={reason} onChange={event => setReason(event.target.value)}><option value="">Not applicable / skip</option>{schema.reasons.map(value => <option key={value}>{value}</option>)}</select>
      <label htmlFor={`${id}-context`}>{schema.questions.context.question}</label>
      <select id={`${id}-context`} value={context} onChange={event => setContext(event.target.value as FeedbackContext)}><option value="unknown">Not sure / prefer not to say</option><option value="natural">During normal browsing</option><option value="guided">A guided or assigned test</option><option value="internal-qa">Internal product QA</option></select>
      <p className="cfs-feedback-note">Feedback is optional and separate from usage sharing. You can request deletion with your feedback reference. <button className="cfs-feedback-copy" type="button" onClick={event => { if (event.nativeEvent.isTrusted) void openPrivacyNotice().catch(() => setStatus('Open Settings in the extension toolbar for the privacy notice.')); }}>Read the privacy notice</button></p>
      <label className="cfs-feedback-consent"><input type="checkbox" checked={agreed} onChange={event => { if (event.nativeEvent.isTrusted) setAgreed(event.target.checked); }} /> I agree to share this feedback with Click for Syria.</label>
      <button className="cfs-feedback-submit" disabled={!agreed} type="submit">{delivery === 'sending' ? 'Sending…' : 'Send feedback'}</button>
    </fieldset>
    <p className="cfs-feedback-status" role="status" aria-live="polite">{status}</p>
    {complete && <p className="cfs-feedback-note">Save your feedback reference <span className="cfs-feedback-reference">{submission.current.id}</span>. For deletion requests, email <a href="mailto:faris@siddiqui.md">faris@siddiqui.md</a>.</p>}
    <button type="button" className="cfs-feedback-copy" onClick={() => { void copy(); }}>Copy feedback instead</button>
    {copyText && <><label htmlFor={`${id}-copy`}>Feedback to copy manually</label><textarea id={`${id}-copy`} ref={copyField} rows={5} value={copyText} readOnly /></>}
  </form>;
}
