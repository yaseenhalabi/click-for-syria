# Analytics Feature Design
**Date:** 2026-03-25
**Project:** Click for Syria (Chrome Extension)

---

## Overview

Add analytics tracking so users can see their own advocacy impact locally (in the extension popup), and the Click for Syria team can see aggregate stats across all users (via a backend database).

---

## What We Track

Two actions are tracked:
- `email_sent` — user sent an email via the email flow
- `post_generated` — user downloaded an Instagram post

LinkedIn messages are **not** tracked.

Every tracked event includes:
- Which action (`email_sent` | `post_generated`)
- Which site triggered it (e.g. `openai.com`, `figma.com`)
- An anonymous install ID (random UUID, explained below)

---

## Privacy Model

Each extension install generates a `crypto.randomUUID()` once on first use and stores it in `chrome.storage.local`. This ID:
- Has no connection to any real identity
- Is never combined with the user's name or any PII
- Allows the team to distinguish "1,000 emails from 1,000 users" vs "1,000 emails from 5 users"
- Allows deduplication if the button fires multiple times accidentally

No names, no emails, no browsing history — just a random number per install.

---

## Local Data (chrome.storage.local)

```
analytics:installId      → "a3f9c2b1-..."   (UUID, generated once)
analytics:emailsSent     → 3                 (running total)
analytics:postsGenerated → 1                 (running total)
analytics:byCompany      → {                 (outreach count per company)
  "openai.com": 2,
  "figma.com": 1,
  "paypal.com": 1
}
```

`byCompany` increments for **any** tracked action on that site — email or post both count as one outreach.

---

## Remote Data (Supabase — `events` table)

| Column | Type | Notes |
|---|---|---|
| `id` | auto-increment | Supabase handles |
| `install_id` | text | anonymous UUID |
| `action` | text | `email_sent` \| `post_generated` |
| `site` | text | e.g. `openai.com` |
| `created_at` | timestamp | auto-set by Supabase |

This schema supports queries like:
- Total actions ever
- Actions per site (which company is getting the most pressure)
- Unique installs that have acted
- Emails vs posts breakdown

---

## Architecture

```
Extension (user's browser)
  └─ trackAction("email_sent", "openai.com")
       ├─ writes to chrome.storage.local (instant, local)
       └─ POST https://clickforsyria.com/api/track (fire-and-forget)

Vercel serverless function (/api/track)
  └─ validates action + site
  └─ writes one row to Supabase
  └─ returns { ok: true }

Supabase (Postgres)
  └─ stores events table
  └─ future dashboard queries this directly
```

The extension never talks to Supabase directly. Supabase credentials live only in Vercel environment variables — never in the extension bundle.

---

## Code Changes (Extension Repo)

### New file: `src/shared/analytics.ts`

A single exported function:

```ts
trackAction(action: "email_sent" | "post_generated", site: string): void
```

Internally it:
1. Gets or creates `analytics:installId` (lazy UUID generation)
2. Increments `analytics:emailsSent` or `analytics:postsGenerated`
3. Increments `analytics:byCompany[site]`
4. Fires POST to the API endpoint (fire-and-forget, no await, no UI blocking)

### Modified: `src/SelectEmail.tsx`

Call `trackAction("email_sent", site)` in the `onSuccess` handler — the moment the email is actually sent, before the ThankYou screen appears.

### Modified: `src/GenerateInstaPost.tsx`

Call `trackAction("post_generated", site)` when the user clicks the download button.

### Modified: `src/App.tsx` (popup)

Read `analytics:emailsSent`, `analytics:postsGenerated`, and `analytics:byCompany` from `chrome.storage.local` and display them. UI shows:

```
Your impact:
  Emails sent: 3
  Posts generated: 1

By company:
  OpenAI — 2
  Figma — 1
  PayPal — 1
```

---

## Code Changes (Website Repo)

### New file: `api/track.ts` (Vercel serverless function)

- Accepts `POST` with body `{ installId, action, site }`
- Validates `action` is one of the two known values
- Validates `site` is a known domain from the sites list (prevents spam/abuse)
- Writes one row to Supabase via the Supabase JS client
- Returns `{ ok: true }`
- Supabase URL and anon key are read from Vercel environment variables

---

## What's Out of Scope

- LinkedIn message tracking (explicitly excluded)
- Real-time dashboard (future, when the website is built)
- Per-contact tracking (which specific person was emailed)
- Retry logic on failed pings (fire-and-forget is intentional — a failed ping is acceptable)
- GDPR consent UI (the data is genuinely anonymous; no personal data is collected)

---

## Open Questions

- What domain will the website live on? The API endpoint URL needs to be hardcoded in the extension before release. This can be an environment variable at build time.
- Does the Vercel project exist yet, or does it need to be created?
