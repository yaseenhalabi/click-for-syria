# Analytics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Track email drafts opened and Instagram posts generated — locally per user (shown in the popup) and remotely in a Supabase database via a Vercel API endpoint.

**Architecture:** Each extension install gets a random anonymous UUID stored in `chrome.storage.local`. When the user takes an action, `analytics.ts` updates local counts and sends a `TRACK_ACTION` message to `background.ts`, which fires a fire-and-forget POST to the analytics API. The popup reads local counts on mount and displays them. The backend (Phase 2) is a separate Vercel repo.

**Tech Stack:** TypeScript, Chrome Extension MV3, `chrome.storage.local`, `chrome.runtime.sendMessage`, Vite env vars, Supabase (Postgres), Vercel serverless functions.

**Spec:** `docs/superpowers/specs/2026-03-25-analytics-design.md`

---

## File Map

| File | Change |
|---|---|
| `src/background.ts` | Add `onInstalled` UUID generation + `TRACK_ACTION` message handler |
| `src/shared/analytics.ts` | **New** — `trackAction()` function |
| `src/SelectEmail.tsx` | Add `site` prop + call `trackAction` on draft open |
| `src/GenerateInstaPost.tsx` | Add `site` prop + call `trackAction` on download |
| `src/content.tsx` | Pass `site` prop to `SelectEmail` and `GenerateInstaPost` |
| `src/App.tsx` | Read and display analytics counts in popup |
| `.env.example` | **New** — document `VITE_ANALYTICS_API_URL` |

---

## Phase 1: Extension

### Task 1: Generate install ID on extension install

**Files:**
- Modify: `src/background.ts`

- [ ] **Step 1: Add `onInstalled` listener to `background.ts`**

Open `src/background.ts`. Add this block **before** the existing `chrome.tabs.onUpdated.addListener` call:

```ts
// Generate anonymous install ID on first install (never overwrites existing)
chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.local.get('analytics:installId');
  if (!stored['analytics:installId']) {
    await chrome.storage.local.set({ 'analytics:installId': crypto.randomUUID() });
  }
});
```

- [ ] **Step 2: Verify manually**

Load the extension in Chrome (`chrome://extensions` → Load Unpacked → `dist/`). Open DevTools → Application → Storage → Extension Storage → Local Storage. You should see `analytics:installId` with a UUID value like `a3f9c2b1-7f4e-4b2d-9c1e-123456789abc`.

To re-test: clear the storage key in DevTools, then disable and re-enable the extension. The key should reappear.

- [ ] **Step 3: Commit**

```bash
git add src/background.ts
git commit -m "feat: generate anonymous install ID on extension install"
```

---

### Task 2: Create `analytics.ts`

**Files:**
- Create: `src/shared/analytics.ts`

- [ ] **Step 1: Create the file**

Create `src/shared/analytics.ts` with this content:

```ts
// src/shared/analytics.ts

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type AnalyticsAction = 'email_draft_opened' | 'post_generated';

/**
 * Tracks a user action locally (chrome.storage.local counts) and remotely
 * (via background.ts → POST /api/track). Fire-and-forget — never blocks UI.
 */
export const trackAction = (action: AnalyticsAction, site: string): void => {
  void (async () => {
    // Get or validate installId — regenerate if missing or corrupt
    const stored = await chrome.storage.local.get('analytics:installId');
    let installId: string = stored['analytics:installId'];
    if (!installId || !UUID_REGEX.test(installId)) {
      installId = crypto.randomUUID();
      await chrome.storage.local.set({ 'analytics:installId': installId });
    }

    // Update local counts
    const countKey = action === 'email_draft_opened'
      ? 'analytics:emailsSent'
      : 'analytics:postsGenerated';

    const countsStored = await chrome.storage.local.get([countKey, 'analytics:byCompany']);
    const currentCount = (countsStored[countKey] as number) ?? 0;
    const byCompany = (countsStored['analytics:byCompany'] as Record<string, number>) ?? {};

    await chrome.storage.local.set({
      [countKey]: currentCount + 1,
      'analytics:byCompany': {
        ...byCompany,
        [site]: (byCompany[site] ?? 0) + 1,
      },
    });

    // Delegate HTTP request to background.ts (avoids MV3 host_permissions restriction)
    chrome.runtime.sendMessage({
      type: 'TRACK_ACTION',
      action,
      site,
      installId,
    });
  })();
};
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npm run build
```

Expected: build succeeds with no TypeScript errors.

- [ ] **Step 3: Commit**

```bash
git add src/shared/analytics.ts
git commit -m "feat: add analytics.ts with trackAction()"
```

---

### Task 3: Add `TRACK_ACTION` handler in `background.ts`

**Files:**
- Modify: `src/background.ts`

- [ ] **Step 1: Add the analytics API URL constant**

