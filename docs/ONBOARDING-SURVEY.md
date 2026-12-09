# Optional welcome survey (1.5.3)

[Private results dashboard](https://us.posthog.com/project/789561/dashboard/2478637) in PostHog US project 789561. Public sharing is disabled. Five saved SQL insights show total submissions, interest, prior action, barriers and a private response log. Their source and IDs are in `onboarding-survey-insights.json`; readable queries are in `onboarding-survey.sql`. Open an insight to export results using PostHog's export control. Limit access to authorized project members and handle exports under the same privacy/retention commitments.

The source was [the existing Google Form](https://docs.google.com/forms/d/1o00fq4X6cfx-61WuHX5LnhAKEbiVq9jOD_CAsQ1q8n8/edit). It remains unchanged. Its older responses are not imported or combined. The extension keeps only its three general multiple-choice questions, removes free-text follow-ups, and permits skipping every question or the entire page.

## Participant experience

The page appears after the explanation and demonstration, before optional usage sharing. It takes about 30 seconds. Sending requires at least one answer, a separate unchecked agreement and an explicit Send answers action. Leaving the page without submitting sends nothing. A queued or accepted survey shows its receipt on guide replay instead of soliciting a second response while the local receipt remains (30 days). Updates do not automatically reopen onboarding for existing users.

The notice identifies Faris Siddiqui as reviewer and PostHog US as processor, explains advocacy-interest sensitivity, separate identity, connection metadata, retention and deletion. All tools work without answering or sharing usage. Pending submitted answers can retry for seven days. Received records have the existing one-year PostHog retention; local receipt expiry does not erase remote records. Settings and the receipt show a submission reference for requests to faris@siddiqui.md.

## Contract

Event `onboarding_survey_submitted`, survey schema `1`, notice `onboarding-1`. The three optional fields are `interest`, `prior_action`, `barrier`, each restricted to the choices in `src/shared/onboarding-survey.ts`. Other properties: `app=click-for-syria`, explicit `environment=pilot|qa`, `source=onboarding`, installed `extension_version`, `survey_consent=true`, `submission_id`, `$geoip_disable=true`, and queue-added `event_id`. Event UUID, timestamp and submission-specific `distinct_id=onboarding_<submission_id>` accompany `process_person_profile=false`. No analytics installation ID is joined or sent. No behavioral exposures, skips, completion events, URLs, company names, message content, name/email/location or free-text fields are added.

Only explicit distributed pilot builds can label a submission pilot; ordinary development builds are QA and invalid configuration fails closed. The background rejects page-origin survey messages. Creation and queued delivery both enforce the contract. Existing feedback transport supplies stable UUID/request/submission IDs, bounded expiry and truthful queued/accepted/error receipts. Turning off usage sharing clears behavioral uploads without revoking a separately authorized survey. The user can continue while delivery is pending.

## Interpretation and verification

Dashboard queries cover the last 30 days, require the event/app/environment/source/schema/notice/consent contract, and deduplicate by submission reference. QA and unknown environments are excluded. Skipped questions are omitted from their breakdowns. Counts describe submitted responses, not verified people, installs or a completion rate. No impressions or skips are uploaded, so the denominator is deliberately unavailable. Compatible future extension versions are included without edits. A future survey schema change requires query review; ordinary release bumps do not.

The event is distinct from existing feedback (`survey sent`) and daily behavioral summaries. Neither helpfulness nor public community totals should include it; no website public-stats query change is needed.

Validation uses pure contract tests, the actual bundled worker with a mocked receiver, and a disposable Chrome profile with intercepted worker fetch. They cover consent, invalid data/page messages, opt-out independence, stable retries, duplicate suppression, replay, skips and narrow layout. Live saved queries were run read-only; the initial count is zero. This does not claim persistence of a real submission before participants use the release. No synthetic event was ingested into production.

A read-only live HogQL fixture returned two responses for five rows: one duplicated pilot submission, one compatible future-release submission, one QA submission, and one missing-environment submission. The duplicate was counted once; QA and missing environment were excluded. This query did not ingest events.
