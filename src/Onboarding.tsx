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
  const [demo, setDemo] = useState<'notice' | 'draft' | 'minimized'>('notice');
  const [message, setMessage] = useState('Hello Figma team,\n\nPeople in Syria have reported trouble signing in. Could you check what’s happening, restore access where possible and explain any limits that remain?\n\nThank you.');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [destination, setDestination] = useState('');
  const example = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => { window.scrollTo(0, 0); heading.current?.focus(); }, [step]);

  useEffect(() => {
    const target = demo === 'draft' ? 'textarea' : demo === 'minimized' ? '.onboarding-corner-logo' : '.primary';
    example.current?.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
  }, [demo]);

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
        <h2 ref={heading} tabIndex={-1}>What if you couldn’t open the file your team just shared?</h2>
        <p>People in Syria have reported trouble signing in to Figma. For a designer, that can mean missing a client’s comments or being unable to hand over finished work.</p>
        <p>The U.S. and EU lifted broad economic sanctions in 2025. Some legal limits remain, and some companies still restrict access. <a href="https://www.clickforsyria.com/#why-access" target="_blank" rel="noreferrer">Read the context and sources</a>.</p>
        <p>Next time you visit a site like Figma, look for Click for Syria in the corner. You can ask the company to review the problem and restore access where it can.</p>
        <div className="onboarding-actions"><button className="primary" onClick={() => setStep('how')}>Show me how <Icon name="arrow" /></button><button className="text-button" onClick={() => setStep('survey')}>Skip introduction</button></div>
        <p className="muted">No account needed. You decide what to send.</p>
      </div>
      <img className="welcome-stamp" src={stamp} alt="An illustrated postage stamp of Damascus" />
    </div>}
    {step === 'how' && <>
      <h2 ref={heading} tabIndex={-1}>Try the corner button.</h2>
      <div className="guide-layout"><div>
      <ol className="onboarding-instructions">
        <li><strong>Browse as you normally would</strong> On supported sites, you’ll see a notice like this one.</li>
        <li><strong>Select “Email Figma”</strong> Edit the practice message here. On a real site you can also check the sources.</li>
        <li><strong>Open Gmail or copy the email</strong> You choose whether to send it.</li>
      </ol>
      <p className="muted">Try the minus button to tuck the notice away. Click the corner icon to bring it back. You can also hide reminders for a company on its site.</p>
      <p className="onboarding-toolbar"><strong>Prefer the toolbar?</strong> Pin Click for Syria in Chrome’s Extensions menu to find a company or edit a draft anytime.</p>
      </div>
      <div className="onboarding-example">
        <div className="onboarding-demo-tabs">
          <svg width="17" height="17" aria-hidden="true"><use href={'services.svg#' + figma.id} /></svg>
          <span>figma.com</span>Practice only
        </div>
        <div className="onboarding-demo-content" ref={example}>
          {demo !== 'minimized' && <div className="onboarding-notice">
            <div className="demo-brand">
              <img src={miniLogo} alt="" width="25" height="25" />Click for Syria
              <button type="button" aria-label="Minimize example" onClick={() => setDemo('minimized')}><Icon name="minimize" /></button>
            </div>
            {demo === 'notice' ? <>
              <h3>People in Syria report trouble signing up for Figma.</h3>
              <p>Ask Figma to restore account access for eligible users.</p>
              <button className="primary" onClick={() => setDemo('draft')}><Icon name="mail" size={16} />Email Figma</button>
            </> : <>
              <label className="field-label" htmlFor="welcome-example-message">Example message</label>
              <textarea id="welcome-example-message" rows={6} value={message} onChange={event => setMessage(event.target.value)} />
              <p className="muted">This practice draft stays here. Nothing is sent.</p>
              <button className="text-button" onClick={() => setDemo('notice')}>Back to notice</button>
            </>}
          </div>}
          {demo !== 'draft' && <div className="demo-launcher">
            {demo === 'minimized' && <span role="status">Click to reopen</span>}
            <button className="onboarding-corner-logo" aria-label={demo === 'minimized' ? 'Reopen example' : 'Hide example'}
              onClick={() => setDemo(demo === 'minimized' ? 'notice' : 'minimized')}>
              <img src={miniLogo} width="34" height="34" alt="" />
            </button>
          </div>}
        </div>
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
