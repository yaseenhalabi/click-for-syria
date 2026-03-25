# Click for Syria — Landing Page Design Spec

**Date:** 2026-03-25
**Status:** Approved

---

## Overview

A simple, dark-mode landing page for the Click for Syria Chrome extension. The primary goal is to drive Chrome Web Store installs. Secondary goals: explain the cause, show live impact stats, and list the targeted platforms.

The site lives in a new directory `click-for-syria-website/` as a standalone plain HTML + CSS + JS project. No framework, no build step. Deployable to Vercel or GitHub Pages by dropping the folder.

**Style references:** openclaw.ai, Mobbin, Dex (joindex.com), LangChain — clean, dark, large bold type, pill buttons, product screenshot.

---

## Tech Stack

- **Plain HTML + CSS + JS** — no framework, no build step
- **Vanilla `fetch()`** for Supabase stats (one API call, graceful on failure)
- **Hosting:** Vercel or GitHub Pages (TBD)

No React, no bundler. The page has zero interactive state beyond the stats fetch.

---

## Page Structure

Single scrolling page with these sections in order:

1. Navbar
2. Hero
3. Product screenshot (browser mockup)
4. About / The Problem
5. Stats
6. Targeted Platforms
7. Footer

---

## Section Specs

### 1. Navbar

- Left: logo mark (green rounded square with 🇸🇾) + "Click for Syria" wordmark
- Center: a single pill-shaped container holding all nav items — links (About, Stats, GitHub) on the left side of the pill, followed by the "Add to Chrome" CTA on the right side of the same pill. The CTA has a white background and dark text, visually distinct from the plain text links but still inside the same pill border.
- Sticky, `background: #080808`, `z-index: 100`

### 2. Hero

- **Badge:** small pill reading "Free Chrome Extension" with a pulsing green dot
- **Headline:** ~64px, font-weight 800, tight letter-spacing (-2.5px)
  - Copy: *"Tech platforms still block Syria. Help change that."*
  - "Syria." styled in green (`#4ade80`)
- **Subtext:** 17px, muted gray (`#666`), max-width 460px
  - Copy: *"The US lifted sanctions. ChatGPT, Figma, PayPal, and others still haven't unblocked Syrian users. This extension makes it effortless to reach the people who can fix it."*
- **CTAs:** two pill buttons
  - Primary: white bg, dark text — "Add to Chrome — free" with download icon
  - Secondary: transparent with border — "View on GitHub →"

### 3. Product Screenshot

A browser chrome mockup (fake browser UI with dots + URL bar) showing:
- URL bar reads `chatgpt.com`
- Background: a dimmed "blocked" page (ChatGPT logo, "This service is not available in your region.")
- Overlaid: the actual extension overlay popup, centered, showing:
  - Syrian flag emoji
  - "ChatGPT blocks Syria"
  - Subtitle explaining the situation
  - Three action buttons: "Send an email to their team", "Message on LinkedIn", "Generate Instagram post"

This is a static HTML/CSS mockup — not a real screenshot. It should closely mirror the actual extension UI at the time of writing. Known maintenance risk: if the extension overlay UI changes, this mockup will drift silently. Update it when major UI changes ship to the extension.

### 4. About / The Problem

- Section label: "THE PROBLEM" in small caps green
- Headline: ~42px — *"Sanctions lifted. Access denied."*
- Two paragraphs of body copy explaining:
  1. Sanctions were lifted Dec 2025, platforms haven't followed
  2. What the extension does — intercepts blocked pages, one-click advocacy

### 5. Stats

- Section label: "IMPACT"
- Headline: "Every click counts."
- 3-column grid with cards: **Emails sent**, **Posts generated**, **Users who took action**
  - Note: "Users who took action" (not "Active users") — the events table only records rows when a user performs an action. A true install count requires a separate installs table, which doesn't exist yet. This label accurately reflects what the data actually measures.
- **Loading state:** skeleton shimmer animation (sweeping highlight across a dark rectangle)
- **Loaded state:** large number (48px, font-weight 800) + label below, count-up animation from 0
- **Error/timeout state:** after 8 seconds with no response, stop the shimmer animation and render an em-dash (`—`) in place of the number. No error message shown to the user.

