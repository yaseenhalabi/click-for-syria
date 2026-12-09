> Historical contract for 1.4.7. Superseded by [MEASUREMENT.md](MEASUREMENT.md) in 1.5.0. Retained to interpret legacy events.

# Measurement

This is the current extension measurement contract, verified against release 1.4.7 and the live PostHog dashboard on December 8, 2026. It supersedes the broader 1.3.0 pilot plan. Optional local counts are separate from remote usage sharing.

## Remote event contract

Usage sharing starts off. After explicit consent to the current notice, the extension sends only two behavioral events:

| Event | Meaning |
| --- | --- |
| `draft_launch_requested` | The user requested a draft handoff. It does not prove the draft loaded or an email was sent. |
| `message_copied` | The clipboard operation succeeded. It does not prove an email was sent. |

The action payload contains a random installation ID, stable event UUID, timestamp, installed manifest version, consent notice version and consent timestamp. GeoIP enrichment and person-profile processing are disabled. Action properties omit company, campaign, source, environment, URL, page content, name, signature and email text. The transport identifies its library as `click-for-syria`.

Passive visits, impressions, dismissals, suppression, onboarding, errors and report-link actions are not remote behavioral events in the current implementation. Older events remain historical data. Do not use them as denominators for current actions or re-enable collection to populate an old dashboard.

Consent and the installation ID survive ordinary upgrades. A changed consent notice requires renewed consent. Withdrawal clears queued behavioral events and the active installation ID; later consent creates a new ID. Received data is not recalled by withdrawal. An installation ID is not a verified person or an installation census.

Explicit feedback uses a separate submission ID and authorization. Its `survey sent` event carries the approved survey ID, answers, source/context and release metadata; it does not require the usage-sharing installation ID. Feedback may include voluntarily supplied text, so response views remain private. Website feedback is also separate from extension action metrics.

The worker persists bounded queues with retries and a seven-day expiry. An HTTP acknowledgment alone does not establish queryable persistence. Verify received events in PostHog. Missing activity can mean no consent, no action, offline use, delivery failure or expired queued data.

## Current dashboard

[Click for Syria | Consented actions and feedback](https://us.posthog.com/project/789561/dashboard/2454946), project 789561, US Cloud.

The five saved SQL definitions are in [posthog-dashboard.sql](posthog-dashboard.sql). They use rolling 30-day windows in SQL; dashboard date overrides are not used by these definitions.

| Saved insight | Contents |
| --- | --- |
| `66axLY9w` | Draft requests, successful copies, and distinct consenting installations taking an action |
| `V1p6bYGE` | Actions by installed version and latest received timestamp |
| `g3rzuDsm` | Installations with multiple actions or actions on multiple UTC dates |
| `x84IUmuo` | Non-QA explicit feedback submission count |
| `h2fuodQr` | Private non-QA feedback responses, latest 100 |

The obsolete dismissal/suppression (`NcQrldM2`), notice-to-draft funnel (`B2Rlr6Lq`) and onboarding (`vAlgMIov`) tiles were removed. Their saved insights and historical events were not deleted. The former service/release and repeat-exposure insights now measure consented actions only.

Action queries require the two supported event names, the extension library marker, and consent metadata. They do not require `environment = 'pilot'`, because current action payloads omit it. Explicit QA markers are excluded. Feedback queries use the survey ID rather than the dated catalog version. Neither set restricts extension release or consent-version values, so ordinary future releases appear automatically with the same schema.

Use a separate PostHog project for live synthetic action tests. `VITE_TELEMETRY_ENVIRONMENT=qa` marks feedback, but does not add an environment property to the minimized action payload. Prefer intercepted network tests for routine releases. Unmarked synthetic actions cannot be distinguished by these queries.

Default Product analytics overview cards depend on page/screen and session tracking that this extension does not send. Use this dashboard for extension measurement. It cannot measure all installed users, browsing activity, email delivery, recipient replies or restored service access.

## Verification and future releases

After saving, reloading and refreshing the live dashboard on December 8, 2026:

- The release tile showed one draft request from 1.4.7, received at `2026-12-08T23:39:22.844000Z`, and one from 1.4.4.
- The action total was two draft requests, zero successful copies and one participating installation. Version-level installation counts overlap and must not be summed.
- Repeat use showed one installation with multiple actions and zero with actions on multiple UTC dates.
- Feedback count was zero after excluding QA. This is an empty participant-feedback result, not a connection failure.
- All five queries ran successfully, and only the five current tiles remained after reloading. No synthetic events were sent for this repair.

For each release, keep the configured PostHog host, ingestion key and survey ID in the private build environment. The worker reads the release from `chrome.runtime.getManifest().version`; no per-release dashboard edit is needed. Keep the action event names, library marker and consent metadata stable. If their schema or the feedback survey changes, update these definitions together with the consent/measurement review.

Run the existing consent and packaged-privacy tests against the delivered runtime. Verify opt-out, no passive events, successful copy versus requested handoff, and dynamic version metadata with an intercepted receiver. For a live connection check, read back an authorized real action or use a separate QA project. Do not pollute production with unlabeled fixtures. Do not rerun the archived pilot `qa/posthog-admin.mjs` provisioning unchanged: it would restore obsolete filters and charts.

## Local counts and interpretation

Local counting remains separately opt-in, with voluntary JSON export and reset. It can include richer service/release/event counters that are not sent to PostHog. Missing days are unknown; local counts are not remote analytics denominators.

Use raw counts for the small consenting sample. Keep consented research-session notes, voluntary reports of sends, recipient replies and independently verified access changes separate. Do not infer those outcomes from a draft request or successful copy.
