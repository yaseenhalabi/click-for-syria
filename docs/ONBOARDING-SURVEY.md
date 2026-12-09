# Optional welcome survey (1.5.4)

[Private results dashboard](https://us.posthog.com/project/789561/dashboard/2478637) in PostHog US project 789561. Public sharing is disabled. Five saved SQL insights show total submissions, interest, prior action, barriers and a private response log. Their source and IDs are in `onboarding-survey-insights.json`; readable queries are in `onboarding-survey.sql`. Open an insight to export results using PostHog's export control. Limit access to authorized project members and handle exports under the same privacy/retention commitments.

The source was [the existing Google Form](https://docs.google.com/forms/d/1o00fq4X6cfx-61WuHX5LnhAKEbiVq9jOD_CAsQ1q8n8/edit). It remains unchanged. Its older responses are not imported or combined. The extension keeps only its three general multiple-choice questions, keeps only one optional short write-in for Something else, and permits skipping every question or the entire page.

## Participant experience

The page appears after the explanation and demonstration, before optional usage sharing. It takes about 30 seconds. Sending requires at least one answer, a separate unchecked agreement and an explicit Send answers action. Leaving the page without submitting sends nothing. A queued or accepted survey shows its receipt on guide replay instead of soliciting a second response while the local receipt remains (30 days). Updates do not automatically reopen onboarding for existing users.

The notice identifies Faris Siddiqui as reviewer and PostHog US as processor, explains advocacy-interest sensitivity, separate identity, connection metadata, retention and deletion. All tools work without answering or sharing usage. Pending submitted answers can retry for seven days. Received records have the existing one-year PostHog retention; local receipt expiry does not erase remote records. Settings and the receipt show a submission reference for requests to faris@siddiqui.md.

## Contract

Event `onboarding_survey_submitted`, survey schema `2`, notice `onboarding-2` (schema 1 / onboarding-1 remains valid for original choice-only responses). The three optional fields are `interest`, `prior_action`, `barrier`, each restricted to the choices in `src/shared/onboarding-survey.ts`. An optional `barrier_detail` string is accepted only with `barrier=Something else`, under the new notice, with a 300-character limit. Changing away from that choice clears the text. Other properties: `app=click-for-syria`, explicit `environment=pilot|qa`, `source=onboarding`, installed `extension_version`, `survey_consent=true`, `submission_id`, `$geoip_disable=true`, and queue-added `event_id`. Event UUID, timestamp and submission-specific `distinct_id=onboarding_<submission_id>` accompany `process_person_profile=false`. No analytics installation ID is joined or sent. No behavioral exposures, skips, completion events, URLs, company names or message content are collected automatically. The optional explanation is sent as written after separate survey consent. The form asks users to leave out names, contact details and private information.

Only explicit distributed pilot builds can label a submission pilot; ordinary development builds are QA and invalid configuration fails closed. The background rejects page-origin survey messages. Creation and queued delivery both enforce the contract. Existing feedback transport supplies stable UUID/request/submission IDs, bounded expiry and truthful queued/accepted/error receipts. Turning off usage sharing clears behavioral uploads without revoking a separately authorized survey. The user can continue while delivery is pending.

## Interpretation and verification

Dashboard queries cover the last 30 days, require the event/app/environment/source/consent contract and a matching schema/notice pair (1/onboarding-1 or 2/onboarding-2), and deduplicate by submission reference. QA and unknown environments are excluded. Skipped questions are omitted from their breakdowns. Counts describe submitted responses, not verified people, installs or a completion rate. No impressions or skips are uploaded, so the denominator is deliberately unavailable. Compatible future extension versions are included without edits. A future survey schema change requires query review; ordinary release bumps do not.

The event is distinct from existing feedback (`survey sent`) and daily behavioral summaries. Neither helpfulness nor public community totals should include it; no website public-stats query change is needed.

Validation uses pure contract tests, the actual bundled worker with a mocked receiver, and a disposable Chrome profile with intercepted worker fetch. They cover consent, invalid data/page messages, opt-out independence, stable retries, duplicate suppression, replay, skips and narrow layout. Live saved queries were run read-only; the saved queries include existing 1.5.3 responses as well as the new contract. This does not claim persistence of a real submission before participants use the release. No synthetic event was ingested into production.

A read-only live HogQL fixture returned two responses for five rows: one duplicated pilot submission, one compatible future-release submission, one QA submission, and one missing-environment submission. The duplicate was counted once; QA and missing environment were excluded. This query did not ingest events.


The barrier list remains stable for comparable data. The choices separate unfamiliarity, uncertainty about how to help, time/effort, doubts about effectiveness and competing priorities; No barrier, Something else and Prefer not to say avoid forcing an inaccurate answer. These categories are a practical research choice, not a claim that a particular count of options is universally optimal. Write-ins remain private and are not used as public metric labels.

The revised issue copy draws on the website context and links to it. The 2025 policy changes were checked against [U.S. Treasury FAQ 1220](https://ofac.treasury.gov/faqs/1220) and [the EU announcement](https://www.consilium.europa.eu/en/press/press-releases/2025/05/28/syria-eu-adopts-legal-acts-to-lift-economic-sanctions-on-syria-enacting-recent-political-agreement/). It connects restrictions to education, collaboration and income, then explains how a user can ask providers to restore access where permitted.
