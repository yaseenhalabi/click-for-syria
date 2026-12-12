import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { onboardingQuestions, onboardingSurveyNotice, onboardingDetailLimit } from './shared/onboarding-survey';
import type { OnboardingAnswers } from './shared/onboarding-survey';
import { submitOnboardingSurvey } from './shared/telemetry';
import { telemetryStorageKey } from './shared/capture';
import type { FeedbackResult, TelemetryStatus } from './shared/telemetry-types';

export default function OnboardingSurvey({ telemetry, onContinue, onBack }: {
  telemetry: TelemetryStatus; onContinue: () => void; onBack: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const submission = useRef(telemetry.onboardingSurvey?.submissionId || crypto.randomUUID());
  const [answers, setAnswers] = useState<OnboardingAnswers>({});
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<FeedbackResult | undefined>(telemetry.onboardingSurvey);
  const [error, setError] = useState('');
  const sending = useRef(false);
  const sentAnswers = useRef('');
  const complete = result?.status === 'accepted' || result?.status === 'queued';
  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'local') return;
      const state = changes[telemetryStorageKey]?.newValue as { feedback?: Record<string, FeedbackResult> } | undefined;
      const receipt = state?.feedback?.[submission.current];
      if (receipt) setResult(previous => previous?.status === 'accepted' && receipt.status === 'queued' ? previous : receipt);
    };
    chrome.storage.onChanged.addListener(changed);
    return () => chrome.storage.onChanged.removeListener(changed);
  }, []);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!event.nativeEvent.isTrusted || !navigator.userActivation.isActive || sending.current || complete || !agreed || !Object.keys(answers).length) return;
    const fingerprint = JSON.stringify(answers);
    if (sentAnswers.current && fingerprint !== sentAnswers.current) submission.current = crypto.randomUUID();
    sentAnswers.current = fingerprint;
    sending.current = true; setBusy(true); setError('');
    try {
      const receipt = await submitOnboardingSurvey({ submissionId: submission.current, surveyConsent: true, noticeVersion: onboardingSurveyNotice, answers });
      submission.current = receipt.submissionId;
      setResult(previous => previous?.status === 'accepted' && receipt.status === 'queued' ? previous : receipt);
    } catch { setError('Delivery could not be confirmed. Retry uses the same reference, or continue without waiting.'); }
    finally { sending.current = false; setBusy(false); }
  }

  return <div className="onboarding-survey">
    <h2 ref={heading} tabIndex={-1}>A little about you</h2>
    <p>Three quick questions to help us understand what brings people here. About 30 seconds. Every question is optional.</p>
    {!complete && !busy && <button className="text-button" onClick={onContinue}>Skip survey</button>}
    {!complete && <form onSubmit={event => { void send(event); }}>
      <fieldset disabled={busy || !telemetry.configured}>
        <div className="survey-questions">
        {onboardingQuestions.map(question => <label key={question.key} className="field-label" htmlFor={`survey-${question.key}`}>{question.label}
          <select id={`survey-${question.key}`} value={answers[question.key] || ''} onChange={event => setAnswers(previous => { const next = { ...previous }; if (event.target.value) next[question.key] = event.target.value; else delete next[question.key]; if (question.key === 'barrier' && event.target.value !== 'Something else') delete next.barrier_detail; return next; })}>
            <option value="">Skip this question</option>{question.options.map(option => <option key={option}>{option}</option>)}
          </select>
        </label>)}
        {answers.barrier === 'Something else' && <label className="field-label" htmlFor="survey-barrier-detail">What is getting in the way? (Optional)
          <textarea id="survey-barrier-detail" rows={3} maxLength={onboardingDetailLimit} aria-describedby="survey-detail-help" value={answers.barrier_detail || ''} onChange={event => setAnswers(previous => { const next = { ...previous }; if (event.target.value.trim()) next.barrier_detail = event.target.value; else delete next.barrier_detail; return next; })} />
          <span className="muted" id="survey-detail-help">A short explanation is enough. Please leave out names, contact details and private information. {(answers.barrier_detail || '').length}/{onboardingDetailLimit}</span>
        </label>}
        </div><div className="survey-privacy">
        <p className="muted" id="onboarding-survey-disclosure">Your answers help improve Click for Syria. Sending shares your choices, any explanation you write, time, extension version and a random survey reference with PostHog in the US. These answers may reveal an interest in advocacy for Syria. They are separate from usage sharing and are not linked to its installation ID. We ask for no name, email, location or browsing details. Providers receive connection information.</p>
        <p className="muted">Unsent answers stay in this form only. Submitted answers can retry on this device for seven days; received records are kept for up to one year. Use your survey reference to request deletion. <a href={chrome.runtime.getURL('privacy.html')} target="_blank" rel="noreferrer">Privacy and deletion requests</a>.</p>
        <label className="onboarding-consent"><input type="checkbox" aria-describedby="onboarding-survey-disclosure" checked={agreed} onChange={event => setAgreed(event.target.checked)} /><span>I agree to share these survey answers with Click for Syria.</span></label>
        <button className="primary" type="submit" disabled={!agreed || !Object.keys(answers).length}>{busy ? 'Sending…' : result?.status === 'error' || error ? 'Retry survey' : 'Send answers'}</button>
        </div>
      </fieldset>
    </form>}
    {!telemetry.configured && <p className="muted">The survey is unavailable in this build. You can continue without it.</p>}
    {result && <div className="onboarding-survey-receipt">
      <p role="status">{result.status === 'accepted' ? 'Your answers were submitted. Thank you for helping improve Click for Syria.' : result.status === 'queued' ? 'Saved on this device for retry for up to seven days. Your answers have not reached PostHog yet. You can continue.' : 'Your answers have not been accepted. You can retry or skip the survey.'}</p>
      <p className="muted">Survey reference: <code>{result.submissionId}</code>. For deletion requests, contact <a href="mailto:faris@siddiqui.md">faris@siddiqui.md</a>.</p>
    </div>}
    {error && <p className="onboarding-error" role="alert">{error}</p>}
    <div className="onboarding-actions"><button className="secondary" disabled={busy} onClick={onBack}>Back</button>{(complete || busy) && <button className="primary" onClick={onContinue}>Continue</button>}</div>
    <p className="muted">You can use every feature without answering. Skipping sends no answers.</p>
  </div>;
}
