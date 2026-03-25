# Analytics Feature Design
**Date:** 2026-03-25
**Project:** Click for Syria (Chrome Extension)

---

## Overview

Add analytics tracking so users can see their own advocacy impact locally (in the extension popup), and the Click for Syria team can see aggregate stats across all users (via a backend database).

---

## What We Track

Two actions are tracked:
- `email_draft_opened` — user clicked "Send Email" and a Gmail compose draft was opened in a new tab. This is the closest trackable moment — we cannot detect whether the user actually hit Send in Gmail. This is a known limitation and is intentional. The event name reflects this accurately.
- `post_generated` — user clicked the download button and an Instagram post image was generated and downloaded.

LinkedIn messages are **not** tracked.

Every tracked event includes:
- Which action (`email_draft_opened` | `post_generated`)
- Which site triggered it — this is the `BlockedSite.domain` value from `sites.ts` (e.g. `openai.com`, `figma.com`, `gemini.google.com`)
- An anonymous install ID (random UUID, explained below)

**Multi-contact sends:** The email flow allows selecting multiple contacts in one send. This counts as one `email_draft_opened` event regardless of how many contacts were included. This is intentional — we track user intent to act, not number of recipients.

**Multi-domain companies:** Some companies have multiple entries in `sites.ts` (e.g. `openai.com` and `chatgpt.com` are both OpenAI). These will appear as separate keys in `byCompany`. This is by design — we track by domain, not by parent company.

---

## Privacy Model

The install ID is generated during extension installation (`chrome.runtime.onInstalled`) in `background.ts` and stored in `chrome.storage.local`. This avoids race conditions from lazy generation. The ID:
- Is a random UUID with no connection to any real identity
- Is never combined with the user's name or any PII
- Allows the team to distinguish "1,000 emails from 1,000 users" vs "1,000 emails from 5 users"
- Allows deduplication if an event fires multiple times accidentally

If the stored ID is missing or not a valid UUID format at event time, a new one is generated and saved before proceeding.

No names, no emails, no browsing history — just a random number per install.

---

## Local Data (chrome.storage.local)

```
analytics:installId      → "a3f9c2b1-..."   (UUID, set on install)
analytics:emailsSent     → 3                 (running total of email_draft_opened events)
analytics:postsGenerated → 1                 (running total)
analytics:byCompany      → {                 (total outreach count per domain)
  "openai.com": 2,
  "figma.com": 1,
  "paypal.com": 1
}
```

`byCompany` increments for **any** tracked action on that site — email or post both count as one outreach.

**Popup refresh:** The popup reads these values once on mount (standard `useEffect` pattern). This means if a user takes an action and immediately opens the popup, they may see counts from the previous mount. This is acceptable — the popup is opened on demand and re-reads storage each time it opens.

---

## Remote Data (Supabase — `events` table)

| Column | Type | Notes |
|---|---|---|
| `id` | auto-increment | Supabase handles |
| `install_id` | text | anonymous UUID |
| `action` | text | `email_draft_opened` \| `post_generated` |
| `site` | text | `BlockedSite.domain` value, e.g. `openai.com` |
| `created_at` | timestamp | auto-set by Supabase on insert |

`created_at` reflects when the server received the event, not when the user acted. Since the ping is fire-and-forget with no retry, the server-side count is a **lower bound** — failed pings are silently lost. This is acceptable for a campaign metrics use case.

This schema supports queries like:
- Total actions ever
- Actions per site (which company is getting the most pressure)
- Unique installs that have acted
- Email drafts vs posts breakdown

---

## Architecture

```
Extension (user's browser)
  └─ trackAction("email_draft_opened", "openai.com")
       ├─ writes to chrome.storage.local (instant, local)
       └─ chrome.runtime.sendMessage → background.ts
            └─ background.ts fires POST https://clickforsyria.com/api/track
               (fire-and-forget, no retry)

Vercel serverless function (/api/track)
  └─ validates action + site
  └─ writes one row to Supabase
  └─ returns { ok: true } on success
  └─ returns { ok: false, error: "..." } with HTTP 400 on invalid input

Supabase (Postgres)
  └─ stores events table
  └─ future dashboard queries this directly
```

