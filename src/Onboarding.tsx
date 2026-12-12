import stamp from './assets/damascus.svg';
import Icon from './Icon';
import { useEffect, useRef, useState } from 'react';
import { campaigns } from './shared/campaigns';
import { campaign as figma } from './shared/campaign';
import type { TelemetryStatus } from './shared/engine';
import UsageDisclosure from './UsageDisclosure';
import OnboardingSurvey from './OnboardingSurvey';
import miniLogo from './assets/click_for_syria_mini_logo.png';
import './Onboarding.css';

const websites = [...campaigns].sort((a, b) => a.service.localeCompare(b.service));
type Step = 'why' | 'how' | 'survey' | 'privacy' | 'websites' | 'done';

export default function Onboarding({ telemetry, onComplete, onOpenMenu }: {
  telemetry: TelemetryStatus;
  onComplete: (consent: boolean) => Promise<void>;
  onOpenMenu: () => void;
}) {
  const [step, setStep] = useState<Step>('why');
  const [consent, setConsent] = useState(telemetry.consent);
  const [demo, setDemo] = useState(false);
  const [message, setMessage] = useState('Hello Figma team,\n\nPlease review reported account-access restrictions affecting people in Syria and clarify who can use your service.');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [destination, setDestination] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => { window.scrollTo(0, 0); heading.current?.focus(); }, [step]);

  async function finish(website?: { service: string; serviceUrl: string }) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      if (!saved) {
        await onComplete(consent && telemetry.configured);
        setSaved(true);
      }
      if (website) {
        try { await chrome.tabs.create({ url: website.serviceUrl }); }
        catch { setError('Your choice was saved, but the website could not open. Try again or choose “I’ll try it later.”'); return; }
      }
      setDestination(website?.service || '');
      setStep('done');
    } catch { setError('Your choice could not be saved. Please try again.'); }
    finally { setBusy(false); }
  }

  const matches = websites.filter(item => item.service.toLowerCase().includes(query.trim().toLowerCase()));
  const progress = step === 'why' ? 0 : step === 'how' ? 1 : step === 'survey' ? 2 : 3;
  return <section className="popup-section onboarding" data-step={step} aria-label="Welcome guide">
    {step !== 'done' && <ol className="onboarding-progress" aria-label="Welcome steps">
      {['The issue', 'How it works', 'About you', 'Your choice'].map((label, i) => <li key={label} aria-current={progress === i ? 'step' : undefined} className={i < progress ? 'complete' : undefined}><span>{i < progress ? '✓' : i + 1}</span>{label}</li>)}
    </ol>}
    {step === 'why' && <div className="welcome-intro">
      <div>
        <h2 ref={heading} tabIndex={-1}>Browse as usual.<br />Speak up for access.</h2>
        <p>For a student in Syria, a blocked account can mean missing a course. For a freelancer, it can mean losing a client or a paycheck.</p>
        <p>The U.S. and EU lifted broad economic sanctions in 2025. Some legal limits remain, and some companies still restrict access. <a href="https://www.clickforsyria.com/#why-access" target="_blank" rel="noreferrer">Read the context and sources</a>.</p>
        <p>When you visit a supported site, Click for Syria helps you ask the company to review its restrictions and restore access where permitted.</p>
        <div className="onboarding-actions"><button className="primary" onClick={() => setStep('how')}>Show me how <Icon name="arrow" /></button><button className="text-button" onClick={() => setStep('survey')}>Skip introduction</button></div>
        <p className="muted">No account needed. You decide what to send.</p>
      </div>
      <img className="welcome-stamp" src={stamp} alt="An illustrated postage stamp of Damascus" />
    </div>}
    {step === 'how' && <>
      <h2 ref={heading} tabIndex={-1}>Look for us in the corner.</h2>
      <div className="guide-layout"><div>
      <ol className="onboarding-instructions">
        <li><strong>Visit a supported company’s website.</strong> Look for the notice or the Click for Syria button.</li>
        <li><strong>Review the report and edit the draft.</strong> Make the request your own.</li>
        <li><strong>Open Gmail or copy the email.</strong> You choose whether to send it.</li>
      </ol>
      <p className="muted">Minimize keeps the corner button. Close for this page removes it here. Hide options lets you pause reminders for a day or until you restore them.</p>
      <p className="onboarding-toolbar"><strong>You can also act from the toolbar.</strong> Pin Click for Syria in Chrome’s Extensions menu to see companies, prepare an email anytime, or change your settings.</p>
      </div>
      <div className="onboarding-example">
        <div className="onboarding-demo-tabs" aria-label="Website example"><span>Example on figma.com</span><button className="text-button" aria-pressed={!demo} onClick={() => setDemo(false)}>Notice</button><button className="text-button" aria-pressed={demo} onClick={() => setDemo(true)}>Draft</button></div>
        {demo ? <div className="onboarding-demo-content"><label className="field-label" htmlFor="welcome-example-message">Example message</label><textarea id="welcome-example-message" rows={4} value={message} onChange={event => setMessage(event.target.value)} /><p className="muted">In the extension, use Open Gmail draft or Copy email. This example sends nothing.</p></div> : <div className="onboarding-demo-content"><div className="onboarding-notice"><h3>Reported access issue on Figma</h3><p>Ask Figma to review access for eligible users in Syria.</p><button className="primary" onClick={() => setDemo(true)}>Preview an email</button></div><img className="onboarding-corner-logo" src={miniLogo} alt="Look for the Click for Syria corner button" /></div>}
      </div>
      </div>
      <div className="onboarding-actions"><button className="secondary" onClick={() => setStep('why')}>Back</button><button className="primary" onClick={() => setStep('survey')}>Continue</button></div>
    </>}
    {step === 'survey' && <OnboardingSurvey telemetry={telemetry} onContinue={() => setStep('privacy')} onBack={() => setStep('how')} />}
    {step === 'privacy' && <>
      <h2 ref={heading} tabIndex={-1}>Ready to try it on a website?</h2>
      <div className="guide-layout"><div>
      <p>We’ll open Figma so you can see CFS in context. Look for the notice or corner button. You don’t need to sign in or send an email.</p>
      <div className="onboarding-actions"><button className="secondary" disabled={busy} onClick={() => setStep('survey')}>Back</button><button className="primary" disabled={busy} onClick={() => { void finish(figma); }}>Try it on Figma</button></div>
      <p className="muted">{consent ? 'Optional usage sharing is selected.' : 'Usage sharing is off.'} You can change this here or in Settings.</p>
      {error && <p className="onboarding-error" role="alert">{error}</p>}
      <div className="onboarding-links"><button className="text-button" disabled={busy} onClick={() => { void finish(); }}>I’ll try it later</button><button className="text-button" disabled={busy} onClick={() => setStep('websites')}>See supported websites</button></div>
      </div><div className="onboarding-sharing">
        <h3>Help improve Click for Syria</h3>
        <p className="muted">This optional choice shares activity counts and pilot task results with PostHog in the US. Review the details below before deciding.</p>
        <label className="onboarding-consent"><input type="checkbox" aria-describedby="first-run-usage-disclosure" checked={consent} disabled={busy || saved || !telemetry.configured} onChange={event => setConsent(event.target.checked)} /><span>Yes, I agree to share these counts and task results to help improve CFS. (Optional)</span></label>
        <p className="muted" role="status">{consent ? 'Usage sharing is selected. You can turn it off in Settings.' : 'Not selected. Usage sharing will stay off. All features still work.'}</p>
        {!telemetry.configured && <p className="muted">Usage sharing is not configured in this build. You can still use all the action tools.</p>}
        <UsageDisclosure id="first-run-usage-disclosure" />
      </div></div>
    </>}
    {step === 'websites' && <>
      <h2 ref={heading} tabIndex={-1}>See where CFS works</h2>
      <p>Visit a supported website to see CFS while you browse. You can also prepare emails from the toolbar anytime.</p>
      <label className="field-label" htmlFor="welcome-company-search">Find a supported website</label>
      <input type="search" id="welcome-company-search" placeholder="Search companies" value={query} onChange={event => setQuery(event.target.value)} />
      <ul className="company-list onboarding-websites">{matches.map(item => <li key={item.id}><button disabled={busy} onClick={() => { void finish(item); }}><span>{item.service}</span><small>Visit website</small></button></li>)}</ul>
      {!matches.length && <p role="status">No companies match “{query}”.</p>}
      <div className="onboarding-actions"><button className="secondary" disabled={busy} onClick={() => setStep('privacy')}>Back</button><button className="text-button" disabled={busy} onClick={() => { void finish(); }}>I’ll try it later</button></div>
    </>}
    {step === 'done' && <>
      <h2 ref={heading} tabIndex={-1}>{destination ? `${destination} is open in a new tab.` : 'You’re ready to browse.'}</h2>
      <p>Look for the Click for Syria notice or corner button on supported websites. You can close this welcome tab and browse normally.</p>
      <p className="muted">Notices follow your settings. If you’ve disabled CFS or hidden a company, that preference still applies.</p>
      <p role="status">Usage sharing is {consent && telemetry.configured ? 'on' : 'off'}. You can change this in Settings.</p>
      <button className="secondary" onClick={onOpenMenu}>Open extension menu</button>
    </>}
    {error && step !== 'privacy' && <p className="onboarding-error" role="alert">{error}</p>}
  </section>;
}
