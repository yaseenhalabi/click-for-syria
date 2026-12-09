# Public stats in 1.5.6

The current extension uses schema 3 and notice 2026-12-08.3. Deliberate operations are batched as disjoint action_summary events after about five minutes. Date/release/environment partitions and stable retry UUIDs remain. No passive browsing, company, URL, message content or individual action time is included. Prior consent does not authorize this timing change; old pending behavior is cleared and new collection waits for fresh opt-in.

Endpoint v3 accepts schema-3 action_summary with the exact notice and current or earlier observation dates, alongside schema-2 completed daily_summary and explicitly labeled legacy actions. It deduplicates by UUID before summing; repeated deliveries never become new actions. The same installation across batches still counts once. Ratings keep their submission-identity deduplication. Readable SQL: public-stats-schema3.sql. Fixtures test current-day counts, separate batches, retries, historical compatibility and QA/invalid exclusions without ingesting synthetic production events.

The website requests a fresh endpoint calculation with the documented refresh=force parameter, then caches the numeric response at Vercel for 60 seconds. A visible stats section checks once per minute and on returning to view. Typical target: 5–10 minutes with Chrome running and online; browser suspension, network failures and ingestion delays may take longer. Older releases still send after day closure. The public labels do not establish verified people, emails sent or restored access.

## Previous schema-2 integration

# Public stats integration, 1.5.1

Versions 1.5.0–1.5.5 use measurement schema 2, introduced in 1.5.0. Deliberate actions are counted into immutable daily_summary records. It does not emit a second individual action stream. No exposure, browsing, company, email text or additional events were added for public stats.

The website's original `cfs-public-community-stats` query only recognized individual draft_launch_requested, message_copied, report_opened and report_link_copied events. Correct pilot metadata alone cannot make daily summaries match that event-name filter. The original query is preserved verbatim in `tests/fixtures/public-stats.website.sql`, SHA-256 `2e1dc78cc601677e7571d7c1a800ecf8014636503cd12456f54ce4b64b5bc0bf`. The extension release itself left the website untouched. The website update subsequently applied the compatible query as endpoint version 2 on December 8, 2026.

## Extension correction

Use `npm run build:pilot` with `VITE_TELEMETRY_ENVIRONMENT=pilot` for distributed releases. Both choices are required. `npm run dev`, ordinary `npm run build`, QA and other modes classify valid configuration as qa, even when a local configuration file says pilot. Missing or invalid environment disables remote features. Pilot build mode fails on conflicting/missing configuration. `.env.example` defaults to qa. The packager refuses non-pilot build metadata.

New behavioral records explicitly contain app=click-for-syria and environment=pilot|qa. The strict behavioral allowlist accepts that app marker; a wrong app or missing/invalid environment is rejected. Existing schema-2 retries without an explicit app remain valid through the SDK's existing $lib marker, preserving their original UUID and classification. No historical metadata is inferred from consent or a release number.

Feedback uses the same resolved build environment, with internal-qa context or a developer task forcing qa. Failed feedback retries preserve their original environment, submission ID, event UUID and request identity. An old failed receipt with no recoverable environment requires a new explicit submission rather than being reclassified. Valid pending feedback survives analytics withdrawal; unclassifiable queued feedback is rejected with invalid_metadata. QA builds hold previously queued pilot records rather than uploading or relabeling them. Behavior remains opt-in and withdrawal clears pending behavior and active identity. Consent/schema versions are unchanged; no renewed consent is needed for this metadata correction.

The website's private read-only PostHog secret was not read or copied. The extension still contains only its public ingestion configuration. Project 789561 remains in the US region.

## Website deployment completed

`docs/public-stats-schema2.sql` now matches the website source and saved endpoint v2. The live query needed distinct aggregate aliases (`supporter_id`); reusing the input name `distinct_id` caused a HogQL grouping error that the SQLite adapter did not catch. It preserves the existing legacy-action and voluntary-rating filters, output names (supporters, actions, helpful, responses, generated_at), and rolling window. It adds schema-2 daily summaries, requires pilot/app/consent metadata, and includes only closed observation dates. Deduplicate each summary by event UUID before summing its four qualifying count fields. Count distinct installation IDs across both streams; count a voluntary rating once per submission ID. Do not add pilot_task snapshots to public actions.

Keep unlabeled 1.4.4/1.4.7 events excluded. Do not backfill a pilot label based on release or consent metadata. Future releases with schema 2 work automatically; unsupported schemas remain excluded. A daily total arrives after the observation day closes and the worker wakes, so same-day actions are intentionally absent. The existing public labels do not establish verified people, messages sent, overall retention, or that everyone found the extension helpful. Daily count caps and delivery gaps remain limitations.

## Verification

`tests/build-environment.cjs` runs actual compiled workers with an intercepted receiver for pilot, QA, invalid and missing configuration. It verifies app/environment metadata, feedback and internal-test classification, duplicate submissions, opt-out and no passive transmission. No test events are ingested into production.

`tests/public-stats-query.py` executes the original and proposed SQL using local SQLite adapters for HogQL JSON access, scalar names and aggregates. Against actual intercepted pilot payloads, the old query returns 0 supporters / 0 actions / 1 helpful response; the proposed query returns 1 installation / 4 actions / 1 helpful response. Repeated event and submission UUIDs, QA payloads and unknown historical environments do not inflate totals. A subsequent schema-2 release is accepted; an incompatible schema is excluded. The fixture test checks local calculation behavior. Separately, the corrected query ran successfully in PostHog and was saved as endpoint v2. The deployed website API returned 1 supporter, 1 action and 0 ratings on December 8. These totals do not demonstrate receipt of a new schema-2 summary; summaries still wait for UTC day closure and a later worker wake. No synthetic events were uploaded.