Open `src/background.ts`. Add this constant at the top of the file, **after the imports on line 4** (after `import { getSiteState } from './shared/storage';`):

```ts
const ANALYTICS_API_URL =
  (import.meta.env.VITE_ANALYTICS_API_URL as string | undefined) ??
  'https://clickforsyria.com/api/track';
```

Note: `import.meta.env` is substituted at build time by Vite. Changing `.env.local` requires running `npm run build` again — it does not take effect on hot reload alone.

- [ ] **Step 2: Add the `TRACK_ACTION` message listener**

Still in `src/background.ts`, add the following as a **new top-level `chrome.runtime.onMessage.addListener` call** at the very end of the file (after the closing `});` of the existing listener on line 95).

**Important:** Do NOT put this code inside the existing `onMessage` listener. They must be two separate top-level calls. The existing listener returns `true` to keep the async channel open for `CHECK_CURRENT_SITE` — merging them would break that.

```ts
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'TRACK_ACTION') {
    fetch(ANALYTICS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        installId: message.installId,
        action: message.action,
        site: message.site,
      }),
    }).catch(() => {
      // Fire-and-forget — silently ignore network failures
    });
  }
});
```

- [ ] **Step 3: Create `.env.example`**

Create `.env.example` at the project root. Note: `.env.local` (not this file) is already in `.gitignore` via `*.local` — secrets you add to `.env.local` won't be committed. `.env.example` is safe to commit as a template.

```
# URL of the analytics API endpoint
# Override this in .env.local for local development or staging
VITE_ANALYTICS_API_URL=https://clickforsyria.com/api/track
```

- [ ] **Step 4: Verify build**

```bash
npm run build
```

Expected: clean build.

- [ ] **Step 5: Verify the HTTP request fires**