**Data source:** Supabase (wired up later). The `events` table schema:
```
id, install_id, action ('email_sent' | 'linkedin_sent' | 'post_generated'), site (domain), created_at
```
Queries (to be implemented):
- Emails sent: `COUNT(*) WHERE action = 'email_sent'`
- Posts generated: `COUNT(*) WHERE action = 'post_generated'`
- Users who took action: `COUNT(DISTINCT install_id)`

Note: LinkedIn messages are tracked under action `'linkedin_sent'` but are not shown as a separate stat card on the landing page — only emails and posts are surfaced. This is a conscious simplification; LinkedIn count can be added later if useful.

**Security note:** The Supabase anon key will be visible in the JS source on a static page. This is acceptable for a public read-only query, but the Supabase project **must** have Row Level Security (RLS) configured to allow only these specific SELECT queries and deny all writes from the anon role. Do not ship the stats fetch without confirming RLS is enabled.

For now, the JS fetch is stubbed — stats cards show skeleton until data is wired up.

### 6. Targeted Platforms

- Section label: "TARGETED PLATFORMS"
- Headline: "12 platforms. All still blocking." — the number 12 is hardcoded. When sites are added or removed from `src/shared/sites.ts`, this headline and the pill list below it must both be updated manually.
- Pill list of all current companies, ordered as they appear in `src/shared/sites.ts` — must be kept in sync manually when new sites are added
- Each pill: dark bg, subtle border, small dot, company name — no logos needed

### 7. Footer

- Left: "© 2026 Click for Syria — built for the people of Syria."
- Right: link to unblocksyria.com

---

## Visual Design System

| Token | Value |
|---|---|
| Background | `#080808` |
| Surface | `#111111` |
| Surface raised | `#141414` / `#1a1a1a` |
| Border | `#1c1c1c` / `#222` |
| Text primary | `#ffffff` |
| Text secondary | `#666666` |
| Text muted | `#444444` |
| Accent green | `#4ade80` (labels, badge, headline highlight) |
| Action green | `#007A3D` (extension overlay buttons) |
| Font | System stack: `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` |
| Headline size | 64px hero, 42px section |
| Headline weight | 800 |
| Letter spacing | -2.5px hero, -1.5px sections |
| Button radius | 99px (pill) |
| Card radius | 12px |

---

## File Structure

```
click-for-syria-website/
  index.html       # entire page
  style.css        # all styles
  main.js          # stats fetch + skeleton → number transition
  assets/
    (any images if needed)
  README.md        # deployment instructions
```

---

## Stats Fetch Behavior (main.js)

```js
// Pseudocode — real Supabase URL/key TBD
const STATS_TIMEOUT_MS = 8000;

async function loadStats() {
  const timeout = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('timeout')), STATS_TIMEOUT_MS)
  );

  try {
    const [emails, posts, users] = await Promise.race([
      Promise.all([
        fetchCount('email_sent'),
        fetchCount('post_generated'),
        fetchDistinctInstalls(),
      ]),
      timeout,
    ]);
    renderStat('emails', emails);   // triggers count-up animation
    renderStat('posts', posts);
    renderStat('users', users);
  } catch (e) {
    // on error or timeout: stop shimmer, show em-dash
    showFallback('emails');
    showFallback('posts');
    showFallback('users');
  }
}
```

- On success: skeleton is replaced by a number that counts up from 0 over ~1 second
- On error or 8s timeout: skeleton shimmer stops and an em-dash (`—`) is shown — no error message

---

## Chrome Web Store URL

**Required before launch.** The "Add to Chrome" CTA links to the Chrome Web Store listing. This URL is not yet available (extension not yet published). Use `#` as a placeholder during development and replace before deploying. Do not ship the page live without this.

---

## Out of Scope

- Mobile responsiveness (future iteration). The page is desktop-only. To prevent mobile reflow, set `<meta name="viewport" content="width=1200">` in the HTML head (fixed viewport width, no scaling) and add `min-width: 960px` to the body. This causes narrow viewports to horizontally scroll rather than reflow the layout.
- Firefox / other browser versions
- The ticker marquee (Option C from brainstorm — saved for future)
- Split hero with extension screenshot photo (Option B — saved for future)
- Blog, changelog, or docs pages
- Per-company breakdown table on the landing page