**Why route through background.ts:** Content scripts in Manifest V3 can only fetch URLs listed in `host_permissions`. To avoid adding the analytics domain to every content script's permissions, the fetch is routed through the background service worker via `chrome.runtime.sendMessage`. The background worker handles the outbound HTTP request.

The extension never talks to Supabase directly. Supabase credentials live only in Vercel environment variables — never in the extension bundle.

---

## Code Changes (Extension Repo)

### Modified: `src/background.ts`

Add a message listener for `TRACK_ACTION` messages. When received, fire the POST to the analytics API endpoint. The background worker handles all outbound analytics HTTP requests.

```ts
// New message type handled in background.ts
{ type: "TRACK_ACTION", action: "email_draft_opened" | "post_generated", site: string }
```

Also add `chrome.runtime.onInstalled` listener to generate and store `analytics:installId` if it doesn't exist yet.

### New file: `src/shared/analytics.ts`

A single exported function:

```ts
trackAction(action: "email_draft_opened" | "post_generated", site: string): void
```

Internally it:
1. Reads `analytics:installId` from storage (validates UUID format; regenerates if missing/corrupt)
2. Increments `analytics:emailsSent` or `analytics:postsGenerated`
3. Increments `analytics:byCompany[site]`
4. Sends `chrome.runtime.sendMessage({ type: "TRACK_ACTION", action, site, installId })`

All storage writes are fire-and-forget (no awaiting in the calling component).

### Modified: `src/SelectEmail.tsx`

Call `trackAction("email_draft_opened", site)` when the user triggers the Gmail draft — i.e., when `window.open(gmailLink)` is called. This is the point of no return for user intent.

### Modified: `src/GenerateInstaPost.tsx`

Call `trackAction("post_generated", site)` when the user clicks the download button.

### Modified: `src/App.tsx` (popup)

Read `analytics:emailsSent`, `analytics:postsGenerated`, and `analytics:byCompany` from `chrome.storage.local` on mount and display them. Company names are resolved from `sites.ts` using the domain as a key. UI example:

```
Your impact:
  Emails sent: 3
  Posts generated: 1

By company:
  OpenAI — 2
  Figma — 1
  PayPal — 1
```

### Modified: `manifest.config.ts`

No `host_permissions` change required — the fetch is routed through background.ts which already has broader permissions.

---

## Code Changes (Website Repo)

### New file: `api/track.ts` (Vercel serverless function)

- Accepts `POST` with JSON body `{ installId: string, action: string, site: string }`
- Validates `action` is one of the two known values; returns `{ ok: false, error: "invalid action" }` + HTTP 400 otherwise
- Validates `site` exactly matches a domain in the known sites allowlist; returns `{ ok: false, error: "unknown site" }` + HTTP 400 otherwise
- Writes one row to Supabase via the Supabase JS client using the **service role key** (bypasses RLS — appropriate for a server-side write-only endpoint where the key is never exposed to clients)
- Returns `{ ok: true }` on success
- Supabase URL and service role key are read from Vercel environment variables (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`)

**Note on Supabase RLS:** Using the service role key means RLS policies on the `events` table do not apply. This is intentional — the key is only on the server, never in the extension, so there is no risk of client-side abuse. If the anon key is preferred instead, an explicit RLS INSERT policy must be created for the `events` table or inserts will silently fail.

---

## What's Out of Scope

- LinkedIn message tracking (explicitly excluded)
- Real-time dashboard (future, when the website is built)
- Per-contact tracking (which specific person was emailed)
- Retry logic on failed pings (fire-and-forget is intentional — a failed ping is acceptable; server counts are a lower bound)
- GDPR consent UI (the data is genuinely anonymous; no personal data is collected)
- Company-level rollup across multiple domains (e.g. combining `openai.com` + `chatgpt.com` — tracked separately by domain)

---

## Open Questions

- What domain will the website live on? The API endpoint URL needs to be hardcoded in the extension before release. This should be a build-time environment variable so it can be changed without code changes.
- Does the Vercel project exist yet, or does it need to be created?
- Should the analytics API endpoint URL be configurable at build time via an env var in `vite.config.ts`, or hardcoded for now?