Load the extension. In the background service worker DevTools (chrome://extensions → "service worker" link), open the Network tab. In the console, run:

```js
chrome.runtime.sendMessage({ type: 'TRACK_ACTION', action: 'email_draft_opened', site: 'openai.com', installId: 'test-id' })
```

You should see a POST request to `clickforsyria.com/api/track` appear in the Network tab. It will fail with a network error since the backend doesn't exist yet — that is expected. What matters is that the request was attempted.

- [ ] **Step 6: Commit**

```bash
git add src/background.ts .env.example
git commit -m "feat: handle TRACK_ACTION in background, fire POST to analytics API"
```

---

### Task 4: Wire `trackAction` into `SelectEmail.tsx`

**Files:**
- Modify: `src/SelectEmail.tsx`
- Modify: `src/content.tsx`

- [ ] **Step 1: Add `site` prop to `SelectEmail`**

Open `src/SelectEmail.tsx`. Update the `SelectEmailProps` interface (lines 5–13) to add `site`:

```ts
interface SelectEmailProps {
    onBack: () => void;
    contacts?: SharedContact[];
    logoUrl?: string;
    backgroundUrl?: string;
    onSuccess?: () => void;
    userName?: string;
    serviceName?: string;
    site?: string;
}
```

Update the component signature (line 15) to destructure `site`:

```ts
const SelectEmail: React.FC<SelectEmailProps> = ({ onBack, contacts = [], logoUrl, backgroundUrl, onSuccess, userName: userNameProp, serviceName = "your company", site }) => {
```

- [ ] **Step 2: Import `trackAction` and call it in `handleGenerateDraft`**

Add the import at the top of `src/SelectEmail.tsx`, after the existing imports:

```ts
import { trackAction } from './shared/analytics';
```

In `handleGenerateDraft` (around line 48), add the `trackAction` call right after `window.open(gmailLink, '_blank')` and before `onSuccess?.()`:

```ts
    window.open(gmailLink, '_blank');
    if (site) trackAction('email_draft_opened', site);
    onSuccess?.();
```

- [ ] **Step 3: Pass `site` prop from `content.tsx`**

Open `src/content.tsx`. Find the `<SelectEmail` JSX block (around line 381). Add `site={site}` as one new line after the existing `serviceName={serviceName}` prop — do not replace the whole block, just add the one line:

```tsx
                    serviceName={serviceName}
                    site={site}
```

- [ ] **Step 4: Verify build**

```bash
npm run build
```

Expected: clean build.

- [ ] **Step 5: Verify manually**

Load the extension on `chatgpt.com`. Click "Send Email", select contacts, click "Generate Email Draft". In background DevTools network tab, you should see a POST to the analytics API. In Application → Local Storage, `analytics:emailsSent` should be `1` and `analytics:byCompany` should be `{ "chatgpt.com": 1 }`.

- [ ] **Step 6: Commit**

```bash
git add src/SelectEmail.tsx src/content.tsx
git commit -m "feat: track email_draft_opened in SelectEmail"
```

---

### Task 5: Wire `trackAction` into `GenerateInstaPost.tsx`

**Files:**
- Modify: `src/GenerateInstaPost.tsx`
- Modify: `src/content.tsx`

- [ ] **Step 1: Add `site` prop to `GenerateInstaPost`**

Open `src/GenerateInstaPost.tsx`. Update `GenerateInstaPostProps` (lines 5–12) to add `site`:

```ts
interface GenerateInstaPostProps {
    onBack: () => void;
    serviceName: string;
    serviceLogoUrl?: string;
    instaBackgroundUrl?: string;
    logoUrl?: string;
    backgroundUrl?: string;
    site?: string;
}
```

Update the component signature (line 14) to destructure `site`:

```ts
const GenerateInstaPost: React.FC<GenerateInstaPostProps> = ({
    onBack,
    serviceName,
    serviceLogoUrl,
    instaBackgroundUrl,
    logoUrl,
    backgroundUrl,
    site,
}) => {
```

- [ ] **Step 2: Import `trackAction` and call it on download**

Add the import at the top of `src/GenerateInstaPost.tsx`, after existing imports:

```ts
import { trackAction } from './shared/analytics';
```

In the `downloadImage` callback (line 24), make two targeted changes — do not rewrite the whole function:

1. After `link.click();` on line 39, add one new line:
```ts
                    if (site) trackAction('post_generated', site);
```

2. On the `useCallback` dependency array (line 45), add `site` — change `[serviceName]` to `[serviceName, site]`.

- [ ] **Step 3: Pass `site` prop from `content.tsx`**

Open `src/content.tsx`. Find the `<GenerateInstaPost` JSX block (around line 438). Add `site={site}` as one new line after the existing `backgroundUrl={waveBackgroundImage}` prop — do not replace the whole block:

```tsx
                    backgroundUrl={waveBackgroundImage}
                    site={site}
```

- [ ] **Step 4: Verify build**

```bash
npm run build
```

Expected: clean build.

- [ ] **Step 5: Verify manually**

Load the extension on a blocked site. Open the Instagram post flow, click "Download Story Image". In Application → Local Storage, `analytics:postsGenerated` should increment and `analytics:byCompany` should update for that site.

- [ ] **Step 6: Commit**

```bash
git add src/GenerateInstaPost.tsx src/content.tsx
git commit -m "feat: track post_generated in GenerateInstaPost"
```

---

### Task 6: Display analytics in the popup (`App.tsx`)

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 1: Add analytics state**

Open `src/App.tsx`. Add these state declarations after the existing state declarations (around line 21):

```ts
  const [analyticsEmailsSent, setAnalyticsEmailsSent] = useState(0);
  const [analyticsPostsGenerated, setAnalyticsPostsGenerated] = useState(0);
  const [analyticsByCompany, setAnalyticsByCompany] = useState<Record<string, number>>({});
```

- [ ] **Step 2: Load analytics data on mount**

Inside the existing `useEffect` (around line 28), add this block after the `getAllSiteStates().then(...)` chain (after line 42). Use the promise form to match the existing codebase style:

```ts
    // Analytics counts
    chrome.storage.local
      .get(['analytics:emailsSent', 'analytics:postsGenerated', 'analytics:byCompany'])
      .then((result) => {
        setAnalyticsEmailsSent((result['analytics:emailsSent'] as number) ?? 0);
        setAnalyticsPostsGenerated((result['analytics:postsGenerated'] as number) ?? 0);
        setAnalyticsByCompany((result['analytics:byCompany'] as Record<string, number>) ?? {});
      });
```

- [ ] **Step 3: Add the analytics section to the render**

`blockedSites` is already imported at line 4 of `App.tsx` — no new import needed.

In the JSX return, insert this section after the closing `</div>` of the "Your Details" section (line 172), before the `{/* Disabled sites */}` comment (line 174):

```tsx
      {/* Your Impact */}
      {(analyticsEmailsSent > 0 || analyticsPostsGenerated > 0) && (
        <div className="popup-section">
          <div className="popup-section-label">Your Impact</div>
          <div className="popup-stats">
            {analyticsEmailsSent > 0 && (
              <div className="popup-stat-row">
                <span>Emails sent</span>
                <span className="popup-stat-value">{analyticsEmailsSent}</span>
              </div>
            )}
            {analyticsPostsGenerated > 0 && (
              <div className="popup-stat-row">
                <span>Posts generated</span>
                <span className="popup-stat-value">{analyticsPostsGenerated}</span>
              </div>
            )}
          </div>
          {Object.keys(analyticsByCompany).length > 0 && (
            <>
              <div className="popup-section-label" style={{ marginTop: '12px' }}>By Company</div>
              <div className="popup-stats">
                {Object.entries(analyticsByCompany)
                  .sort(([, a], [, b]) => b - a)
                  .map(([domain, count]) => {
                    const name = blockedSites.find((s) => s.domain === domain)?.name ?? domain;
                    return (
                      <div key={domain} className="popup-stat-row">
                        <span>{name}</span>
                        <span className="popup-stat-value">{count}</span>
                      </div>
                    );
                  })}
              </div>
            </>
          )}
        </div>
      )}
```

- [ ] **Step 4: Add CSS for the new elements**

Open `src/App.css`. Add these styles at the end of the file:

```css
.popup-stats {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
}

.popup-stat-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  color: #333;
}

.popup-stat-value {
  font-weight: 600;
  color: #1a1a1a;
}
```

- [ ] **Step 5: Verify build**

```bash
npm run build
```

Expected: clean build.

- [ ] **Step 6: Verify manually**

Open a blocked site, send an email. Open the extension popup. You should see "Your Impact" section with "Emails sent: 1" and the company name with count 1. The section should be hidden when no actions have been taken yet.

- [ ] **Step 7: Commit**

```bash
git add src/App.tsx src/App.css
git commit -m "feat: display analytics impact stats in popup"
```

---

## Phase 2: Backend (separate website repo)

> This phase requires the click-for-syria website repo to exist on Vercel. Complete Phase 1 first. When ready, follow these steps in the website repo.

### Task 7: Create Supabase table

- [ ] **Step 1:** Sign in to [supabase.com](https://supabase.com) and create a new project.

- [ ] **Step 2:** In the SQL editor, run:

```sql
create table events (
  id bigint generated always as identity primary key,
  install_id text not null,
  action text not null check (action in ('email_draft_opened', 'post_generated')),
  site text not null,
  created_at timestamptz not null default now()
);

-- Index for common queries
create index events_site_idx on events (site);
create index events_action_idx on events (action);
create index events_install_id_idx on events (install_id);
```

- [ ] **Step 3:** In Supabase dashboard, go to Settings → API. Copy the **Project URL** and **service_role key** (not the anon key). Add these to Vercel environment variables:
  - `SUPABASE_URL` = your project URL
  - `SUPABASE_SERVICE_ROLE_KEY` = your service role key

- [ ] **Step 4:** Build a known list of allowed domains to use for validation. This should mirror `blockedSites` from `src/shared/sites.ts`. In the website repo, create `lib/allowed-sites.ts`:

```ts
// Keep in sync with extension's src/shared/sites.ts
export const ALLOWED_SITES = new Set([
  'openai.com',
  'chatgpt.com',
  'figma.com',
  'gemini.google.com',
  'paypal.com',
  'anthropic.com',
  'claude.ai',
  'slack.com',
  'udemy.com',
  'apps.apple.com',
  'coursera.org',
  'gitlab.com',
]);
```

---

### Task 8: Create the Vercel API endpoint

- [ ] **Step 1:** Install the Supabase JS client in the website repo:

```bash
npm install @supabase/supabase-js
```

- [ ] **Step 2:** Create `api/track.ts`:

```ts
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { ALLOWED_SITES } from '../lib/allowed-sites';

const ALLOWED_ACTIONS = new Set(['email_draft_opened', 'post_generated']);

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS — required because requests come from a Chrome extension service worker
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle preflight
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const { installId, action, site } = req.body ?? {};

  if (!installId || typeof installId !== 'string') {
    return res.status(400).json({ ok: false, error: 'Missing installId' });
  }
  if (!ALLOWED_ACTIONS.has(action)) {
    return res.status(400).json({ ok: false, error: 'Invalid action' });
  }
  if (!ALLOWED_SITES.has(site)) {
    return res.status(400).json({ ok: false, error: 'Unknown site' });
  }

  const { error } = await supabase.from('events').insert({
    install_id: installId,
    action,
    site,
  });

  if (error) {
    console.error('Supabase insert error:', error);
    return res.status(500).json({ ok: false, error: 'Database error' });
  }

  return res.status(200).json({ ok: true });
}
```

- [ ] **Step 3:** Deploy to Vercel and verify by sending a test request:

```bash
curl -X POST https://yoursite.com/api/track \
  -H "Content-Type: application/json" \
  -d '{"installId":"test-id","action":"email_draft_opened","site":"openai.com"}'
```

Expected response: `{"ok":true}`

Check Supabase table — a row should appear.

- [ ] **Step 4:** Update the extension's API URL. Set `VITE_ANALYTICS_API_URL` in the extension's `.env.local` to point to the real endpoint, then rebuild and test end-to-end.

---

## Useful queries for the future dashboard

```sql
-- Total actions
select count(*) from events;

-- Actions by type
select action, count(*) from events group by action;

-- Outreach by company
select site, count(*) as total_outreach from events group by site order by total_outreach desc;

-- Unique users
select count(distinct install_id) from events;

-- Unique users who sent at least one email
select count(distinct install_id) from events where action = 'email_draft_opened';
```
