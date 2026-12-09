# Development Log — Click for Syria

A living document tracking every significant decision, trade-off, and architectural choice made during the development of this project. The goal is to capture the *why* behind everything so I can go back and remember how and why I built each part — useful for walking through the project, explaining my process, and understanding the reasoning behind specific choices.

---

## Table of Contents

1. [Project Origin & Purpose](#1-project-origin--purpose)
2. [Tech Stack Decisions](#2-tech-stack-decisions)
3. [Architecture Decisions](#3-architecture-decisions)
4. [Feature Decisions](#4-feature-decisions)
5. [Data & Content Decisions](#5-data--content-decisions)
6. [Build & Tooling Decisions](#6-build--tooling-decisions)
7. [Known Trade-offs & Deferred Work](#7-known-trade-offs--deferred-work)
8. [Version History](#8-version-history)
9. [Future Considerations](#9-future-considerations)

---

## 1. Project Origin & Purpose

**Date:** January 2026

**Context:** In December 2025, the US Treasury lifted sanctions on Syria following a change in government. The EU aligned shortly after. Despite this, major tech platforms — OpenAI, Figma, PayPal, Slack, Udemy, GitLab, Coursera, Apple App Store, and others — continued to block access for users in Syria. Not because of new policy, but because of outdated compliance rules, inertia, and a lack of prioritization.

**The Problem:** Syrian citizens rebuilding their country couldn't access critical tools for education, work, communication, and finance. The policy barrier was gone, but the technical and corporate barriers remained.

**The Solution:** A browser extension that intercepts visits to these blocked platforms and gives users a one-click path to contact decision-makers at those companies via email, LinkedIn, and social media.

**Why an extension specifically?** The extension model puts the action exactly where the friction is — at the moment a user hits a blocked service. No separate app to open, no context switching. The frustration of being blocked becomes the trigger for advocacy.

**Companion site:** [unblocksyria.com](https://unblocksyria.com) — broader resources and awareness beyond the extension.

---

## 2. Tech Stack Decisions

### React 19 + TypeScript

**Decision:** Use React with TypeScript for all UI components.

**Why:** The UI has multiple views with shared state (home → email → linkedin → insta → thankyou), which maps naturally to React's component model. TypeScript was important specifically because Chrome's extension APIs are easy to mistype — the three-context architecture (popup, background, content script) involves message passing between isolated environments, and typed message interfaces caught several bugs at compile time that would have been painful to debug at runtime. React 19 was current and the team had existing familiarity.

**Trade-offs:**
- React adds ~130KB to the extension bundle. Vanilla JS would be lighter. We accepted this because dev speed and maintainability mattered more than bundle size for an advocacy tool where iteration speed was critical.
- React inside a Shadow DOM requires a non-standard CSS setup — styles can't be loaded the normal way. This added setup complexity (covered in Architecture section).

### Vite

**Decision:** Use Vite as the build tool.

**Why:** Fast HMR during development, native ESM support, and the CRXJS plugin (which handles the Chrome extension build pipeline) is Vite-native. Without HMR, every code change requires a full rebuild, manually reloading the extension in `chrome://extensions`, and reloading the test page — a slow loop. CRXJS + Vite makes the extension update in place on save.

**Trade-offs:** Vite 7 (latest at build time) had some rough edges with CRXJS. A few config details required careful plugin ordering.

### No External State Library

**Decision:** React's built-in `useState`/`useEffect` hooks plus `chrome.storage.sync` for persistence — no Redux, no Zustand.

**Why:** The state surface is small: current view, user name, minimized state, dismissed state, and which site is active. Adding a state library here would be the wrong level of abstraction. `chrome.storage.sync` handles the only truly persistent state (the user's name), and it syncs across Chrome profiles and devices automatically.

**Trade-offs:** If the app grows — more views, more cross-component state — prop-drilling will become a problem and something like Zustand would be worth adding at that point.

---

## 3. Architecture Decisions

### Chrome Extension Manifest V3 (MV3)

**Decision:** Build on MV3, not the legacy MV2.

**Why:** MV2 is deprecated. Chrome began phasing it out in 2024, and extensions can no longer be submitted to the Chrome Web Store using MV2. MV3 is the correct long-term foundation.

**What this changed about the architecture:** MV3 replaces persistent background pages with service workers. Service workers are stateless and can be terminated at any time by the browser. This meant I couldn't rely on the background script holding in-memory state between events — everything has to be derived fresh from the current tab URL when needed. This directly shaped the Push/Pull messaging pattern described below.

### Shadow DOM for the Overlay

**Decision:** Inject the overlay React app into a Shadow DOM root, not directly into the page's DOM.

**Why:** Host websites have their own CSS — broad selectors, global resets, custom font stacks. Without Shadow DOM isolation, the extension overlay inherits those styles and breaks unpredictably on every site it runs on. ChatGPT looks different from Figma which looks different from PayPal. Shadow DOM creates a hard boundary: styles inside don't leak out, and styles outside don't leak in.

**How it's structured:**
```
document.body
  └── #click-for-syria-host  (element I create)
       └── shadowRoot         (Shadow DOM boundary)
            ├── <style>        (all CSS injected inline here)
            └── <div id="root"> (React mounts here)
```

**The CSS problem this created:** Normally, CSS imported in a React component gets injected into `<head>`. That doesn't work inside a Shadow DOM — `<head>` is outside the boundary. The solution was Vite's `?inline` import modifier, which returns a CSS file as a plain string instead of auto-injecting it:

```typescript
import emailStyles from './SelectEmail.css?inline'
// emailStyles is now a string — inject it manually
const style = document.createElement('style')
style.textContent = emailStyles
shadowRoot.appendChild(style)
```

Every component's CSS is imported this way and injected at mount time.

**Trade-offs:** More setup than a standard React app, but the result is an overlay that works identically on every blocked site regardless of the host page's styles. Worth it.

### Push/Pull Messaging Pattern (Background ↔ Content Script)

**Decision:** Use a two-way communication pattern between the background service worker and the content script, rather than relying solely on the background pushing messages.

**Why this was needed:** There are two distinct timing scenarios when a user visits a blocked site, and each one creates a different failure mode:

1. **Normal navigation** — the page loads fresh. The background fires `chrome.tabs.onUpdated`. It detects the domain and sends `SHOW_NOTICE` to the content script. But the content script might not have registered its listener yet — the message arrives and is lost.

2. **SPA navigation** — sites like ChatGPT are Single Page Applications. The user navigates from `/auth` to `/chat` without a full page reload. The background fires `onUpdated`, but the content script was already loaded on the initial page load and misses the event.

**The solution:**
- **Push:** Background sends `SHOW_NOTICE` to the content script when it detects a matching URL on tab update. Handles normal navigation when timing works out.
- **Pull:** Content script sends `CHECK_CURRENT_SITE` to the background immediately on its own initialization. The background checks the active tab's URL and responds. This handles both the race condition and SPA navigation.

Both mechanisms together mean the overlay shows reliably regardless of how the user arrived at the page.

**Trade-offs:** More code in both `background.ts` and `content.tsx`, and requires careful deduplication to avoid showing the overlay twice. But it's the only reliable solution given how extension messaging and SPA navigation interact.

### Dynamic Manifest Generation

**Decision:** Generate `manifest.json` at build time from `manifest.config.ts`, which imports `sites.ts`.

**Why:** The Chrome manifest needs a static list of URL match patterns declaring where to inject the content script. Without automation, every time a new company is added to `sites.ts`, you'd also have to manually update the manifest's `matches` array. That's two places to keep in sync — a maintenance burden that will inevitably cause bugs (content script not injecting on a site that's in the data, or injecting on a site that's been removed).

CRXJS accepts a TypeScript manifest config evaluated at build time, so the blocked sites array can be imported and the patterns generated automatically:

```typescript
// manifest.config.ts
import { blockedSites } from './src/shared/sites'
matches: blockedSites.map(s => `*://*.${s.domain}/*`)
// → ["*://*.chatgpt.com/*", "*://*.figma.com/*", ...]
```

Now `sites.ts` is the only place to touch when adding a new platform.

**Trade-offs:** Requires a full rebuild whenever `sites.ts` changes, since the manifest is generated at build time. Acceptable for this use case. Also creates a dependency on CRXJS — if we ever migrate away from it, the manifest generation logic needs to be rebuilt.

### Asset Loading in Content Scripts

**Decision:** Use `chrome.runtime.getURL()` for all image assets referenced in the content script.

**Why:** Content scripts run in the context of the host page. A path like `/assets/openai.jpg` resolves relative to the *host website*, not the extension bundle — so it breaks. `chrome.runtime.getURL('assets/openai.jpg')` returns the correct `chrome-extension://[id]/assets/openai.jpg` URL.

**Requirement:** Assets loaded this way must be listed as `web_accessible_resources` in the manifest, otherwise Chrome blocks them. CRXJS handles this automatically for assets in `public/`.

---

## 4. Feature Decisions

### Three Outreach Channels (Email, LinkedIn, Instagram)

**Decision:** Support three distinct outreach flows rather than just one.

**Why:** Different users are comfortable with different platforms. More importantly, reaching decision-makers through multiple vectors increases the chance that someone responds. Email is direct and formal. LinkedIn reaches specific people (policy, legal, leadership) in a professional context. Instagram amplifies awareness to a broader audience, beyond just the companies themselves.

**Trade-offs:** Three flows means three components to maintain. The LinkedIn flow is also the weakest UX — users have to manually open LinkedIn, find the contact, and paste the message — because LinkedIn's API doesn't allow third-party DMs. It's more of a "prompt + copy text" tool than true automation. Worth keeping for the channel value, but worth being honest about the friction.

### Pre-filled, Editable Outreach Templates

**Decision:** Pre-write the email subject, body, and LinkedIn message — but make them editable before sending.

**Why:** Zero friction for users who want to act immediately. The templates reference the December 2025 OFAC sanctions lift by name and link to unblocksyria.com, which grounds the ask in specific policy reality and makes it harder for recipients to dismiss. Users who want to personalize further still can.

**Trade-offs:** Template text goes stale. If the political situation changes or specific contacts move roles, the templates need updating. Pre-filled emails can also feel impersonal to recipients — but the tradeoff is that significantly more people will send a templated message than write one from scratch.

### Gmail Compose Link (Not `mailto:`)

**Decision:** Open Gmail using the `https://mail.google.com/mail/?view=cm&to=...&su=...&body=...` URL scheme instead of `mailto:`.

**Why:** `mailto:` opens whatever the system default email client is — often Apple Mail on macOS, or nothing if no client is configured. The Gmail URL opens Gmail directly in a new tab with everything pre-filled. Given the likely audience for this extension, optimizing for Gmail is the right default.

**Trade-offs:** Users without Gmail accounts land on a Gmail sign-in page. A future improvement could detect the user's email provider and adapt accordingly.

### Instagram Post as a Downloadable PNG

**Decision:** Generate a 1080×1920 Instagram Story image from a DOM element using `html-to-image`, and offer it as a PNG download.

**Why:** Instagram's API doesn't allow third-party apps to post directly. The only viable path is generating the image and having the user upload it themselves. `html-to-image` lets the post template be designed in React/CSS (familiar tooling, easy to iterate visually) and exported as a pixel-accurate PNG — much simpler than building the same thing with the canvas API.

**Trade-offs:** Extra friction for the user (download → open Instagram → post). The image is also a static template with no in-image text customization. `html-to-image` can be slow on complex DOM trees and has known edge cases with certain CSS properties — the template was kept simple specifically to avoid those.

### Thank You Screen

**Decision:** Show a success screen after the email flow completes.

**Why:** Gives clear confirmation that the action was taken, and provides a moment of emotional closure — the user did something meaningful. The Syrian flag in the background reinforces the human element of the cause.

**Why only after email:** The Thank You screen only follows the email flow because that's the only flow where we can infer the action was attempted (the Gmail tab opened). LinkedIn and Instagram involve external steps we can't detect. Adding a manual "I sent it" confirmation button to those flows would solve this — deferred to v1.1.

### User Name Input (Popup)

**Decision:** Let users enter their name in the extension popup, stored via `chrome.storage.sync`.

**Why:** Emails and LinkedIn messages are personalized with the sender's name. `chrome.storage.sync` syncs across Chrome profiles and devices automatically, so it's set once and available everywhere.

**Trade-offs:** It's optional — templates fall back gracefully if no name is entered. That's the right default: don't block action on configuration.

---

## 5. Data & Content Decisions

### `src/shared/sites.ts` as Single Source of Truth

**Decision:** All blocked site data — domains, display names, contacts — lives in one TypeScript file imported by both the manifest config and the UI.

**Why:** Avoids the sync problem between config and runtime data. Typed with TypeScript interfaces (`BlockedSite`, `Contact`) so mistakes are caught at build time. Adding a new company is one entry in one file — the manifest patterns, content script matching, and all UI derive from it automatically.

**Trade-offs:** Requires a rebuild to update data. If contact information changes (someone leaves a company, an email bounces), the extension needs a new release. The right fix is to fetch contact data from a hosted JSON endpoint at unblocksyria.com, allowing updates without an extension release. This was deferred because it adds backend complexity and v1.0.0 was built as a one-day MVP.

### Companies Covered in v1.0.0

Chosen based on: high user impact, confirmed blocking of Syrian IPs, and identifiable policy/compliance contacts.

| Company | Why Included |
|---------|-------------|
| OpenAI / ChatGPT | High-impact AI tools, confirmed blocked |
| Figma | Critical design tool for professionals |
| PayPal | Essential for financial access |
| Anthropic / Claude | AI tools, same category as OpenAI |
| Gemini (Google) | AI tools, policy contacts at Google available |
| Slack | Business communication |
| Udemy / Coursera | Education platforms |
| Apple App Store | Blocks entire iOS ecosystem |
| GitLab | Dev tooling, source control |

**Left out (and why):**
- Google Search / YouTube: Not clearly blocked, more nuanced situation
- AWS / Azure / GCP: Partial blocks, harder to identify actionable contacts
- GitHub: Reported to have re-enabled access after an earlier sanctions lift — needs verification before adding

### Contact Selection

All contacts are policy, legal, trust & safety, or executive-level roles — people with the authority or influence to make the policy change, not generic support addresses. Contacts were researched manually for v1.0.0. No verification process exists yet; this is a known gap.

---

## 6. Build & Tooling Decisions

### CRXJS Vite Plugin

**Decision:** Use `@crxjs/vite-plugin` to handle the Chrome extension build pipeline.

**Why:** Generates `manifest.json` from a TypeScript config, handles content script / background worker / popup bundling in a single Vite build, provides HMR for extension development, and automatically manages `web_accessible_resources` declarations. It's the most complete solution in the Vite ecosystem for this.

**Trade-offs:** CRXJS is community-maintained, not an official Google product. There have been periods of slower maintenance. Also locks the project into Vite as the build tool — which is fine, but worth noting.

### ESLint

**Decision:** Flat ESLint config format (`eslint.config.js`) with typescript-eslint and the react-hooks plugin.

**Why:** The react-hooks plugin catches missing `useEffect` dependencies at lint time, which is a common source of subtle bugs. Flat config is the current ESLint standard (legacy `.eslintrc` is deprecated).

---

## 7. Known Trade-offs & Deferred Work

Things knowingly not done in v1.0.0 and why:

| Issue | Why Deferred | Future Path |
|-------|-------------|-------------|
| Contact data goes stale | No backend needed for v1.0 | Fetch from hosted JSON at unblocksyria.com |
| LinkedIn/Instagram require manual steps | Platform API restrictions | No good alternative without native app |
| Only email has a ThankYou screen | Can't detect LinkedIn/Instagram completion | Add "I sent it" confirmation buttons |
| Chrome only | Ship fast, largest market share | Port to Firefox with webextension-polyfill |
| papaparse included but unused | Planned for CSV contact import | Use it or remove it in v1.1 |
| No analytics | Privacy-first, keep scope minimal | Anonymized counters for impact tracking |
| Static outreach templates | No time to build template editing | Let users preview and edit before sending |

---

## Analytics Feature — March 2026

**What was built:** Two-sided analytics — users see their own impact locally in the extension popup, and the team can see aggregate stats across all users via a backend database once the website ships.

The feature tracks two actions: `email_draft_opened` (when the Gmail compose window is opened) and `post_generated` (when the user clicks the Instagram story download button). LinkedIn is intentionally excluded since there's no clean moment to track — the message is just copied to clipboard with no confirmation.

**Why these semantics:** The decision to call the event `email_draft_opened` rather than `email_sent` was deliberate. We can't know whether the user actually hit Send in Gmail — we only know they opened the draft. Same logic for posts: we track when the user clicks Download, not when the file saves, because that's the first observable proxy for user intent. This is consistent across both events.

**The privacy model:** Each extension install gets a random UUID (`crypto.randomUUID()`) generated via `chrome.runtime.onInstalled` and stored in `chrome.storage.local`. This ID has no connection to any real identity — it's literally just a number. It lets the team distinguish "1,000 emails from 1,000 users" vs "1,000 emails from 5 power users," which matters a lot for understanding actual campaign reach. No names, no emails, no browsing data. The ID gets validated on every use and regenerated if it's missing or corrupted.

**The architecture:** Content scripts in MV3 can only fetch URLs in `host_permissions`. Rather than adding the analytics API domain to the manifest (which would require updating `host_permissions` for every content script match), the HTTP request is routed through `background.ts` via `chrome.runtime.sendMessage`. The content script calls `trackAction()` from `analytics.ts`, which updates local counts instantly and then sends a `TRACK_ACTION` message to the background worker. The background worker fires the POST and forgets it — no retry, no UI blocking, no awaiting. A failed ping is silently dropped. This means the server-side count is a lower bound, not an exact count, which is acceptable for campaign metrics.

**Local display:** The popup (`App.tsx`) reads `analytics:emailsSent`, `analytics:postsGenerated`, and `analytics:byCompany` from `chrome.storage.local` on mount. It shows a "Your Impact" section that only appears after a user has taken at least one action. The company breakdown is sorted by count descending. This gives users a sense of their own contribution, which is motivating for an advocacy tool.

**Remote backend (Phase 2 — deferred):** The extension is ready to send pings to `https://clickforsyria.com/api/track` but the backend doesn't exist yet. The plan is a Vercel serverless function that validates the payload and writes to Supabase. The dashboard will live on the click-for-syria website when it's built. The API URL is configurable via `VITE_ANALYTICS_API_URL` at build time so it can be pointed at a staging endpoint without code changes.

**Trade-offs accepted:**
- No retry logic — fire-and-forget means failed pings are lost. For campaign metrics this is fine; exact counts aren't critical.
- `byCompany` uses `chrome.storage.local` key `analytics:byCompany` as a single JSON object. Non-atomic read-modify-write means a race condition is theoretically possible if two actions fire simultaneously, but this is negligible in practice.
- Two entries in `sites.ts` for the same parent company (e.g. `openai.com` and `chatgpt.com`) are tracked as separate domains, not rolled up. This is intentional — we track by domain, not by corporate owner.
- The popup shows stats from the previous mount if a user takes an action and immediately opens the popup. Reads happen on mount only, no live listener. This is acceptable.

---

## 8. Version History

### v1.0.0 — January 25, 2026

Built in a single day.

**What shipped:**
- Shadow DOM overlay injection on 12 blocked platforms
- Email outreach with pre-filled Gmail compose link
- LinkedIn outreach with contact list + copy-to-clipboard message
- Instagram story image generator (1080×1920 PNG download)
- Thank You screen after email flow
- User name input (popup) via `chrome.storage.sync`
- Dynamic manifest generation from `sites.ts`
- Packaged as `click-for-syria-v1.0.0.zip`

**Contributors:**
- **Faris Siddiqui** — Core architecture, popup, email flow, Thank You page, build/packaging
- **Yaseen Halabi** — Initial extension setup, Instagram post generator, bug fixes
- **sumaiyafarook** — Extension popup styling, company data additions
- **manhamirza23 / manhamirzaa** — userName feature, LinkedIn outreach, contact data updates

---

## 9. Future Considerations

- **Remote contact data** — Fetch site/contact data from a hosted JSON endpoint so it can be updated without shipping a new extension version. Highest-impact improvement.
- **Firefox support** — Port using `webextension-polyfill`. Main changes: `chrome.*` → `browser.*`, some Shadow DOM handling differences.
- **ThankYou for all flows** — Add "I sent it" confirmation buttons to LinkedIn and Instagram flows.
- **Expanded platform coverage** — GitHub (needs access verification), AWS, Microsoft 365, Adobe CC.
- **Localization** — Arabic language support for the overlay and templates.
- **Analytics** — Anonymized counters to understand which outreach paths are actually being used and measure impact.
- **Platform status tracking** — A `status: 'blocked' | 'unblocked' | 'partial'` field per site in `sites.ts` to track which companies have responded and updated their policies.

---

*Updated by Claude as development continues. Log significant decisions, new features, and anything worth remembering.*


## December 2026 pilot decisions

The pilot keeps the existing React, TypeScript, Vite, and Manifest V3 stack. The scope is now one evidence-backed Figma account-access campaign and one email flow. The earlier multi-platform templates and social flows remain in the historical source but are not entry points in the pilot. That lets us test whether people understand and choose a specific request before adding more channels.

The campaign asks Figma to clarify eligibility and review reported signup/signin restrictions. It distinguishes community observations from provider policy, names the date each source was checked, and uses the publicly listed legal address with an explicit routing limitation. The historical sanctions narrative above is not the current product claim. Unblock Syria is an evidence source, not a confirmed project partner or an owned companion site.

The extension now matches only HTTPS Figma domains. Content scripts read local preferences and respond to storage changes directly, so disabling and restoring an open notice do not depend on background tab messages or page reloads. This also removes the broad tabs permission. The nonmodal panel keeps the original website usable, and hiding/minimizing is reversible from the popup.

The email preview includes recipient, subject, and body. Gmail receives a draft URL only after a deliberate click; copying includes the same complete message. Neither handoff proves sending. Popup blocking, clipboard denial, and failed preference writes retain a useful recovery path instead of pretending the action worked. Independent browser review caught lost Escape focus and a popup name that could be lost on close. The final launcher now receives focus after persistence succeeds, and Save name makes its saved state explicit. Names in the message preview can still be used without saving them.

For the invited pilot, remote analytics is disabled. The previous backend was not established as healthy or safe, so rebuilding it would compete with the core experience and Friday deadline. We will use observed sessions and voluntary feedback with explicit denominators. Existing beta preference and local history keys remain available for rollback; no new tracking identifier is generated.

The website uses the same campaign data, actual extension screenshots, manual installation guidance, and an email-based feedback composer. It does not display synthetic impact counts. Feedback is prepared locally and only leaves the page when a participant chooses their email handoff. There is no receipt claim for emails we cannot observe.

Development used an isolated branch from the unpublished local baseline, preserving the original checkout. The release is version 1.1.0, with a source-identified deterministic ZIP and a retained previous package. Build and packaged-browser verification are recorded separately from public deployment and human pilot findings; none of those stages is interchangeable.


## Version 1.1.1 popup sizing fix

The toolbar menu could collapse into a narrow column because its HTML width was capped by 100vw. Chrome initially creates a very small popup viewport, then sizes that viewport from the page's contents. Tying the content width back to that starting viewport prevented the popup from growing. The ordinary-tab settings test in the first release did not exercise that native sizing behavior.

The popup now gives both html and body an explicit 400px width and minimum width, with no viewport-relative cap. The campaign overlay is unchanged. A regression check opens the actual toolbar popup through chrome.action.openPopup, waits for its dimensions to settle, and checks the viewport width, horizontal overflow, and a single-line title. This replaces the inadequate tab-only check for sizing.

## December 4, 2026: expanding the pilot around ordinary browsing

The Figma-only pilot gave us a working email journey, but it could not tell us whether people would notice useful opportunities while visiting services they already use. Faris corrected that scope. We kept the existing React, Vite, Shadow DOM, and Chrome storage stack, and moved campaign content into a shared service catalog instead of adding separate flows for each company. Version 1.1.1 remains a retained rollback package.

The reviewed catalog currently has 25 services. This is an evidence boundary, not a product limit. Each entry identifies its actual feature-level observations, dates, limitations, and domains. The older list of named-person contacts was not sufficient verification. Figma, Slack, and Notion have sourced contact routes; other entries offer current reports. Canva, Hugging Face, and Colab illustrate why incomplete testing must be labeled uncertain rather than treated as a block. Some records are available only through the toolbar because their evidence does not justify interrupting normal work.

Unblock Syria now has its own Shaghal extension. Its MIT source license does not license the website's dataset, and its terms require permission for bulk or programmatic access. We therefore ship reviewed, attributed summaries and links rather than sending browsing URLs to its API. The tradeoff is a manual refresh process. The pilot needs to demonstrate whether careful outreach and contextual action add enough value beside existing reporting tools.

The background worker now serializes preference, frequency, and count updates so tabs cannot reserve several notices at once. Automatic notices are small and do not take focus. A service can notify once in 24 hours; the overall limit is three notices in a rolling day with a 30-minute gap. Those limits are initial choices to test, not proof of the ideal frequency. Users can open a campaign explicitly, hide it until restored, or disable all notices. Global disable survives restoring an individual service. Local migration keeps the old name and choices while leaving the previous keys intact for rollback.

Optional measurement stays local and starts off. Counts separate eligible visits, suppressed notices, visible impressions, views, dismissals, attempted actions, and successful copies. Service and release identifiers permit comparisons without storing full URLs, message contents, or identities in exports. Export is a deliberate user action; it never uploads anything. Missing dates, disabled collection, and missing exports stay unknown. A requested Gmail draft does not establish sending. Only the latest 30 days enter an export, and older records are pruned when the extension next runs. Short-lived operational document tokens handle deduplication independently of consented event counts.

We inspected the original LinkedIn and image-sharing code rather than excluding those channels by definition. LinkedIn used an unverified first-contact greeting and broad sanctions claims. The Instagram template asserted every service was still banned and counted generation before the image finished. Those archived flows remain outside the active bundle. Copying a current report link is a useful sharing action with much less factual and interface risk; the complete email preview, Gmail handoff, copy fallback, and explicit saved signature remain supported.

Verification is recorded in the expanded release report and the parent workspace's qa and evidence directories. It includes controlled service journeys, rate-limit and privacy tests, real-site checks, upgrade behavior, and the packaged native toolbar. These are engineering checks, not participant feedback or measured humanitarian impact.


## December 4: consented remote measurement and saved feedback (1.3.0)

Faris selected PostHog Cloud FREE and made remote analytics and saved feedback release requirements. Preserve 1.2.0 as the reviewed expanded/local-only checkpoint. New remote consent is independent of prior local counting. A custom MV3 transport persists bounded queues and retry identities, avoids SDK browser assumptions, and keeps campaign interactions usable during failures. Feedback is separately submitted through a custom form and the supported PostHog survey response format. Website feedback uses a small serverless forwarder without a new database.

The account UI confirms the capped free plan with no card, 1M events and 1,500 survey responses. Automatic capture/replay are disabled and IP discard is enabled. A project-restricted one-day admin key was created only after Faris's explicit confirmation; it is used locally for provisioning/readback and never included in either product. Private reporting uses consented identity denominators and excludes internal QA. Eleven events from an extracted QA package were read back, including a complete ordered notice-to-draft funnel and saved survey response. Stored payloads had no IP, GeoIP, browser, OS, URL, name or email enrichment. A private response table provides a usable review path for a provider survey-detail rendering bug. Final release verification includes the exact pilot package and preview download.

## December 8, 2026: 1.4.2 local package

Combined the toolbar redesign from extension-1.3.1 with the corner-launcher fix from extension-1.4.1. The earlier downloads still contained the dropdown menu because they were built from the older toolbar source. This separate source snapshot preserves both working directories. The toolbar now opens to company search, with Home, Settings, and Feedback navigation and editable email drafts.

## December 8, 2026: keep the installed folder as the working checkout

The installed Downloads folder is now the `beta` checkout, based on `f3fcbe46358f09a1677e5dfa455f14f23f530737`. Its name stays `click-for-syria-1.4.0` even though the extension is 1.4.4. Chrome Profile 10 already points to its `dist/`, so keeping that path lets Faris build here and reload the existing extension. Source and runtime stay in the same commit; release ZIPs are optional outputs inside the ignored `releases/` directory.

The prior installed build and metadata were copied into a local migration backup before replacement. Existing backups and the older source folder, including its uncommitted work, were preserved. The private pilot environment was copied into ignored `.env.local`. GitHub had no beta branch, and its main commit was already an ancestor of the tested commit. The origin remote points directly to the shared GitHub repository; publishing beta uses a normal push.

The in-place build reproduces all 13 committed runtime files byte for byte. Lint, 25 unit and worker tests, the packaged privacy harness, and both browser harnesses passed with external browser requests intercepted. The toolbar harness now saves its screenshot inside ignored `test-results/` and waits for persisted consent before asserting checkbox state. No application source or runtime changed during this migration. Future work belongs in this checkout, with Chrome Reload and a refresh of already-open supported tabs after a build.

## December 8, 2026: reconcile the toolbar release as 1.4.5

The side-session handoff was checked against the actual archives. Both old 1.4.2 copies contain the dropdown and have a different checksum from their original test report. The retained 1.4.4 archive contains the searchable menu, and its later source matches this checkout's application code. Those older folders and packages remain untouched. The Downloads checkout remains the only current source.

Version 1.4.5 adds the installed manifest version to Settings. The campaign panel now calls its logo-preserving action Minimize; closing for the current page explains that a reload or new visit restores the launcher, and company hiding identifies Settings as the restoration route. Existing cooldown, daily-limit, zero-frequency, dismissal, and privacy behavior stays in place. The 1.4.4 runtime is backed up locally before the build.

Packaging now requires clean committed source and an exact match to committed runtime files, records the source commit and tree alongside per-file hashes, and refuses existing archive or checksum paths. Changed packages must use a new version. This prevents repeating the silent replacement that made the 1.4.2 evidence unreliable. The manual ZIP is the handoff artifact; the store ZIP is generated from the same runtime.

Build, lint, 25 tests, toolbar and launcher browser checks, and an in-place upgrade simulation passed before packaging. The toolbar check now verifies both Gmail and copy actions plus the installed version. The upgrade check preserves a saved signature, global disable, zero frequency limits, hidden companies, onboarding, opt-out, and its retained deletion reference in an isolated profile. Final delivery also requires running these browser and privacy checks against the extracted ZIP, with its checksum and results recorded in an adjacent local verification report. GitHub publishing remains blocked by invalid local authentication until login is renewed.

## December 8, 2026 — Faster public totals, 1.5.6

Added five-minute disjoint action_summary batches with schema 3 and fresh usage notice 2026-12-08.3. Pending-data alarms, stable retry IDs, coarse observation dates, QA exclusion, opt-out and seven-day queue bounds remain. Prior daily consent and pending behavioral data are invalidated; feedback and preferences remain. Bundled privacy, usage disclosure and store disclosure source explain timing and public aggregates. New fields do not include company, URL, message content or action timestamps.

Public endpoint v3 accepts current-day batches, completed legacy daily totals and labeled historical actions with UUID deduplication. Four existing measurement insights were updated and ran successfully; feedback and welcome survey queries remain unchanged. Unit and packaged-worker tests cover five-minute alarm scheduling, no immediate upload, retries, disjoint counts, rollover, consent migration and no passive telemetry. SQL fixtures cover mixed schemas, same-day batches and QA/invalid exclusions. No synthetic events were ingested into production.
